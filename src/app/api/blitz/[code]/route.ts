import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { BlitzError, getRoomState, joinRoom, startRoom, submitAnswer } from "@/lib/blitz";
import { normaliseRoomCode } from "@/lib/domain/blitz";

/**
 * Blitz room API. Polled by the room page for live state, and used for the
 * three things a player can do: join, start (host only) and answer.
 * Route handlers rather than server actions, because Next runs a client's
 * server actions one at a time, and a poll queued in front of an answer
 * would make every answer feel slow.
 */

export const dynamic = "force-dynamic";

function noStore(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const user = await getCurrentUser();
  if (!user) return noStore({ error: "Sign in to play." }, 401);

  const code = normaliseRoomCode((await params).code);
  const state = await getRoomState(code, user.id);
  if (!state) return noStore({ error: "No room with that code." }, 404);
  return noStore(state);
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("join") }),
  z.object({ action: z.literal("start") }),
  z.object({
    action: z.literal("answer"),
    index: z.number().int().min(0),
    choiceId: z.string().min(1).nullable(),
  }),
]);

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const user = await getCurrentUser();
  if (!user) return noStore({ error: "Sign in to play." }, 401);

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return noStore({ error: "Bad request." }, 400);

  const code = normaliseRoomCode((await params).code);
  try {
    switch (parsed.data.action) {
      case "join":
        await joinRoom(code, user.id);
        return noStore({ ok: true });
      case "start":
        await startRoom(code, user.id);
        return noStore({ ok: true });
      case "answer":
        return noStore(
          await submitAnswer(code, user.id, {
            index: parsed.data.index,
            choiceId: parsed.data.choiceId,
          }),
        );
    }
  } catch (error) {
    if (error instanceof BlitzError) return noStore({ error: error.message }, 409);
    throw error;
  }
}
