import { describe, expect, it } from "vitest";
import { PetInputSchema } from "../src/pets/petSchema";

describe("PetInputSchema", () => {
  it("trims text and stores empty optional fields as null", () => {
    const pet = PetInputSchema.parse({ name: "  Bruno ", species: "Dog", owner_name: "Anita", breed: "", food_brand: "  " });
    expect(pet).toMatchObject({ name: "Bruno", breed: null, food_brand: null, medication: null });
  });

  it("rejects a missing name and an unknown species", () => {
    expect(PetInputSchema.safeParse({ name: "", species: "Dog", owner_name: "Anita" }).success).toBe(false);
    expect(PetInputSchema.safeParse({ name: "Bruno", species: "Dragon", owner_name: "Anita" }).success).toBe(false);
  });
});
