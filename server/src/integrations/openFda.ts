// Client for the public openFDA Animal & Veterinary adverse-event API.
// Docs: https://open.fda.gov/apis/animalandveterinary/event/
// Used by the background scan AND exposed to the agent as its "1 API" tool.
// Without OPENFDA_API_KEY openFDA allows 1,000 requests/day per IP; with a free key, 120,000.
import { config } from "../config";

const OPENFDA_EVENTS_URL = "https://api.fda.gov/animalandveterinary/event.json";

type OpenFdaSearchResponse = { meta?: { results?: { total?: number } } };
type OpenFdaCountResponse = { results?: { term: string; count: number }[] };

function eventsUrl(activeIngredient: string, species: string | undefined, extraParams: string): string {
  // Quotes would break openFDA's query syntax, so they are dropped from the search value.
  const quoted = (value: string) => encodeURIComponent(`"${value.replaceAll('"', "")}"`);
  const clauses = [`drug.active_ingredients.name:${quoted(activeIngredient)}`];
  if (species === "Dog" || species === "Cat") clauses.unshift(`animal.species:${quoted(species)}`);
  const apiKey = config.OPENFDA_API_KEY ? `&api_key=${encodeURIComponent(config.OPENFDA_API_KEY)}` : "";
  return `${OPENFDA_EVENTS_URL}?search=${clauses.join("+AND+")}&${extraParams}${apiKey}`;
}

/** Returns parsed JSON, or null when openFDA answers 404 (its way of saying "no matches"). */
async function getJson<T>(url: string): Promise<T | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`openFDA request failed with HTTP ${response.status}`);
  return (await response.json()) as T;
}

/**
 * Total adverse-event reports for an active ingredient (optionally per species).
 * null = no matching reports at all, which often means a misspelled ingredient - not "safe".
 */
export async function countAdverseEvents(activeIngredient: string, species?: string): Promise<number | null> {
  const data = await getJson<OpenFdaSearchResponse>(eventsUrl(activeIngredient, species, "limit=1"));
  return data?.meta?.results?.total ?? null;
}

/** The most frequently reported reactions for an active ingredient. */
export async function topReactions(activeIngredient: string, species?: string, limit = 5): Promise<{ term: string; count: number }[]> {
  const data = await getJson<OpenFdaCountResponse>(
    eventsUrl(activeIngredient, species, `count=reaction.veddra_term_name.exact&limit=${limit}`),
  );
  return data?.results ?? [];
}
