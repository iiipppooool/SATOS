/**
 * Blitz rules, as pure functions so the server and the tests agree exactly.
 *
 * Each player has three lives and a per-question clock. A wrong answer or a
 * timeout costs a life and resets the streak. Correct answers in a row build a
 * multiplier, so accuracy under time pressure is worth more than speed alone.
 * In a multiplayer room the round also ends when the room clock runs out.
 */

export const BLITZ = {
  lives: 3,
  questionSeconds: 60,
  /** Network allowance before an answer is treated as a timeout. */
  graceMs: 3_000,
  roomSeconds: 5 * 60,
  questionsPerRoom: 80,
  maxPlayers: 8,
  /** The multiplier goes up one step every this many correct answers in a row. */
  streakForMultiplierStep: 3,
  maxMultiplier: 4,
} as const;

export interface PlayerState {
  score: number;
  answered: number;
  correct: number;
  streak: number;
  bestStreak: number;
  lives: number;
}

export const NEW_PLAYER: PlayerState = {
  score: 0,
  answered: 0,
  correct: 0,
  streak: 0,
  bestStreak: 0,
  lives: BLITZ.lives,
};

/** x1 for streaks 0-2, x2 for 3-5, x3 for 6-8, capped at x4. */
export function multiplierFor(streak: number): number {
  return Math.min(BLITZ.maxMultiplier, 1 + Math.floor(streak / BLITZ.streakForMultiplierStep));
}

/** Base points rise with difficulty (1-5) so hard questions are worth taking on. */
export function basePoints(difficulty: number): number {
  const d = Math.min(5, Math.max(1, Math.round(difficulty)));
  return 100 + 25 * (d - 1);
}

export interface AnswerOutcome {
  state: PlayerState;
  points: number;
  outOfLives: boolean;
}

export function applyAnswer(
  state: PlayerState,
  input: { correct: boolean; timedOut: boolean; difficulty: number },
): AnswerOutcome {
  const correct = input.correct && !input.timedOut;
  if (correct) {
    // The multiplier comes from the streak built *before* this answer, so the
    // first three correct answers score x1 and the fourth is the first at x2.
    const points = basePoints(input.difficulty) * multiplierFor(state.streak);
    const streak = state.streak + 1;
    return {
      state: {
        score: state.score + points,
        answered: state.answered + 1,
        correct: state.correct + 1,
        streak,
        bestStreak: Math.max(state.bestStreak, streak),
        lives: state.lives,
      },
      points,
      outOfLives: false,
    };
  }
  const lives = Math.max(0, state.lives - 1);
  return {
    state: {
      ...state,
      answered: state.answered + 1,
      streak: 0,
      lives,
    },
    points: 0,
    outOfLives: lives === 0,
  };
}

export function questionDeadline(startedAt: Date): Date {
  return new Date(startedAt.getTime() + BLITZ.questionSeconds * 1000);
}

/** True when an answer arriving at `now` should count as a timeout. */
export function isTimedOut(startedAt: Date, now: Date): boolean {
  return now.getTime() > questionDeadline(startedAt).getTime() + BLITZ.graceMs;
}

/** Room codes avoid 0/O and 1/I/L so they survive being read aloud. */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function makeRoomCode(random: () => number = Math.random, length = 6): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normaliseRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Monday 00:00 UTC of the week containing `now`; leaderboards reset then. */
export function startOfUtcWeek(now: Date): Date {
  const day = now.getUTCDay(); // 0 = Sunday
  const sinceMonday = (day + 6) % 7;
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - sinceMonday));
}

export interface RankedPlayer {
  userId: string;
  score: number;
  correct: number;
  finishedAt: Date | null;
}

/** Higher score first; ties go to more correct answers, then earlier finish. */
export function rankPlayers<T extends RankedPlayer>(players: T[]): T[] {
  return [...players].sort(
    (a, b) =>
      b.score - a.score ||
      b.correct - a.correct ||
      (a.finishedAt?.getTime() ?? Infinity) - (b.finishedAt?.getTime() ?? Infinity),
  );
}
