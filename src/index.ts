import * as dotenv from 'dotenv';
import { SOURCES } from './config/sources';
import { JSONDatabase, DuplicateCandidate } from './database/db';
import { CrawlerService } from './services/crawler';
import { AIService } from './services/ai';
import { TelegramService } from './services/telegram';
import { fingerprint, AUTO_DUPLICATE_THRESHOLD } from './services/dedup';
import { HealthMonitor } from './services/health';
import { Article } from './types';

// Load environment variables
dotenv.config();

const pollIntervalMinutes = parseInt(process.env.POLL_INTERVAL_MINUTES || '5', 10);
const dbPath = process.env.DB_PATH || 'db.json';
// Caps AI calls per run so a large backlog cannot burn the whole daily quota in one cycle.
const maxArticlesPerRun = parseInt(process.env.MAX_ARTICLES_PER_RUN || '40', 10);
// How far back duplicate detection looks. One event gets re-reported for days,
// so the window has to outlive the news cycle, not just the run.
const dedupWindowDays = parseInt(process.env.DEDUP_WINDOW_DAYS || '7', 10);
// Cap on AI same-story comparisons per article, so a crowded topic cannot
// trigger a dozen extra calls for one headline.
const maxDuplicateChecks = parseInt(process.env.MAX_DUPLICATE_CHECKS || '3', 10);
// Broadcast records have to outlive the dedup window or a repeat of an older
// story matches nothing. "Already seen this URL" notes only have to outlive the
// source feed's own listing, which is a few days at most.
const sentRetentionDays = parseInt(process.env.SENT_RETENTION_DAYS || '14', 10);
const seenRetentionDays = parseInt(process.env.SEEN_RETENTION_DAYS || '3', 10);
// Going this long without broadcasting anything, while runs keep succeeding, is
// a silent failure rather than a quiet news day: the channel averages well over
// a dozen items a day.
const silenceAlertHours = parseInt(process.env.SILENCE_ALERT_HOURS || '24', 10);
// Readers experience a burst as spam even when every item in it is relevant, so
// a cycle broadcasts a few at a time and leaves the rest for the next run. A
// backlog then drains over an hour instead of arriving as one wall of messages.
const maxSendsPerRun = parseInt(process.env.MAX_SENDS_PER_RUN || '3', 10);
const sendSpacingSeconds = parseInt(process.env.SEND_SPACING_SECONDS || '60', 10);
// The per-run budget alone still allows 3 sends every 15 minutes, close to 300
// a day if GitHub runs the schedule on time. This caps the rolling 24 hours.
// Articles over the cap are deferred, not dropped, so the next run with budget
// left picks them up while they are still in the feeds.
const maxSendsPerDay = parseInt(process.env.MAX_SENDS_PER_DAY || '15', 10);
// Feeds such as VnEconomy English keep about three weeks of items, but "seen"
// notes are pruned after a few days. Without an age limit those older items come
// back as "new" every few days: re-analysed, and possibly broadcast weeks late.
// Articles without a publish date (page scrapers) are not affected.
const maxArticleAgeHours = parseInt(process.env.MAX_ARTICLE_AGE_HOURS || '48', 10);
const healthPath = process.env.HEALTH_PATH || 'health.json';
// Set by the workflow from the cache-restore step. Inheriting a database and
// still finding it empty is the signature of lost state, which a genuinely
// first-ever run must not be mistaken for.
const cacheWasRestored = process.env.CACHE_RESTORED === 'true';

// Initialize services
const db = new JSONDatabase(dbPath);
const crawlerService = new CrawlerService();
const aiService = new AIService();
const telegramService = new TelegramService(db);
const health = new HealthMonitor(healthPath, silenceAlertHours);

let isRunning = false;
let checkTimeout: NodeJS.Timeout | null = null;

/**
 * Utility delay function
 */
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Main orchestrator check loop
 */
async function checkNews() {
  if (isRunning) return;
  isRunning = true;

  console.log(`\n==================================================`);
  console.log(`[Orchestrator] Starting check cycle at ${new Date().toLocaleString()}`);
  console.log(`==================================================`);

  try {
    const isFirstRun = db.size === 0;
    if (isFirstRun) {
      console.log('[Orchestrator] Database is empty. Seeding existing news feeds to prevent duplicate/old spam...');
    }

    const allArticles: Article[] = [];

    // Fetch news from all sources in parallel
    const crawlPromises = SOURCES.map(async (source) => {
      try {
        const fetched = await crawlerService.fetchArticles(source);
        return fetched;
      } catch (err) {
        console.error(`[Orchestrator] Error crawling ${source.name}:`, err);
        return [];
      }
    });

    const results = await Promise.all(crawlPromises);
    for (const articles of results) {
      allArticles.push(...articles);
    }

    console.log(`[Orchestrator] Found total of ${allArticles.length} articles across all sources.`);
    health.recordCrawl(allArticles.length);

    // Filter out already processed articles
    const ageCutoff = Date.now() - maxArticleAgeHours * 60 * 60 * 1000;
    let tooOldCount = 0;
    const newArticles = allArticles.filter(article => {
      if (db.has(article.url)) return false;
      const published = article.pubDate ? article.pubDate.getTime() : NaN;
      if (!isNaN(published) && published < ageCutoff) {
        tooOldCount++;
        return false;
      }
      return true;
    });
    if (tooOldCount > 0) {
      console.log(`[Orchestrator] Ignored ${tooOldCount} article(s) published more than ${maxArticleAgeHours}h ago.`);
    }
    console.log(`[Orchestrator] Detected ${newArticles.length} new articles to process.`);

    if (newArticles.length === 0) {
      console.log('[Orchestrator] No new articles found in this cycle.');
      isRunning = false;
      return;
    }

    if (isFirstRun) {
      // Only seed silently when the database is empty. Scheduled single-run jobs must still process new articles.
      console.log(`[Orchestrator] First run with empty database: silently indexing ${newArticles.length} existing articles.`);
      for (const article of newArticles) {
        await db.add(article.url, article.title, article.source);
      }
      console.log('[Orchestrator] Database synchronization complete. Future news will be sent real-time.');
      isRunning = false;
      return;
    }

    // Process new articles chronologically (oldest first) if we have dates
    newArticles.sort((a, b) => {
      const dateA = a.pubDate ? a.pubDate.getTime() : 0;
      const dateB = b.pubDate ? b.pubDate.getTime() : 0;
      return dateA - dateB;
    });

    // Keywords for pre-filtering general news feeds
    const CRYPTO_KEYWORDS = [
      'btc', 'bitcoin', 'sol', 'solana', 'crypto', 'blockchain', 'web3', 'rwa', 'stablecoin',
      'token', 'nft', 'vifc', 'tài sản số', 'tài sản ảo', 'tài sản mã hóa', 'tiền ảo', 'tiền mã hóa',
      'fintech', 'sandbox', 'bộ tài chính', 'ngân hàng nhà nước', 'sec', 'fed', 'cpi', 'etf',
      'binance', 'coinbase', 'bybit', 'coindesk', 'cointelegraph', 'decrypt', 'blogtienao', 'coin68',
      'unlicensed', 'fine', 'fines', 'quy định', 'pháp lý', 'xử phạt', 'sàn giao dịch',
      // Báo Việt gọi blockchain là "chuỗi khối"; NDAChain và Sàn dữ liệu quốc gia là hạ tầng quốc gia cần theo dõi.
      'chuỗi khối', 'ndachain', 'sàn dữ liệu', 'dữ liệu quốc gia'
    ];

    const dedicatedSources = [
      'CoinDesk', 'Cointelegraph', 'Decrypt', 'BlogTienAo', 'Coin68',
      'The Block', 'Blockworks', 'The Tokenist',
      'Google News - Tai san ma hoa VN', 'Google News - Vietnam Digital Asset Policy', 'Google News - RWA Tokenization',
      'Google News - Vietnam Crypto & Fintech (English)',
      'Coin68 (TG)', 'VNCointele (TG)', 'Cointelegraph (TG)', 'CoinMarketCap Announcements (TG)',
      'Cryptoholic Vietnam (TG)', 'Denome Announcements (TG)', 'GFI Research Channel (TG)',
      'Unfolded (TG)', 'CryptoQuant Official (TG)', 'Ah Boy Ash Reads (TG)', 'Wu Blockchain English (TG)'
    ];

    let analyzedCount = 0;
    let sentThisRun = 0;
    let deferredCount = 0;
    const sentLast24h = db.countSentSince(Date.now() - 24 * 60 * 60 * 1000);
    const runBudget = Math.max(0, Math.min(maxSendsPerRun, maxSendsPerDay - sentLast24h));
    if (runBudget < maxSendsPerRun) {
      console.log(`[Orchestrator] ${sentLast24h} sent in the last 24h (daily cap ${maxSendsPerDay}). Budget this run: ${runBudget}.`);
    }
    let duplicateCount = 0;

    // Pass 1: collapse identical headlines inside this batch. Aggregators and
    // syndicated feeds hand us the same story under different URLs, and paying
    // for AI analysis on each copy is pure waste.
    const seenInBatch = new Map<string, string>();
    const batchDeduped: Article[] = [];
    for (const article of newArticles) {
      const { normalized } = fingerprint(article.title);
      const firstSource = normalized ? seenInBatch.get(normalized) : undefined;
      if (firstSource) {
        console.log(`[Dedup] Same headline as [${firstSource}] earlier in this batch: "${article.title}". Skipping.`);
        await db.add(article.url, article.title, article.source);
        duplicateCount++;
        continue;
      }
      if (normalized) seenInBatch.set(normalized, article.source);
      batchDeduped.push(article);
    }

    for (const article of batchDeduped) {
      const isDedicated = dedicatedSources.some(ds => article.source.includes(ds));
      const textToTest = `${article.title} ${article.contentSnippet || ''}`.toLowerCase();
      const hasKeyword = CRYPTO_KEYWORDS.some(kw => textToTest.includes(kw));

      if (!isDedicated && !hasKeyword) {
        // Skip non-crypto articles from general sources without wasting AI calls
        await db.add(article.url, article.title, article.source);
        continue;
      }

      // Pass 2: compare against what was actually broadcast in the last
      // `dedupWindowDays`. A near-identical headline needs no AI to settle.
      const fp = fingerprint(article.title);
      const similar = db.findSimilarSent(fp, dedupWindowDays);
      const strongest = similar[0];

      if (strongest && strongest.score >= AUTO_DUPLICATE_THRESHOLD) {
        console.log(
          `[Dedup] "${article.title}" repeats an article already sent (${(strongest.score * 100).toFixed(0)}% headline match with "${strongest.record.title}"). Skipping.`
        );
        await db.add(article.url, article.title, article.source);
        duplicateCount++;
        continue;
      }

      // Leave the rest of the backlog untouched so the next run can pick it up.
      // The send budget is checked here rather than at the point of sending:
      // analysing an article we have already decided not to broadcast this
      // cycle spends an AI call for nothing.
      if (aiService.isQuotaExhausted || analyzedCount >= maxArticlesPerRun || sentThisRun >= runBudget) {
        deferredCount++;
        continue;
      }
      analyzedCount++;

      console.log(`[Orchestrator] Processing: "${article.title}" from [${article.source}]`);
      
      // Analyze with AI (relevance, translation, summary)
      const analysis = await aiService.analyzeArticle(article);

      if (analysis.relevant && analysis.importance === 'high') {
        // Pass 3: the check above compared raw headlines, which never matches
        // an English report against a Vietnamese one about the same event.
        // Re-run it with the Vietnamese title the AI just produced.
        let candidates = similar;
        const translatedTitle = analysis.title;
        if (translatedTitle && translatedTitle !== article.title) {
          const byUrl = new Map<string, DuplicateCandidate>();
          const translatedMatches = db.findSimilarSent(fingerprint(translatedTitle), dedupWindowDays);
          for (const match of [...similar, ...translatedMatches]) {
            const best = byUrl.get(match.record.url);
            if (!best || match.score > best.score) byUrl.set(match.record.url, match);
          }
          candidates = Array.from(byUrl.values()).sort((a, b) => b.score - a.score);
        }

        const strongestTranslated = candidates[0];
        if (strongestTranslated && strongestTranslated.score >= AUTO_DUPLICATE_THRESHOLD) {
          console.log(
            `[Dedup] Vietnamese headline for "${article.title}" repeats an article already sent (${(strongestTranslated.score * 100).toFixed(0)}% match with "${strongestTranslated.record.title}"). Skipping.`
          );
          await db.add(article.url, article.title, article.source, analysis.summary);
          duplicateCount++;
          continue;
        }

        // Pass 4: headlines that only partly overlap get an AI verdict, using
        // the summary we just generated. Cheaper than the alternative: sending
        // the same event twice under two different titles.
        let isDuplicate = false;
        for (const candidate of candidates.slice(0, maxDuplicateChecks)) {
          const verdict = await aiService.isSameStory(
            analysis.title || article.title,
            analysis.summary || article.contentSnippet,
            candidate.record.title,
            candidate.record.summary
          );
          if (!verdict.decided) break; // AI unavailable: fall through and send rather than lose the news
          if (verdict.duplicate) {
            console.log(
              `[Dedup] AI judged "${article.title}" to be the same story as "${candidate.record.title}" (already sent). Skipping.`
            );
            isDuplicate = true;
            break;
          }
        }

        if (isDuplicate) {
          await db.add(article.url, article.title, article.source, analysis.summary);
          duplicateCount++;
          continue;
        }

        console.log(`[Orchestrator] -> Article is RELEVANT (${analysis.importance}). Broadcasting to Telegram...`);

        await telegramService.sendNews(
          analysis.title || article.title,
          article.title,
          article.source,
          analysis.summary || '',
          article.url,
          analysis.category,
          analysis.importance
        );

        health.recordBroadcast();

        // Save to DB with summary, flagged as sent so later articles dedupe
        // against it. The translated title is stored too, so a later report of
        // the same event in the other language still matches.
        await db.add(article.url, article.title, article.source, analysis.summary, true, analysis.title);

        sentThisRun++;

        // Space the messages out. Skipped after the last one the budget allows,
        // since the wait would only delay the end of the run.
        if (sentThisRun < runBudget) {
          await delay(sendSpacingSeconds * 1000);
        }
      } else {
        if (analysis.error) {
          console.log(`[Orchestrator] -> Analysis failed for "${article.title}" due to AI API errors. Skipping DB commit to retry later.`);
        } else {
          console.log(`[Orchestrator] -> Article is IRRELEVANT or has insufficient importance (${analysis.importance}). Skipping Telegram, adding to DB...`);
          // Save to DB anyway so we don't process it in subsequent runs
          await db.add(article.url, article.title, article.source);
        }
      }
    }

    if (duplicateCount > 0) {
      console.log(`[Dedup] Suppressed ${duplicateCount} duplicate article(s) this cycle (window: ${dedupWindowDays} days).`);
    }

    if (deferredCount > 0) {
      const reason = aiService.isQuotaExhausted
        ? 'AI quota exhausted'
        : sentThisRun >= runBudget
          ? (runBudget < maxSendsPerRun
            ? `daily cap of ${maxSendsPerDay} sends per 24h reached`
            : `send budget of ${maxSendsPerRun} per run spent`)
          : `per-run analysis limit of ${maxArticlesPerRun} reached`;
      console.log(`[Orchestrator] Analyzed ${analyzedCount}, broadcast ${sentThisRun}. Deferred ${deferredCount} to the next run (${reason}).`);
    } else {
      console.log(`[Orchestrator] Analyzed ${analyzedCount}, broadcast ${sentThisRun}. No backlog left.`);
    }

    await db.prune(sentRetentionDays, seenRetentionDays);

  } catch (error) {
    console.error('[Orchestrator] Critical error in check cycle:', error);
  } finally {
    // Every exit from this cycle runs through here, including the early
    // returns for an empty database and an empty crawl. Seeding writes
    // thousands of records and not one of them forces a write on its own, so
    // flushing only at the end of the happy path loses the whole seed and
    // leaves the next run believing the database is still empty.
    await db.flush();

    // Reported last so the checks see the finished cycle, and inside `finally`
    // so a cycle that threw or returned early still gets noticed.
    try {
      const alerts = health.evaluate(db.size === 0, cacheWasRestored);
      for (const alert of alerts) {
        console.log(`[Health] ${alert.recovered ? 'RECOVERED' : 'ALERT'} (${alert.id}): ${alert.text}`);
        await telegramService.sendAlert(alert.text, alert.recovered);
      }
      await health.save();
    } catch (err) {
      console.error('[Health] Health reporting failed:', err);
    }

    isRunning = false;
    console.log(`[Orchestrator] Check cycle complete. Sleeping for ${pollIntervalMinutes} minutes...\n`);
    // Schedule next run or exit if single-run mode is active
    if (process.env.SINGLE_RUN === 'true') {
      console.log('[Orchestrator] Single run completed successfully. Exiting.');
      // Wait a moment for database saves and logs to flush before exiting
      setTimeout(() => process.exit(0), 1000);
    } else {
      checkTimeout = setTimeout(checkNews, pollIntervalMinutes * 60 * 1000);
    }
  }
}

/**
 * Main application entrypoint
 */
async function start() {
  console.log('==================================================');
  console.log('🚀 DIGITAL ASSET NEWS REAL-TIME TELEGRAM BOT      ');
  console.log('==================================================');
  
  // Initialize Database
  await db.init();
  await health.load();

  // Run first check immediately
  await checkNews();
}

/**
 * Handle Graceful Shutdown
 */
async function shutdown(signal: string) {
  console.log(`\n[System] Received ${signal}. Shutting down gracefully...`);
  if (checkTimeout) {
    clearTimeout(checkTimeout);
  }
  await db.flush();
  await telegramService.stop();
  console.log('[System] Shutdown complete. Goodbye!');
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start().catch(err => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
