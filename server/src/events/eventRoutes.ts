import type { FastifyInstance } from "fastify";
import { subscribe } from "./eventBus";

/**
 * GET /api/events - Server-Sent Events stream.
 * This API process holds ONE Redis subscription and fans each event out to every
 * connected browser. SSE (not WebSockets) because data only flows server -> browser.
 */
export async function eventRoutes(app: FastifyInstance) {
  const clients = new Set<(chunk: string) => void>();

  const unsubscribe = subscribe((event) => {
    const chunk = `data: ${JSON.stringify(event)}\n\n`;
    for (const send of clients) send(chunk);
  });
  app.addHook("onClose", async () => unsubscribe());

  app.get("/api/events", (_request, reply) => {
    reply.hijack(); // we write the raw response ourselves and keep it open
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    reply.raw.write(": connected\n\n");

    const send = (chunk: string) => reply.raw.write(chunk);
    clients.add(send);
    const keepAlive = setInterval(() => reply.raw.write(": ping\n\n"), 15_000);

    reply.raw.on("close", () => {
      clearInterval(keepAlive);
      clients.delete(send);
    });
  });
}
