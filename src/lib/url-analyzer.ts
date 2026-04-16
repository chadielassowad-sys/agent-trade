export interface FetchedPageContent {
  url: string;
  title: string;
  content: string;
  wordCount: number;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, "")
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, "")
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, "")
    .replace(/<aside[^>]*>[\s\S]*?<\/aside>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s{3,}/g, "\n\n")
    .trim();
}

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return "";
  return match[1]
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

export async function fetchPageContent(
  url: string
): Promise<FetchedPageContent> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("URL invalide. Verifiez le format (ex: https://example.com/article)");
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Seules les URLs http et https sont supportees");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  let res: Response;
  try {
    res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; TradingAgent/1.0; +https://trading-agent.vercel.app)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7",
      },
    });
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("La page a mis trop de temps a repondre (timeout 10s)");
    }
    throw new Error(`Impossible d'acceder a la page: ${err instanceof Error ? err.message : "erreur reseau"}`);
  }
  clearTimeout(timeout);

  if (!res.ok) {
    throw new Error(`La page a retourne une erreur: ${res.status} ${res.statusText}`);
  }

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
    throw new Error("Ce type de contenu n'est pas supporte (PDF, image, etc.)");
  }

  const html = await res.text();
  const title = extractTitle(html);
  const rawContent = stripHtml(html);

  const MAX_CHARS = 5000;
  const content =
    rawContent.length > MAX_CHARS
      ? rawContent.slice(0, MAX_CHARS) + "\n\n[... contenu tronque ...]"
      : rawContent;

  const wordCount = rawContent.split(/\s+/).filter(Boolean).length;

  return { url, title, content, wordCount };
}
