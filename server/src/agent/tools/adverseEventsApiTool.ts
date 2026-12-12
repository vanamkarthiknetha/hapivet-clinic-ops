import { z } from "zod";
import { countAdverseEvents, topReactions } from "../../integrations/openFda";
import { defineTool } from "./agentTool";

/** Agent tool #2 - the REST API call (openFDA). */
export const adverseEventsApiTool = defineTool({
  name: "openfda_adverse_events",
  description:
    "Looks up openFDA veterinary adverse-event reports for a drug's active ingredient. Returns the total number of reports and the most common reactions. Report counts show how often a reaction was reported, not proven causation.",
  source: "api",
  input: z.object({
    active_ingredient: z.string().min(1).describe("Active ingredient, e.g. 'carprofen'"),
    species: z.enum(["Dog", "Cat"]).optional().describe("Limit results to one species"),
  }),
  run: async ({ active_ingredient, species }) => {
    const [totalReports, reactions] = await Promise.all([
      countAdverseEvents(active_ingredient, species),
      topReactions(active_ingredient, species),
    ]);
    return {
      active_ingredient,
      species: species ?? "all",
      total_reports: totalReports,
      top_reactions: reactions,
      note: totalReports === null ? "No matching reports in openFDA - the active ingredient may be misspelled." : undefined,
    };
  },
});
