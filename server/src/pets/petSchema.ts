import { z } from "zod";
import { optional, personName, phone, words } from "../lib/validation";

/** What a client may send when creating or updating a pet. */
export const PetInputSchema = z.object({
  name: words(80, "Name").min(1, "Name is required"),
  species: z.enum(["Dog", "Cat", "Other"]),
  breed: optional(words(80, "Breed")),
  owner_name: personName(120, "Owner name"),
  owner_phone: optional(phone),
  food_brand: optional(words(120, "Food brand")),
  medication: optional(words(120, "Medication")),
});

export type PetInput = z.infer<typeof PetInputSchema>;

export type Pet = PetInput & {
  id: number;
  adverse_event_reports: number | null;
  last_scanned_at: string | null;
  created_at: string;
  updated_at: string;
};
