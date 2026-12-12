import { describe, expect, it } from "vitest";
import { parseRecallsTable } from "../src/integrations/fdaRecallsScraper";

const html = `
<table><thead><tr><th>Date</th><th>Brand</th><th>Product</th><th>Reason</th><th>Company</th></tr></thead>
<tbody>
  <tr>
    <td>11/27/2026</td><td><a href="/safety/recalls/oc-raw">OC Raw</a></td>
    <td>Freeze Dried   Chicken Hearts</td><td>Potential Salmonella</td><td>OCPP, LLC</td>
  </tr>
  <tr><td>incomplete row</td></tr>
</tbody></table>`;

describe("parseRecallsTable", () => {
  it("extracts complete rows, normalises whitespace and resolves links", () => {
    expect(parseRecallsTable(html)).toEqual([
      {
        date: "11/27/2026",
        brand: "OC Raw",
        product: "Freeze Dried Chicken Hearts",
        reason: "Potential Salmonella",
        company: "OCPP, LLC",
        url: "https://www.fda.gov/safety/recalls/oc-raw",
      },
    ]);
  });

  it("returns an empty list when there is no table", () => {
    expect(parseRecallsTable("<p>nothing here</p>")).toEqual([]);
  });
});
