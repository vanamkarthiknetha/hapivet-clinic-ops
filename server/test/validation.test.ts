import { describe, expect, it } from "vitest";
import { IdSchema, text } from "../src/lib/validation";

describe("IdSchema", () => {
  it("accepts ids in the Postgres INTEGER range", () => {
    expect(IdSchema.parse("42")).toBe(42);
  });

  it("rejects non-numbers, zero and ids Postgres cannot store", () => {
    for (const bad of ["abc", "0", "-1", "1.5", "2147483648"]) {
      expect(IdSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe("text", () => {
  it("trims and rejects the NUL character Postgres cannot store", () => {
    expect(text(10).parse("  hi  ")).toBe("hi");
    expect(text(10).safeParse("a\u0000b").success).toBe(false);
  });
});
