import { describe, expect, it } from "vitest";
import { demoPets } from "../src/db/demoPets";
import { PetInputSchema } from "../src/pets/petSchema";

const valid = { name: "Bruno", species: "Dog", owner_name: "Anita Sharma" };
const fieldErrors = (input: object) =>
  [...new Set(PetInputSchema.safeParse({ ...valid, ...input }).error?.issues.map((issue) => issue.path.join(".")))];

describe("PetInputSchema", () => {
  it("trims text and stores empty optional fields as null", () => {
    const pet = PetInputSchema.parse({ ...valid, name: "  Bruno ", breed: "", food_brand: "  " });
    expect(pet).toMatchObject({ name: "Bruno", breed: null, food_brand: null, medication: null, owner_phone: null });
  });

  it("accepts realistic values", () => {
    const pet = { ...valid, breed: "Cavalier King Charles", owner_phone: "+1 (555) 010-1234", food_brand: "Hill's Science Diet", medication: "carprofen" };
    expect(PetInputSchema.safeParse(pet).success).toBe(true);
  });

  it("rejects a missing name and an unknown species", () => {
    expect(fieldErrors({ name: "" })).toContain("name");
    expect(fieldErrors({ species: "Dragon" })).toContain("species");
  });

  it("rejects phone numbers that are not numbers", () => {
    expect(fieldErrors({ owner_phone: "abc" })).toEqual(["owner_phone"]);
    expect(fieldErrors({ owner_phone: "123" })).toEqual(["owner_phone"]);
  });

  it("rejects owner names with digits and text without letters", () => {
    expect(fieldErrors({ owner_name: "Anita 2" })).toEqual(["owner_name"]);
    expect(fieldErrors({ name: "1234" })).toEqual(["name"]);
    expect(fieldErrors({ medication: "<script>" })).toEqual(["medication"]);
  });

  it("accepts every demo pet (they are seeded without going through the API)", () => {
    for (const pet of demoPets) expect(PetInputSchema.safeParse(pet).error?.issues ?? [], pet.name).toEqual([]);
  });
});
