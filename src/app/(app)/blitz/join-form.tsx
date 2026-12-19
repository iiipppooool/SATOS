"use client";

import { useActionState } from "react";
import { Button, Input } from "@/components/ui";
import { joinRoomAction, type JoinState } from "./actions";

export function JoinForm() {
  const [state, action, pending] = useActionState<JoinState, FormData>(joinRoomAction, {});
  return (
    <form action={action} className="mt-auto space-y-2">
      <div className="flex gap-2">
        <Input
          name="code"
          aria-label="Room code"
          placeholder="ABC123"
          maxLength={6}
          autoCapitalize="characters"
          autoComplete="off"
          className="font-mono uppercase tracking-widest"
          required
        />
        <Button type="submit" disabled={pending}>
          Join
        </Button>
      </div>
      {state.error ? (
        <p role="alert" className="text-xs text-wrong">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
