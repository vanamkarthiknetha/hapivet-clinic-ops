import { z } from "zod";

const MAX_POSTGRES_INTEGER = 2_147_483_647;

/** A positive integer id from a URL parameter such as /api/pets/:id (within Postgres INTEGER range). */
export const IdSchema = z.coerce.number().int().positive().max(MAX_POSTGRES_INTEGER);

/** Trimmed text that Postgres can store (it rejects the NUL character). */
export const text = (max: number) =>
  z.string().trim().max(max).refine((value) => !value.includes("\0"), "Text contains an invalid character");

// ---- Reusable field rules. Their messages are shown to users next to the field, so keep them plain. ----

const HAS_LETTER = /\p{L}/u;
const PERSON_NAME = /^[\p{L}\p{M} .'’-]+$/u; // letters, spaces, . ' -
const PLAIN_TEXT = /^[\p{L}\p{M}\p{N} .,'’&()/+-]+$/u; // names of pets, breeds, brands, ingredients
const PHONE = /^\+?[\d\s().-]+$/;
const digitCount = (value: string) => value.replace(/\D/g, "").length;

/** Free text that must contain a letter and only ordinary characters. */
export const words = (max: number, label: string) =>
  text(max)
    .regex(PLAIN_TEXT, `${label} can't contain special characters like < > { } $ or #`)
    .regex(HAS_LETTER, `${label} must include letters, not only numbers or symbols`);

/** A person's name: letters, spaces and . ' - only. */
export const personName = (max: number, label: string) =>
  text(max).min(1, `${label} is required`).regex(PERSON_NAME, `Use letters only for the ${label.toLowerCase()}, e.g. Anita Sharma`);

/** A phone number with 7 to 15 digits; spaces, + ( ) . and - are allowed for readability. */
export const phone = text(30)
  .regex(PHONE, "Enter a phone number using digits, e.g. +1 555 010 1234")
  .refine((value) => digitCount(value) >= 7 && digitCount(value) <= 15, "Phone must have 7 to 15 digits");

/** An optional field: empty input is stored as NULL, anything else must pass `rule`. */
export const optional = (rule: z.ZodType<string, string>) =>
  z
    .string()
    .trim()
    .nullish()
    .transform((value) => value || null)
    .pipe(rule.nullable());
