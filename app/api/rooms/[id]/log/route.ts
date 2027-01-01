import { NextRequest } from "next/server";
import { getRoom, getRoundLog } from "@/lib/roomStore";

type Params = { params: Promise<{ id: string }> };

// GET /api/rooms/[id]/log — plain-text history of finished rounds.
// Not linked in the app. The running round is left out, so it spoils nothing.
export async function GET(_req: NextRequest, { params }: Params) {
  const id = (await params).id.toUpperCase();
  const room = await getRoom(id);
  const headers = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" };
  if (!room) return new Response("Room not found", { status: 404, headers });

  const lines = getRoundLog(id)
    .filter((r) => r.status !== "running")
    .map((r) =>
      [
        `#${r.round}`,
        `${new Date(r.startedAt).toISOString().slice(0, 16).replace("T", " ")} UTC`,
        r.status,
        `${r.playerCount} players`,
        `imposters: ${r.imposters.join(", ")}`,
        `word: ${r.word}${r.customWord ? " (custom)" : ""}`,
      ].join(" | ")
    );
  return new Response([`Room ${id}`, ...lines].join("\n") + "\n", { headers });
}
