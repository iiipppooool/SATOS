"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { BlitzError, createRoom, joinRoom } from "@/lib/blitz";
import { normaliseRoomCode } from "@/lib/domain/blitz";

export interface JoinState {
  error?: string;
}

export async function playSoloAction(): Promise<void> {
  const user = await requireUser();
  const code = await createRoom(user.id, "solo");
  redirect(`/blitz/${code}`);
}

export async function createRoomAction(): Promise<void> {
  const user = await requireUser();
  const code = await createRoom(user.id, "multi");
  redirect(`/blitz/${code}`);
}

export async function joinRoomAction(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const user = await requireUser();
  const code = normaliseRoomCode(String(formData.get("code") ?? ""));
  if (code.length !== 6) return { error: "Room codes are 6 characters." };
  try {
    await joinRoom(code, user.id);
  } catch (error) {
    if (error instanceof BlitzError) return { error: error.message };
    throw error;
  }
  redirect(`/blitz/${code}`);
}
