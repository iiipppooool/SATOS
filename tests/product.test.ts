import { describe, expect, it } from "vitest";
import {
  BLITZ,
  applyAnswer,
  basePoints,
  isTimedOut,
  makeRoomCode,
  multiplierFor,
  NEW_PLAYER,
  normaliseRoomCode,
  rankPlayers,
  startOfUtcWeek,
} from "@/lib/domain/blitz";
import {
  canStartForm,
  formFromConfig,
  homeForm,
  mulberry32,
  PER_TEST,
  practiceTestCount,
  shuffleWith,
} from "@/lib/domain/forms";
import { isPaidStatus, remainingToday, utcDay } from "@/lib/domain/entitlements";
import { currentStreak, previousDay } from "@/lib/domain/streak";
import { buildVocabQueue } from "@/lib/domain/vocab";
import { calculateScore } from "@/lib/domain/calculator";
import { VOCABULARY } from "@/lib/content/vocabulary";
import { isPublicPath } from "@/lib/public-paths";
import { safeNext } from "@/lib/safe-next";
import { upcomingSatDates } from "@/lib/brand";

describe("practice test forms", () => {
  it("derives the number of tests from the scarcest domain", () => {
    const full = (n: number) => Object.fromEntries(Object.entries(PER_TEST).map(([d, k]) => [d, k * n]));
    expect(practiceTestCount(full(80))).toBe(80);
    expect(practiceTestCount({})).toBe(1);
    // Plenty of Math does not make more tests while one R&W domain is short.
    expect(practiceTestCount({ ...full(80), "craft-and-structure": 15 * 2 + 7 })).toBe(2);
  });

  it("is reproducible: the same seed shuffles the same way", () => {
    const a = [1, 2, 3, 4, 5, 6, 7, 8];
    const b = [...a];
    shuffleWith(a, mulberry32(42));
    shuffleWith(b, mulberry32(42));
    expect(a).toEqual(b);
  });

  it("gives every question one home form in range", () => {
    for (const id of ["a", "b", "cq1", "zzz"]) {
      const form = homeForm(id, 4);
      expect(form).toBeGreaterThanOrEqual(1);
      expect(form).toBeLessThanOrEqual(4);
      expect(homeForm(id, 4)).toBe(form);
    }
  });

  it("limits free plans to the first forms", () => {
    expect(canStartForm(1, 1)).toBe(true);
    expect(canStartForm(2, 1)).toBe(false);
    expect(canStartForm(40, null)).toBe(true);
  });

  it("reads a form back from a session config, and ignores junk", () => {
    expect(formFromConfig(JSON.stringify({ shape: "full", form: { form: 2, formCount: 3 } }))).toEqual({
      form: 2,
      formCount: 3,
    });
    expect(formFromConfig(JSON.stringify({ shape: "full" }))).toBeNull();
    expect(formFromConfig("not json")).toBeNull();
    expect(formFromConfig(null)).toBeNull();
  });
});

describe("Blitz rules", () => {
  it("builds the multiplier every three in a row, capped", () => {
    expect([0, 2, 3, 5, 6, 9, 30].map(multiplierFor)).toEqual([1, 1, 2, 2, 3, 4, 4]);
  });

  it("scores the fourth correct answer in a row at x2", () => {
    let state = NEW_PLAYER;
    const points: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const out = applyAnswer(state, { correct: true, timedOut: false, difficulty: 1 });
      points.push(out.points);
      state = out.state;
    }
    expect(points).toEqual([100, 100, 100, 200]);
    expect(state.bestStreak).toBe(4);
  });

  it("costs a life and resets the streak on a wrong answer or a timeout", () => {
    const streaky = { ...NEW_PLAYER, streak: 5, bestStreak: 5 };
    const wrong = applyAnswer(streaky, { correct: false, timedOut: false, difficulty: 3 });
    expect(wrong.state.lives).toBe(BLITZ.lives - 1);
    expect(wrong.state.streak).toBe(0);
    expect(wrong.state.bestStreak).toBe(5);
    const late = applyAnswer(streaky, { correct: true, timedOut: true, difficulty: 3 });
    expect(late.points).toBe(0);
    expect(late.state.lives).toBe(BLITZ.lives - 1);
  });

  it("ends the game on the last life", () => {
    const last = { ...NEW_PLAYER, lives: 1 };
    expect(applyAnswer(last, { correct: false, timedOut: false, difficulty: 1 }).outOfLives).toBe(true);
  });

  it("rewards harder questions", () => {
    expect(basePoints(5)).toBeGreaterThan(basePoints(1));
    expect(basePoints(99)).toBe(basePoints(5));
  });

  it("times out only after the deadline plus the grace period", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    const atDeadline = new Date(start.getTime() + BLITZ.questionSeconds * 1000);
    expect(isTimedOut(start, atDeadline)).toBe(false);
    expect(isTimedOut(start, new Date(atDeadline.getTime() + BLITZ.graceMs + 1))).toBe(true);
  });

  it("makes readable 6-character codes and normalises typed ones", () => {
    const code = makeRoomCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(normaliseRoomCode(" ab-c12 ")).toBe("ABC12");
  });

  it("starts the weekly board on Monday 00:00 UTC", () => {
    expect(startOfUtcWeek(new Date("2026-12-19T15:00:00Z")).toISOString()).toBe("2026-12-14T00:00:00.000Z");
    expect(startOfUtcWeek(new Date("2026-12-14T00:00:00Z")).toISOString()).toBe("2026-12-14T00:00:00.000Z");
  });

  it("ranks by score, then correct answers", () => {
    const ranked = rankPlayers([
      { userId: "a", score: 100, correct: 1, finishedAt: null },
      { userId: "b", score: 300, correct: 3, finishedAt: null },
      { userId: "c", score: 300, correct: 4, finishedAt: null },
    ]);
    expect(ranked.map((p) => p.userId)).toEqual(["c", "b", "a"]);
  });
});

describe("entitlements", () => {
  const now = new Date("2026-06-01T00:00:00Z");
  const later = new Date("2026-07-01T00:00:00Z");
  const earlier = new Date("2026-05-01T00:00:00Z");

  it("grants access while active or trialing", () => {
    expect(isPaidStatus("active", later, now)).toBe(true);
    expect(isPaidStatus("trialing", null, now)).toBe(true);
  });

  it("keeps access through a failed renewal only within the period", () => {
    expect(isPaidStatus("past_due", later, now)).toBe(true);
    expect(isPaidStatus("past_due", earlier, now)).toBe(false);
  });

  it("ends access when cancelled or never paid", () => {
    expect(isPaidStatus("canceled", later, now)).toBe(false);
    expect(isPaidStatus("none", null, now)).toBe(false);
    expect(isPaidStatus("incomplete", later, now)).toBe(false);
  });

  it("counts the daily allowance down to zero, not below", () => {
    expect(remainingToday(25, 10)).toBe(15);
    expect(remainingToday(25, 40)).toBe(0);
    expect(remainingToday(null, 1000)).toBeNull();
  });

  it("keys days in UTC", () => {
    expect(utcDay(new Date("2026-03-01T23:30:00-05:00"))).toBe("2026-03-02");
  });
});

describe("daily streak", () => {
  it("counts back from today, or from yesterday if today is not done", () => {
    expect(currentStreak(["2026-12-17", "2026-12-18", "2026-12-19"], "2026-12-19")).toBe(3);
    expect(currentStreak(["2026-12-17", "2026-12-18"], "2026-12-19")).toBe(2);
    expect(currentStreak(["2026-12-15", "2026-12-17"], "2026-12-19")).toBe(0);
  });

  it("crosses month and year boundaries", () => {
    expect(previousDay("2027-01-01")).toBe("2026-12-31");
    expect(previousDay("2028-03-01")).toBe("2028-02-29");
  });
});

describe("vocabulary", () => {
  it("has unique ids and every sentence uses its word", () => {
    const ids = VOCABULARY.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const w of VOCABULARY) {
      expect(w.sentence.toLowerCase()).toContain(w.word.toLowerCase().slice(0, Math.max(4, w.word.length - 3)));
    }
  });

  it("puts overdue cards first and caps new words per day", () => {
    const now = new Date("2026-12-19T12:00:00Z");
    const queue = buildVocabQueue(
      ["a", "b", "c", "d", "e"],
      [
        { wordId: "b", dueAt: new Date("2026-12-19T10:00:00Z"), firstSeenAt: new Date("2026-12-10T00:00:00Z") },
        { wordId: "a", dueAt: new Date("2026-12-18T10:00:00Z"), firstSeenAt: new Date("2026-12-19T01:00:00Z") },
        { wordId: "c", dueAt: new Date("2026-12-25T10:00:00Z"), firstSeenAt: new Date("2026-12-10T00:00:00Z") },
      ],
      now,
      2,
    );
    expect(queue.due).toEqual(["a", "b"]);
    expect(queue.newIntroducedToday).toBe(1);
    expect(queue.fresh).toEqual(["d"]);
    expect(queue.unseenCount).toBe(2);
  });
});

describe("score calculator", () => {
  it("spans 400 to 1600", () => {
    expect(calculateScore({ rw1: 0, rw2: 0, math1: 0, math2: 0 }).total).toBe(400);
    expect(calculateScore({ rw1: 27, rw2: 27, math1: 22, math2: 22 }).total).toBe(1600);
  });

  it("routes from module 1 and caps the easier route", () => {
    const easy = calculateScore({ rw1: 10, rw2: 27, math1: 8, math2: 22 });
    expect(easy.rwTier).toBe("easy");
    expect(easy.rwScaled).toBeLessThanOrEqual(650);
    expect(calculateScore({ rw1: 20, rw2: 10, math1: 16, math2: 10 }).rwTier).toBe("hard");
  });

  it("clamps impossible inputs", () => {
    expect(calculateScore({ rw1: 99, rw2: -4, math1: Number.NaN, math2: 22 }).rwRaw).toBeGreaterThan(0);
  });

  it("never scores more correct answers lower", () => {
    let previous = 0;
    for (let n = 0; n <= 22; n += 1) {
      const total = calculateScore({ rw1: 27, rw2: 27, math1: 22, math2: n }).total!;
      expect(total).toBeGreaterThanOrEqual(previous);
      previous = total;
    }
  });
});

describe("routing helpers", () => {
  it("treats marketing pages and the webhook as public, the app as private", () => {
    for (const p of ["/", "/pricing", "/daily", "/score-calculator", "/api/stripe/webhook", "/login"]) {
      expect(isPublicPath(p)).toBe(true);
    }
    for (const p of ["/dashboard", "/blitz", "/exam/abc", "/api/blitz/ABC123", "/pricingx", "/admin/import"]) {
      expect(isPublicPath(p)).toBe(false);
    }
  });

  it("only follows same-site return paths", () => {
    expect(safeNext("/exam")).toBe("/exam");
    expect(safeNext("//evil.com")).toBe("/dashboard");
    expect(safeNext("https://evil.com")).toBe("/dashboard");
    expect(safeNext("/\\evil.com")).toBe("/dashboard");
    expect(safeNext(null)).toBe("/dashboard");
  });

  it("drops SAT dates once they pass", () => {
    const dates = upcomingSatDates(new Date("2027-03-07T00:00:00Z"));
    expect(dates.every((d) => d.days >= 0)).toBe(true);
    expect(dates.map((d) => d.iso)).not.toContain("2027-03-06");
  });
});
