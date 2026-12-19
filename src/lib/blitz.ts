import "server-only";
import { prisma } from "./db";
import { parseStringList } from "./json-fields";
import {
  BLITZ,
  applyAnswer,
  isTimedOut,
  makeRoomCode,
  questionDeadline,
  rankPlayers,
  startOfUtcWeek,
} from "./domain/blitz";
import { shuffleWith } from "./domain/forms";

/**
 * Blitz engine.
 *
 * Every rule that affects the score runs here, never in the browser: the
 * client only says "I chose this option for question n". The server knows
 * which question the player is on and when it was served, so a modified client
 * cannot skip questions, answer late, or pick its own score.
 */

export class BlitzError extends Error {}

async function pickQuestions(count: number): Promise<string[]> {
  const pool = await prisma.question.findMany({
    where: { active: true, format: "mcq" },
    select: { id: true },
  });
  const ids = pool.map((q) => q.id);
  shuffleWith(ids, Math.random);
  return ids.slice(0, count);
}

async function uniqueCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = makeRoomCode();
    const clash = await prisma.blitzRoom.findUnique({ where: { code }, select: { id: true } });
    if (!clash) return code;
  }
  throw new BlitzError("Could not allocate a room code. Try again.");
}

export async function createRoom(userId: string, kind: "solo" | "multi"): Promise<string> {
  const questionIds = await pickQuestions(BLITZ.questionsPerRoom);
  if (questionIds.length === 0) throw new BlitzError("There are no questions to play with yet.");

  const code = await uniqueCode();
  const now = new Date();
  const solo = kind === "solo";

  await prisma.blitzRoom.create({
    data: {
      code,
      kind,
      hostId: userId,
      // Solo games start at once and end on lives or questions, not a clock.
      status: solo ? "playing" : "lobby",
      startedAt: solo ? now : null,
      questionIds: JSON.stringify(questionIds),
      durationSec: BLITZ.roomSeconds,
      players: {
        create: { userId, questionStartedAt: solo ? now : null },
      },
    },
  });
  return code;
}

export async function joinRoom(code: string, userId: string): Promise<void> {
  const room = await prisma.blitzRoom.findUnique({
    where: { code },
    include: { players: { select: { userId: true } } },
  });
  if (!room || room.kind !== "multi") throw new BlitzError("No room with that code.");
  if (room.players.some((p) => p.userId === userId)) return;
  if (room.status !== "lobby") throw new BlitzError("That game has already started.");
  if (room.players.length >= BLITZ.maxPlayers) throw new BlitzError("That room is full.");

  await prisma.blitzPlayer.create({ data: { roomId: room.id, userId } });
}

export async function startRoom(code: string, userId: string): Promise<void> {
  const room = await prisma.blitzRoom.findUnique({ where: { code } });
  if (!room) throw new BlitzError("No room with that code.");
  if (room.hostId !== userId) throw new BlitzError("Only the host can start the game.");
  if (room.status !== "lobby") return;

  const now = new Date();
  // Conditional update, so two clicks cannot start the game twice.
  const updated = await prisma.blitzRoom.updateMany({
    where: { id: room.id, status: "lobby" },
    data: {
      status: "playing",
      startedAt: now,
      endsAt: new Date(now.getTime() + room.durationSec * 1000),
    },
  });
  if (updated.count === 0) return;
  await prisma.blitzPlayer.updateMany({
    where: { roomId: room.id },
    data: { questionStartedAt: now, lastSeenAt: now },
  });
}

type RoomWithPlayers = NonNullable<Awaited<ReturnType<typeof loadRoom>>>;

function loadRoom(code: string) {
  return prisma.blitzRoom.findUnique({
    where: { code },
    include: { players: { include: { user: { select: { name: true } } } } },
  });
}

/**
 * Bring a room up to date with the clock: time out questions nobody answered
 * (a closed tab still loses its lives), end the room when its clock runs out,
 * and mark it finished once every player is done.
 */
async function settle(room: RoomWithPlayers, now: Date): Promise<void> {
  if (room.status !== "playing") return;
  const questionIds = parseStringList(room.questionIds);
  const roomOver = room.endsAt !== null && now > room.endsAt;

  for (const player of room.players) {
    if (player.finishedAt || !player.questionStartedAt) continue;

    let state = { ...pickState(player) };
    let index = player.currentIndex;
    let startedAt = player.questionStartedAt;
    let finished = false;

    // Each expired question costs a life, as if the player had let it run out.
    while (!finished && isTimedOut(startedAt, now)) {
      const outcome = applyAnswer(state, { correct: false, timedOut: true, difficulty: 1 });
      state = outcome.state;
      index += 1;
      startedAt = new Date(questionDeadline(startedAt).getTime() + BLITZ.graceMs);
      finished = outcome.outOfLives || index >= questionIds.length;
    }

    if (roomOver) finished = true;

    if (index !== player.currentIndex || finished) {
      await prisma.blitzPlayer.updateMany({
        where: { id: player.id, currentIndex: player.currentIndex, finishedAt: null },
        data: {
          ...state,
          currentIndex: index,
          questionStartedAt: startedAt,
          finishedAt: finished ? now : null,
        },
      });
    }
  }

  const fresh = await prisma.blitzPlayer.count({
    where: { roomId: room.id, finishedAt: null },
  });
  if (fresh === 0 || roomOver) {
    await prisma.blitzRoom.update({ where: { id: room.id }, data: { status: "finished" } });
  }
}

function pickState(p: {
  score: number;
  answered: number;
  correct: number;
  streak: number;
  bestStreak: number;
  lives: number;
}) {
  return {
    score: p.score,
    answered: p.answered,
    correct: p.correct,
    streak: p.streak,
    bestStreak: p.bestStreak,
    lives: p.lives,
  };
}

export interface BlitzQuestionView {
  index: number;
  id: string;
  stimulus: string | null;
  stimulusTitle: string | null;
  stem: string;
  section: string;
  skillName: string;
  choices: Array<{ id: string; label: string; text: string }>;
  deadline: string;
}

export interface BlitzRoomState {
  code: string;
  kind: "solo" | "multi";
  status: "lobby" | "playing" | "finished";
  isHost: boolean;
  endsAt: string | null;
  serverNow: string;
  totalQuestions: number;
  me: (ReturnType<typeof pickState> & { finished: boolean; index: number }) | null;
  players: Array<{
    userId: string;
    name: string;
    score: number;
    correct: number;
    answered: number;
    lives: number;
    streak: number;
    finished: boolean;
    isMe: boolean;
  }>;
  question: BlitzQuestionView | null;
}

export async function getRoomState(code: string, userId: string): Promise<BlitzRoomState | null> {
  const now = new Date();
  let room = await loadRoom(code);
  if (!room) return null;

  await settle(room, now);
  room = await loadRoom(code);
  if (!room) return null;

  const me = room.players.find((p) => p.userId === userId) ?? null;
  if (me) {
    await prisma.blitzPlayer.update({ where: { id: me.id }, data: { lastSeenAt: now } });
  }
  const questionIds = parseStringList(room.questionIds);

  let question: BlitzQuestionView | null = null;
  if (me && !me.finishedAt && room.status === "playing" && me.questionStartedAt) {
    const id = questionIds[me.currentIndex];
    if (id) {
      const q = await prisma.question.findUnique({
        where: { id },
        include: { choices: { orderBy: { order: "asc" } }, skill: { select: { name: true } } },
      });
      if (q) {
        question = {
          index: me.currentIndex,
          id: q.id,
          stimulus: q.stimulus,
          stimulusTitle: q.stimulusTitle,
          stem: q.stem,
          section: q.section,
          skillName: q.skill.name,
          // Only id, label and text: never whether a choice is correct.
          choices: q.choices.map((c) => ({ id: c.id, label: c.label, text: c.text })),
          deadline: questionDeadline(me.questionStartedAt).toISOString(),
        };
      }
    }
  }

  return {
    code: room.code,
    kind: room.kind === "multi" ? "multi" : "solo",
    status: room.status as BlitzRoomState["status"],
    isHost: room.hostId === userId,
    endsAt: room.endsAt?.toISOString() ?? null,
    serverNow: now.toISOString(),
    totalQuestions: questionIds.length,
    me: me
      ? { ...pickState(me), finished: Boolean(me.finishedAt), index: me.currentIndex }
      : null,
    players: rankPlayers(room.players).map((p) => ({
      userId: p.userId,
      name: p.user.name ?? "Player",
      score: p.score,
      correct: p.correct,
      answered: p.answered,
      lives: p.lives,
      streak: p.streak,
      finished: Boolean(p.finishedAt),
      isMe: p.userId === userId,
    })),
    question,
  };
}

export interface AnswerResponse {
  correct: boolean;
  timedOut: boolean;
  points: number;
  correctChoiceId: string | null;
  explanation: string;
}

export async function submitAnswer(
  code: string,
  userId: string,
  input: { index: number; choiceId: string | null },
): Promise<AnswerResponse> {
  const now = new Date();
  const room = await prisma.blitzRoom.findUnique({
    where: { code },
    select: { id: true, status: true, questionIds: true, endsAt: true },
  });
  if (!room || room.status !== "playing") throw new BlitzError("This game is not running.");

  const player = await prisma.blitzPlayer.findUnique({
    where: { roomId_userId: { roomId: room.id, userId } },
  });
  if (!player || player.finishedAt || !player.questionStartedAt) {
    throw new BlitzError("You are not playing in this game.");
  }
  // Answers are for the question the server served, never one the client names.
  if (input.index !== player.currentIndex) throw new BlitzError("That question has moved on.");

  const questionIds = parseStringList(room.questionIds);
  const questionId = questionIds[player.currentIndex];
  if (!questionId) throw new BlitzError("No question to answer.");

  const question = await prisma.question.findUnique({
    where: { id: questionId },
    include: { choices: true },
  });
  if (!question) throw new BlitzError("Question not found.");

  const chosen = input.choiceId
    ? question.choices.find((c) => c.id === input.choiceId) ?? null
    : null;
  const timedOut = isTimedOut(player.questionStartedAt, now);
  const roomOver = room.endsAt !== null && now > room.endsAt;
  const correct = Boolean(chosen?.isCorrect) && !timedOut && !roomOver;

  const outcome = applyAnswer(pickState(player), {
    correct,
    timedOut: timedOut || roomOver,
    difficulty: question.difficulty,
  });
  const nextIndex = player.currentIndex + 1;
  const finished = outcome.outOfLives || nextIndex >= questionIds.length || roomOver;

  // Optimistic lock on currentIndex: a double-submit updates nothing.
  const updated = await prisma.blitzPlayer.updateMany({
    where: { id: player.id, currentIndex: player.currentIndex, finishedAt: null },
    data: {
      ...outcome.state,
      currentIndex: nextIndex,
      questionStartedAt: now,
      lastSeenAt: now,
      finishedAt: finished ? now : null,
    },
  });
  if (updated.count === 0) throw new BlitzError("That question has moved on.");

  return {
    correct,
    timedOut,
    points: outcome.points,
    correctChoiceId: question.choices.find((c) => c.isCorrect)?.id ?? null,
    explanation: question.explanation,
  };
}

export interface LeaderboardRow {
  rank: number;
  userId: string;
  name: string;
  score: number;
  correct: number;
  bestStreak: number;
}

/** Each player's best finished game in the period, highest first. */
export async function getLeaderboard(
  period: "week" | "all",
  limit = 25,
  now: Date = new Date(),
): Promise<LeaderboardRow[]> {
  const rows = await prisma.blitzPlayer.findMany({
    where: {
      finishedAt: period === "week" ? { gte: startOfUtcWeek(now) } : { not: null },
      score: { gt: 0 },
    },
    orderBy: [{ score: "desc" }, { correct: "desc" }],
    take: 1000,
    include: { user: { select: { name: true } } },
  });

  const best = new Map<string, (typeof rows)[number]>();
  for (const row of rows) if (!best.has(row.userId)) best.set(row.userId, row);

  return [...best.values()].slice(0, limit).map((row, i) => ({
    rank: i + 1,
    userId: row.userId,
    name: row.user.name ?? "Player",
    score: row.score,
    correct: row.correct,
    bestStreak: row.bestStreak,
  }));
}

