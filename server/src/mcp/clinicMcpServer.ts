// MCP server that exposes the clinic database as tools. It speaks MCP over stdio, so
// any MCP client can use it: our orchestrator, Claude Code (see .mcp.json), Claude Desktop...
// Never write to stdout here - stdout carries the MCP protocol. Use console.error for logs.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createFollowup } from "../followups/followupRepository";
import { findPets, getPet, listPets } from "../pets/petRepository";

const server = new McpServer({ name: "clinic", version: "1.0.0" });

const asJson = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });
const asError = (text: string) => ({ isError: true, content: [{ type: "text" as const, text }] });

server.registerTool(
  "list_pets",
  { description: "Lists every patient with species, owner, food brand, medication (active ingredient) and latest adverse-event scan result." },
  async () => asJson(await listPets()),
);

server.registerTool(
  "find_pets",
  {
    description: "Finds patients by food brand, medication and/or species (case-insensitive partial match).",
    inputSchema: {
      food_brand: z.string().optional().describe("e.g. 'OC Raw'"),
      medication: z.string().optional().describe("Active ingredient, e.g. 'carprofen'"),
      species: z.enum(["Dog", "Cat", "Other"]).optional(),
    },
  },
  async (filters) => asJson(await findPets(filters)),
);

server.registerTool(
  "create_followup_draft",
  {
    description:
      "Drafts a follow-up message to a pet's owner. It is saved as 'pending' and is only sent after a vet approves it in the clinic app.",
    inputSchema: {
      pet_id: z.number().int().positive(),
      reason: z.string().min(3).describe("Why this pet needs a follow-up, with the evidence"),
      message: z.string().min(10).describe("The message to the owner"),
    },
  },
  async ({ pet_id, reason, message }) => {
    const pet = await getPet(pet_id);
    if (!pet) return asError(`No pet with id ${pet_id}`);
    const followup = await createFollowup(pet_id, reason, message);
    return asJson({
      followup_id: followup.id,
      pet: pet.name,
      status: followup.created ? "pending vet approval" : "not created - this pet already has a draft awaiting vet review",
    });
  },
);

await server.connect(new StdioServerTransport());
console.error("clinic MCP server ready on stdio");
