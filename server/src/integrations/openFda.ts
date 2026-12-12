// Client for the public openFDA Animal & Veterinary adverse-event API (no key needed).
// Docs: https://open.fda.gov/apis/animalandveterinary/event/
// Used by the background scan AND exposed to the agent as its "1 API" tool.
const OPENFDA_EVENTS_URL = "https://api.fda.gov/animalandveterinary/event.json";

type OpenFdaSearchResponse = { meta?: { results?: { total?: number } } };
type OpenFdaCountResponse = { results?: { term: string; count: number }[] };

function searchQuery(activeIngredient: string, species?: string): string {
  const quoted = (value: string) => encodeURIComponent(`"${value}"`);
  const clauses = [`drug.active_ingredients.name:${quoted(activeIngredient)}`];
  if (species === "Dog" || species === "Cat") clauses.unshift(`animal.species:${quoted(species)}`);
  return clauses.join("+AND+");
}

/** Returns parsed JSON, or null when openFDA answers 404 (its way of saying "no matches"). */
async function getJson<T>(url: string): Promise<T | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`openFDA request failed with HTTP ${response.status}`);
  return (await response.json()) as T;
}

/** Total number of adverse-event reports for an active ingredient (optionally per species). */
export async function countAdverseEvents(activeIngredient: string, species?: string): Promise<number> {
  const data = await getJson<OpenFdaSearchResponse>(`${OPENFDA_EVENTS_URL}?search=${searchQuery(activeIngredient, species)}&limit=1`);
  return data?.meta?.results?.total ?? 0;
}

/** The most frequently reported reactions for an active ingredient. */
export async function topReactions(activeIngredient: string, species?: string, limit = 5): Promise<{ term: string; count: number }[]> {
  const data = await getJson<OpenFdaCountResponse>(
    `${OPENFDA_EVENTS_URL}?search=${searchQuery(activeIngredient, species)}&count=reaction.veddra_term_name.exact&limit=${limit}`,
  );
  return data?.results ?? [];
}
