import { z } from "zod";
import { FDA_RECALLS_URL, scrapeFdaRecalls } from "../../integrations/fdaRecallsScraper";
import { defineTool } from "./agentTool";

/** Agent tool #1 - the web scraper. */
export const recallScraperTool = defineTool({
  name: "scrape_fda_recalls",
  description: `Scrapes the latest FDA animal & veterinary recalls (${FDA_RECALLS_URL}). Returns date, brand, product, recall reason and company for each recall, newest first.`,
  source: "scraper",
  input: z.object({
    limit: z.number().int().min(1).max(50).optional().describe("How many recent recalls to return (default 20)"),
  }),
  run: ({ limit }) => scrapeFdaRecalls(limit ?? 20),
});
