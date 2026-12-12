import { z } from "zod";
import { text } from "../lib/validation";

// Optional free-text field: stores "" as NULL.
const optionalText = (max: number) => text(max).nullish().transform((value) => (value ? value : null));

/** What a client may send when creating or updating a pet. */
export const PetInputSchema = z.object({
  name: text(80).min(1, "Name is required"),
  species: z.enum(["Dog", "Cat", "Other"]),
  breed: optionalText(80),
  owner_name: text(120).min(1, "Owner name is required"),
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
