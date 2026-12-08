import { CrawlerConfig } from '../types';

export const SOURCES: CrawlerConfig[] = [
  // --- USER'S REQUESTED SOURCES ---
  {
    name: "VnExpress Blockchain",
    type: "page",
    url: "https://vnexpress.net/chu-de/blockchain-3312",
    selector: 'article.item-news',
    titleSelector: 'h3.title-news a, h2.title-news a',
    linkSelector: 'h3.title-news a, h2.title-news a'
  },
  {
    name: "CafeF RSS",
    type: "rss",
    url: "https://cafef.vn",
    rssUrl: "https://cafef.vn/index.rss"
  },
  {
    name: "CoinDesk",
    type: "rss",
    url: "https://www.coindesk.com",
    rssUrl: "https://www.coindesk.com/arc/outboundfeeds/rss"
  },
  {
    name: "Cointelegraph",
    type: "rss",
    url: "https://cointelegraph.com",
    rssUrl: "https://cointelegraph.com/rss"
  },
  {
    name: "Decrypt",
    type: "rss",
    url: "https://decrypt.co",
    rssUrl: "https://decrypt.co/feed"
  },
  {
    name: "The Block",
    type: "rss",
    url: "https://www.theblock.co",
    rssUrl: "https://www.theblock.co/rss.xml"
  },
  {
    name: "Blockworks",
    type: "rss",
    url: "https://blockworks.co",
    rssUrl: "https://blockworks.co/feed/"
  },
  {
    name: "The Tokenist",
    type: "rss",
    url: "https://thetokenist.io",
    rssUrl: "https://thetokenist.io/feed/"
  },
  {
    name: "Google News - Tai san ma hoa VN",
    type: "rss",
    url: "https://news.google.com",
    rssUrl: "https://news.google.com/rss/search?q=%22t%C3%A0i%20s%E1%BA%A3n%20m%C3%A3%20h%C3%B3a%22%20OR%20%22t%C3%A0i%20s%E1%BA%A3n%20s%E1%BB%91%22%20OR%20%22t%C3%A0i%20s%E1%BA%A3n%20%E1%BA%A3o%22%20OR%20%22ti%E1%BB%81n%20%E1%BA%A3o%22%20when:1d&hl=vi&gl=VN&ceid=VN:vi"
  },
  {
    name: "Google News - Vietnam Digital Asset Policy",
    type: "rss",
    url: "https://news.google.com",
    rssUrl: "https://news.google.com/rss/search?q=%22B%E1%BB%99%20T%C3%A0i%20ch%C3%ADnh%22%20%22t%C3%A0i%20s%E1%BA%A3n%20%E1%BA%A3o%22%20OR%20%22B%E1%BB%99%20T%C3%A0i%20ch%C3%ADnh%22%20%22t%C3%A0i%20s%E1%BA%A3n%20s%E1%BB%91%22%20OR%20%22Ng%C3%A2n%20h%C3%A0ng%20Nh%C3%A0%20n%C6%B0%E1%BB%9Bc%22%20%22t%C3%A0i%20s%E1%BA%A3n%20%E1%BA%A3o%22%20OR%20%22t%C3%A0i%20s%E1%BA%A3n%20%E1%BA%A3o%22%20%22vay%20v%E1%BB%91n%22%20when:1d&hl=vi&gl=VN&ceid=VN:vi"
  },
  {
    name: "Google News - RWA Tokenization",
    type: "rss",
    url: "https://news.google.com",
    rssUrl: "https://news.google.com/rss/search?q=RWA%20OR%20%22Real%20World%20Asset%22%20OR%20%22Real-World%20Asset%22%20OR%20%22token%20h%C3%B3a%20t%C3%A0i%20s%E1%BA%A3n%22%20OR%20%22t%C3%A0i%20s%E1%BA%A3n%20th%E1%BB%B1c%22%20when:1d&hl=vi&gl=VN&ceid=VN:vi"
  },
  {
    name: "Google News - Vietnam Crypto & Fintech (English)",
    type: "rss",
    url: "https://news.google.com",
    rssUrl: "https://news.google.com/rss/search?q=Vietnam+AND+(crypto+OR+blockchain+OR+tokenization+OR+tokenise+OR+tokenize+OR+%22digital+asset%22+OR+VIFC)+when:14d&hl=en-US&gl=US&ceid=US:en"
  },
  {
    name: "VietnamPlus Business (English)",
    type: "page",
    url: "https://en.vietnamplus.vn/business.vnp",
    selector: "article.story",
    titleSelector: "h2.story__heading a, a.cms-link",
    linkSelector: "h2.story__heading a, a.cms-link"
  },
  {
    name: "The Investor Economy",
    type: "page",
    url: "https://theinvestor.vn/economy/",
    selector: "div.story, article, div.item, div.post",
    titleSelector: "h2 a, h3 a, h4 a, a.title",
    linkSelector: "h2 a, h3 a, h4 a, a"
  },
  {
    name: "VIFC Da Nang Official Portal",
    type: "page",
    url: "https://vifcdanang.vn/",
    selector: 'a[href*="-bv.htm"]',
    titleSelector: '',
    linkSelector: ''
  },
  {
    name: "VnEconomy - Kinh te so",
    type: "page",
    url: "https://vneconomy.vn/kinh-te-so.htm",
    selector: "article.new-item_vertical, article.new-item_horizontal",
    titleSelector: ".new-item__content a, h3 a",
    linkSelector: "a"
  },
  {
    name: "VnEconomy - Tai chinh",
    type: "page",
    url: "https://vneconomy.vn/tai-chinh.htm",
    selector: "article.new-item_vertical, article.new-item_horizontal",
    titleSelector: ".new-item__content a, h3 a",
    linkSelector: "a"
  },
  {
    name: "VnEconomy English - Digital Biz",
    type: "rss",
    url: "https://en.vneconomy.vn/digital-biz.htm",
    rssUrl: "https://en.vneconomy.vn/digital-biz.rss"
  },
  {
    name: "VnEconomy English - Banking & Finance",
    type: "rss",
    url: "https://en.vneconomy.vn/banking-finance.htm",
    rssUrl: "https://en.vneconomy.vn/banking-finance.rss"
  },
  {
    name: "VTV Money Finance",
    type: "page",
    url: "https://money.vtv.vn/tai-chinh.htm",
    selector: 'div.news-item, div.item-news, li.news-item, ul.list-news li',
    titleSelector: 'a.title, a.name, h3 a, h2 a, a',
    linkSelector: 'a'
  },
  {
    name: "VietnamFinance",
    type: "page",
    url: "https://vietnamfinance.vn/",
    selector: 'article, div.item, div.news-item, li',
    titleSelector: 'h2 a, h3 a, h4 a, a',
    linkSelector: 'h2 a, h3 a, h4 a, a'
  },

  // --- ORIGINAL DOMESTIC SOURCES ---
  {
    name: 'BlogTienAo',
    type: 'rss',
    url: 'https://blogtienao.com',
    rssUrl: 'https://blogtienao.com/feed'
  },
  {
    name: 'Coin68',
    type: 'rss',
    url: 'https://coin68.com',
    rssUrl: 'https://coin68.com/feed'
  },
  {
    name: 'VnExpress So Hoa',
    type: 'rss',
    url: 'https://vnexpress.net/so-hoa',
    rssUrl: 'https://vnexpress.net/rss/so-hoa.rss'
  },
  {
    name: 'CafeF Tai Chinh Quoc Te',
    type: 'rss',
    url: 'https://cafef.vn/tai-chinh-quoc-te',
    rssUrl: 'https://cafef.vn/tai-chinh-quoc-te.rss'
  },

  // --- TELEGRAM SOURCES ---
  {
    name: 'Coin68 (TG)',
    type: 'html',
    url: 'https://t.me/s/coin68',
    selector: 'div.tgme_widget_message',
    titleSelector: 'div.tgme_widget_message_text',
    linkSelector: 'a.tgme_widget_message_date'
  },
  {
    name: 'VNCointele (TG)',
    type: 'html',
    url: 'https://t.me/s/vncointele',
    selector: 'div.tgme_widget_message',
    titleSelector: 'div.tgme_widget_message_text',
    linkSelector: 'a.tgme_widget_message_date'
  },
  {
    name: 'Cointelegraph (TG)',
    type: 'html',
    url: 'https://t.me/s/cointelegraph',
    selector: 'div.tgme_widget_message',
    titleSelector: 'div.tgme_widget_message_text',
    linkSelector: 'a.tgme_widget_message_date'
  },
  {
    name: 'CoinMarketCap Announcements (TG)',
    type: 'html',
    url: 'https://t.me/s/CoinMarketCapAnnouncements',
    selector: 'div.tgme_widget_message',
    titleSelector: 'div.tgme_widget_message_text',
    linkSelector: 'a.tgme_widget_message_date'
  },
  {
    name: 'Cryptoholic Vietnam (TG)',
    type: 'html',
    url: 'https://t.me/s/cryptoholicvietnam',
    selector: 'div.tgme_widget_message',
    titleSelector: 'div.tgme_widget_message_text',
    linkSelector: 'a.tgme_widget_message_date'
  },
  {
    name: 'Denome Announcements (TG)',
    type: 'html',
    url: 'https://t.me/s/denome_announcements',
    selector: 'div.tgme_widget_message',
    titleSelector: 'div.tgme_widget_message_text',
    linkSelector: 'a.tgme_widget_message_date'
  },
  {
    name: 'GFI Research Channel (TG)',
    type: 'html',
    url: 'https://t.me/s/gfi_research_Channel',
    selector: 'div.tgme_widget_message',
    titleSelector: 'div.tgme_widget_message_text',
    linkSelector: 'a.tgme_widget_message_date'
  },
  {
    name: 'Unfolded (TG)',
    type: 'html',
    url: 'https://t.me/s/unfolded',
    selector: 'div.tgme_widget_message',
    titleSelector: 'div.tgme_widget_message_text',
    linkSelector: 'a.tgme_widget_message_date'
  },
  {
    name: 'CryptoQuant Official (TG)',
    type: 'html',
    url: 'https://t.me/s/cryptoquant_official',
    selector: 'div.tgme_widget_message',
    titleSelector: 'div.tgme_widget_message_text',
    linkSelector: 'a.tgme_widget_message_date'
  },
  {
    name: 'Ah Boy Ash Reads (TG)',
    type: 'html',
    url: 'https://t.me/s/ahboyashreads',
    selector: 'div.tgme_widget_message',
    titleSelector: 'div.tgme_widget_message_text',
    linkSelector: 'a.tgme_widget_message_date'
  },
  {
    name: 'Wu Blockchain English (TG)',
    type: 'html',
    url: 'https://t.me/s/wublockchainenglish',
    selector: 'div.tgme_widget_message',
    titleSelector: 'div.tgme_widget_message_text',
    linkSelector: 'a.tgme_widget_message_date'
  }
];
