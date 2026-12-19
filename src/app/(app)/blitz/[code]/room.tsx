"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Crown, Flame, Heart } from "lucide-react";
import type { BlitzRoomState } from "@/lib/blitz";
import { BLITZ, multiplierFor } from "@/lib/domain/blitz";
import { Stimulus } from "@/components/stimulus";
import { Badge, Button, Card, CardBody, Notice, ProgressBar, buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";

const POLL_MS = 1200;

interface Feedback {
  choiceId: string | null;
  correct: boolean;
  timedOut: boolean;
  points: number;
  correctChoiceId: string | null;
}

async function api<T>(code: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/blitz/${code}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
  return data;
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function BlitzRoom({ code }: { code: string }) {
  const [state, setState] = useState<BlitzRoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  /** Server time minus client time, so countdowns match the server's clock. */
  const [offset, setOffset] = useState(0);
  const joinTried = useRef(false);
  const answeredIndex = useRef<number | null>(null);
  const now = useNow(250);

  const refresh = useCallback(async () => {
    try {
      const next = await api<BlitzRoomState>(code);
      setOffset(new Date(next.serverNow).getTime() - Date.now());
      setState(next);
      setError(null);
      // Arriving by link: join automatically while the room is still open.
      if (!next.me && next.kind === "multi" && next.status === "lobby" && !joinTried.current) {
        joinTried.current = true;
        await api(code, { action: "join" });
        setState(await api<BlitzRoomState>(code));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lost connection. Retrying...");
    }
  }, [code]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await refresh();
      if (!stopped) timer = setTimeout(loop, POLL_MS);
    };
    void loop();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [refresh]);

  const answer = useCallback(
    async (choiceId: string | null) => {
      const q = state?.question;
      if (!q || busy || answeredIndex.current === q.index) return;
      answeredIndex.current = q.index;
      setBusy(true);
      try {
        const res = await api<Omit<Feedback, "choiceId">>(code, {
          action: "answer",
          index: q.index,
          choiceId,
        });
        setFeedback({ ...res, choiceId });
        // Long enough to see what the right answer was.
        await new Promise((r) => setTimeout(r, res.correct ? 700 : 1600));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not send that answer.");
      } finally {
        setFeedback(null);
        setBusy(false);
        await refresh();
      }
    },
    [busy, code, refresh, state?.question],
  );

  // Out of time on this question: send a timeout so the next one is served.
  const question = state?.question ?? null;
  const serverNow = now + offset;
  const secondsLeft = question
    ? Math.max(0, Math.ceil((new Date(question.deadline).getTime() - serverNow) / 1000))
    : 0;
  useEffect(() => {
    if (question && secondsLeft === 0 && !busy && answeredIndex.current !== question.index) {
      void answer(null);
    }
  }, [answer, busy, question, secondsLeft]);

  if (!state) {
    return <p className="text-sm text-text-muted">{error ?? "Loading game..."}</p>;
  }

  const roomSecondsLeft = state.endsAt
    ? Math.max(0, Math.ceil((new Date(state.endsAt).getTime() - serverNow) / 1000))
    : null;
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/blitz/${code}` : "";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            Blitz {state.kind === "multi" ? "room" : "solo"}
          </h1>
          {state.kind === "multi" ? (
            <p className="font-mono text-xs tracking-widest text-text-muted">{code}</p>
          ) : null}
        </div>
        {state.me && state.status === "playing" ? (
          <div className="flex items-center gap-4 text-sm">
            <span className="flex items-center gap-1" aria-label={`${state.me.lives} lives left`}>
              {Array.from({ length: BLITZ.lives }, (_, i) => (
                <Heart
                  key={i}
                  className={cn("h-4 w-4", i < state.me!.lives ? "fill-[var(--wrong)] text-wrong" : "text-text-subtle")}
                />
              ))}
            </span>
            <span className="flex items-center gap-1 text-text-muted">
              <Flame className="h-4 w-4 text-warning" />
              <span className="numeric">{state.me.streak}</span>
              <Badge tone="accent">x{multiplierFor(state.me.streak)}</Badge>
            </span>
            <span className="numeric font-semibold">{state.me.score.toLocaleString("en-US")}</span>
            {roomSecondsLeft !== null ? (
              <span className="numeric text-text-muted">
                {Math.floor(roomSecondsLeft / 60)}:{String(roomSecondsLeft % 60).padStart(2, "0")}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {error ? <Notice tone="warning">{error}</Notice> : null}

      <div className={cn("grid gap-5", state.kind === "multi" && "lg:grid-cols-[1fr_260px]")}>
        <div>
          {state.status === "lobby" ? (
            <Card>
              <CardBody className="space-y-4">
                <p className="text-sm font-medium">Waiting for players</p>
                <p className="text-xs text-text-muted">
                  Share the code <span className="font-mono font-semibold text-text-base">{code}</span>{" "}
                  or the link. Everyone gets the same questions and {Math.round(BLITZ.roomSeconds / 60)}{" "}
                  minutes.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      void navigator.clipboard?.writeText(shareUrl).then(() => setCopied(true));
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" /> {copied ? "Link copied" : "Copy invite link"}
                  </Button>
                  {state.isHost ? (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await api(code, { action: "start" });
                          await refresh();
                        } catch (e) {
                          setError(e instanceof Error ? e.message : "Could not start.");
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Start game ({state.players.length} {state.players.length === 1 ? "player" : "players"})
                    </Button>
                  ) : (
                    <p className="text-xs text-text-subtle">The host will start the game.</p>
                  )}
                </div>
              </CardBody>
            </Card>
          ) : null}

          {state.status === "playing" && question && state.me && !state.me.finished ? (
            <Card>
              <CardBody className="space-y-4">
                <div className="flex items-center justify-between text-[11px] text-text-subtle">
                  <span>
                    Question {question.index + 1} · {question.skillName}
                  </span>
                  <span className={cn("numeric text-sm font-semibold", secondsLeft <= 10 ? "text-wrong" : "text-text-base")}>
                    {secondsLeft}s
                  </span>
                </div>
                <ProgressBar
                  value={secondsLeft}
                  max={BLITZ.questionSeconds}
                  tone={secondsLeft <= 10 ? "wrong" : "accent"}
                  label="Time left on this question"
                />
                {question.stimulus ? (
                  <Stimulus title={question.stimulusTitle} text={question.stimulus} />
                ) : null}
                <p className="text-sm leading-relaxed">{question.stem}</p>
                <div className="space-y-2">
                  {question.choices.map((choice) => {
                    const isRight = feedback?.correctChoiceId === choice.id;
                    const isPicked = feedback?.choiceId === choice.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={busy}
                        onClick={() => void answer(choice.id)}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-[var(--radius-control)] border px-3.5 py-3 text-left text-sm transition-colors",
                          feedback
                            ? isRight
                              ? "border-[var(--correct)] bg-correct-soft"
                              : isPicked
                                ? "border-[var(--wrong)] bg-wrong-soft"
                                : "opacity-50"
                            : "hover:bg-surface-hover",
                        )}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold">
                          {choice.label}
                        </span>
                        <span className="pt-0.5">{choice.text}</span>
                      </button>
                    );
                  })}
                </div>
                {feedback ? (
                  <p
                    aria-live="polite"
                    className={cn("text-sm font-semibold", feedback.correct ? "text-correct" : "text-wrong")}
                  >
                    {feedback.correct
                      ? `+${feedback.points}`
                      : feedback.timedOut
                        ? "Out of time. You lose a life."
                        : "Wrong. You lose a life."}
                  </p>
                ) : null}
              </CardBody>
            </Card>
          ) : null}

          {state.me?.finished && state.status === "playing" ? (
            <Card>
              <CardBody className="space-y-2">
                <p className="text-sm font-medium">You&apos;re done: {state.me.score.toLocaleString("en-US")} points</p>
                <p className="text-xs text-text-muted">Waiting for the others to finish.</p>
              </CardBody>
            </Card>
          ) : null}

          {state.status === "finished" ? (
            <Card>
              <CardBody className="space-y-4">
                <p className="text-sm font-semibold">Game over</p>
                {state.me ? (
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="numeric text-2xl font-semibold text-accent">
                        {state.me.score.toLocaleString("en-US")}
                      </p>
                      <p className="text-[11px] text-text-subtle">points</p>
                    </div>
                    <div>
                      <p className="numeric text-2xl font-semibold">
                        {state.me.correct}/{state.me.answered}
                      </p>
                      <p className="text-[11px] text-text-subtle">correct</p>
                    </div>
                    <div>
                      <p className="numeric text-2xl font-semibold">{state.me.bestStreak}</p>
                      <p className="text-[11px] text-text-subtle">best streak</p>
                    </div>
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Link href="/blitz" className={buttonClass("primary", "sm")}>
                    Play again
                  </Link>
                  <Link href="/leaderboard" className={buttonClass("ghost", "sm")}>
                    Weekly leaderboard
                  </Link>
                </div>
              </CardBody>
            </Card>
          ) : null}
        </div>

        {state.kind === "multi" ? (
          <Card>
            <CardBody className="space-y-2">
              <p className="text-xs font-semibold">Players</p>
              <ol className="space-y-1.5">
                {state.players.map((p, i) => (
                  <li
                    key={p.userId}
                    className={cn(
                      "flex items-center gap-2 rounded px-2 py-1.5 text-xs",
                      p.isMe && "bg-accent-soft",
                    )}
                  >
                    <span className="numeric w-4 text-text-subtle">{i + 1}</span>
                    {i === 0 && state.status !== "lobby" ? <Crown className="h-3 w-3 text-warning" /> : null}
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    {state.status !== "lobby" ? (
                      <>
                        <span className="numeric text-text-subtle">{p.finished ? "done" : `${p.lives}♥`}</span>
                        <span className="numeric w-12 text-right font-semibold">{p.score}</span>
                      </>
                    ) : null}
                  </li>
                ))}
              </ol>
            </CardBody>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
