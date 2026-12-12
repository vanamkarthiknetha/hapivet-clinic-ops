import { z } from "zod";

// Optional free-text field: trims, limits length, and stores "" as NULL.
const optionalText = (max: number) =>
  z.string().trim().max(max).nullish().transform((value) => (value ? value : null));

/** What a client may send when creating or updating a pet. */
export const PetInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  species: z.enum(["Dog", "Cat", "Other"]),
  breed: optionalText(80),
  owner_name: z.string().trim().min(1, "Owner name is required").max(120),
  owner_phone: optionalText(30),
  food_brand: optionalText(120),
  medication: optionalText(120),
});

export type PetInput = z.infer<typeof PetInputSchema>;

export type Pet = PetInput & {
  id: number;
  adverse_event_reports: number | null;
  last_scanned_at: string | null;
  created_at: string;
  updated_at: string;
};
