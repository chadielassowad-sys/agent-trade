import { NewsItem } from "@/types";

const RSS_SOURCES = [
  {
    name: "CoinDesk",
    url: "https://www.coindesk.com/arc/outboundfeeds/rss/",
    category: "crypto",
  },
  {
    name: "CryptoPanic",
    url: "https://cryptopanic.com/news/rss/",
    category: "crypto",
  },
  {
    name: "Reuters Finance",
    url: "https://feeds.reuters.com/reuters/businessNews",
    category: "general",
  },
  {
    name: "MarketWatch",
    url: "https://feeds.marketwatch.com/marketwatch/topstories/",
    category: "stocks",
  },
];

function extractText(str: string): string {
  return str
    .replace(/<!\[CDATA\[/g, "")
    .replace(/\]\]>/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function parseRSSItems(xml: string, sourceName: string): NewsItem[] {
  const items: NewsItem[] = [];
  const itemMatches = xml.match(/<item[^>]*>[\s\S]*?<\/item>/gi);

  if (!itemMatches) return items;

  for (const itemXml of itemMatches.slice(0, 5)) {
    const titleMatch = itemXml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const linkMatch = itemXml.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const descMatch =
      itemXml.match(/<description[^>]*>([\s\S]*?)<\/description>/i) ||
      itemXml.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i);
    const pubDateMatch =
      itemXml.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) ||
      itemXml.match(/<published[^>]*>([\s\S]*?)<\/published>/i) ||
      itemXml.match(/<dc:date[^>]*>([\s\S]*?)<\/dc:date>/i);

    if (titleMatch) {
      items.push({
        title: extractText(titleMatch[1]),
        summary: descMatch ? extractText(descMatch[1]).slice(0, 300) : "",
        source: sourceName,
        publishedAt: pubDateMatch ? extractText(pubDateMatch[1]) : new Date().toISOString(),
        url: linkMatch ? extractText(linkMatch[1]) : "",
      });
    }
  }

  return items;
}

async function fetchRSSFeed(
  url: string,
  sourceName: string
): Promise<NewsItem[]> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "TradingAgent/1.0" },
      next: { revalidate: 900 },
    });

    clearTimeout(timeout);

    if (!res.ok) return [];

    const text = await res.text();
    return parseRSSItems(text, sourceName);
  } catch {
    return [];
  }
}

export async function fetchMarketNews(
  assetSymbol?: string
): Promise<NewsItem[]> {
  const results = await Promise.allSettled(
    RSS_SOURCES.map((source) => fetchRSSFeed(source.url, source.name))
  );

  const allNews: NewsItem[] = [];

  for (const result of results) {
    if (result.status === "fulfilled") {
      allNews.push(...result.value);
    }
  }

  if (assetSymbol) {
    const symbolUpper = assetSymbol.toUpperCase();
    const symbolLower = assetSymbol.toLowerCase();

    const relevant = allNews.filter(
      (item) =>
        item.title.toUpperCase().includes(symbolUpper) ||
        item.summary.toUpperCase().includes(symbolUpper) ||
        item.title.toLowerCase().includes(symbolLower) ||
        item.summary.toLowerCase().includes(symbolLower)
    );

    const general = allNews.filter(
      (item) =>
        !item.title.toUpperCase().includes(symbolUpper) &&
        !item.summary.toUpperCase().includes(symbolUpper)
    );

    return [...relevant, ...general].slice(0, 10);
  }

  return allNews.slice(0, 10);
}

export async function fetchCryptoSpecificNews(symbol: string): Promise<NewsItem[]> {
  const cryptoPanicUrl = `https://cryptopanic.com/api/free/v1/posts/?auth_token=&currencies=${symbol}&public=true`;

  try {
    const res = await fetch(cryptoPanicUrl, { next: { revalidate: 600 } });
    if (!res.ok) return fetchMarketNews(symbol);

    const data = await res.json();
    const posts = data.results || [];

    return posts.slice(0, 8).map((post: { title: string; source?: { title?: string }; published_at: string; url: string }) => ({
      title: post.title,
      summary: post.title,
      source: post.source?.title || "CryptoPanic",
      publishedAt: post.published_at,
      url: post.url,
    }));
  } catch {
    return fetchMarketNews(symbol);
  }
}
