// Web scraper for the FDA "Animal & Veterinary Recalls & Withdrawals" page.
// There is no API for this list, so we fetch the HTML and parse its table.
import * as cheerio from "cheerio";

export const FDA_RECALLS_URL = "https://www.fda.gov/animal-veterinary/safety-health/recalls-withdrawals";

export type Recall = {
  date: string;
  brand: string;
  product: string;
  reason: string;
  company: string;
  url?: string;
};

/** Pure parsing step, kept separate so it can be unit-tested without the network. */
export function parseRecallsTable(html: string): Recall[] {
  const $ = cheerio.load(html);
  const recalls: Recall[] = [];

  $("table tbody tr").each((_, row) => {
    const cells = $(row)
      .find("td")
      .map((_, cell) => $(cell).text().replace(/\s+/g, " ").trim())
      .get();
    if (cells.length < 5) return;

    const href = $(row).find("a").first().attr("href");
    recalls.push({
      date: cells[0],
      brand: cells[1],
      product: cells[2],
      reason: cells[3],
      company: cells[4],
      url: href ? new URL(href, FDA_RECALLS_URL).toString() : undefined,
    });
  });

  return recalls;
}

export async function scrapeFdaRecalls(limit = 20): Promise<Recall[]> {
  const response = await fetch(FDA_RECALLS_URL, {
    headers: {
      // fda.gov rejects requests without a browser-like User-Agent.
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      Accept: "text/html",
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`FDA recalls page returned HTTP ${response.status}`);

  const recalls = parseRecallsTable(await response.text());
  if (recalls.length === 0) throw new Error("No recall rows found - the FDA page layout may have changed");
  return recalls.slice(0, limit);
}
