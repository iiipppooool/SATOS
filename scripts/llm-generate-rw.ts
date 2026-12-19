/**
 * Generate passage-based Reading and Writing questions in audited waves.
 *
 *   npx tsx scripts/llm-generate-rw.ts plan [--tests 80]
 *       How many questions each passage skill still needs, and the estimated
 *       cost. Calls no API.
 *
 *   npx tsx scripts/llm-generate-rw.ts submit --per-skill 25
 *       Submits one Batch API job that drafts that many questions per skill
 *       (capped at what each skill still needs). Spends money.
 *
 *   npx tsx scripts/llm-generate-rw.ts audit
 *       Once the drafting batch has ended: runs the local gates and submits
 *       a second batch in which a different model answers each surviving
 *       question blind. Spends money.
 *
 *   npx tsx scripts/llm-generate-rw.ts finish
 *       Once the audit batch has ended: keeps the questions the auditor
 *       answered the same way with no other defensible option, writes
 *       scripts/out/llm-rw-<date>.json for /admin/import, a review sample,
 *       and the measured cost of the wave.
 *
 * Start with a small wave (--per-skill 10) and read the review sample before
 * scaling up. Credentials: `ant auth login`, or set ANTHROPIC_API_KEY.
 */
import "dotenv/config";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { PrismaClient } from "../src/generated/prisma/client";
import { createAdapter } from "../src/lib/prisma-adapter";
import { PER_TEST } from "../src/lib/domain/forms";
import { ALL_SKILLS } from "../src/lib/domain/taxonomy";
import {
  AUDITOR_MODEL,
  AUDITOR_SYSTEM,
  AuditSchema,
  DraftSchema,
  GENERATOR_MODEL,
  GENERATOR_SYSTEM,
  NEAR_DUPLICATE,
  PROMPT_VERSION,
  SKILL_SPECS,
  TOPICS,
  auditVerdict,
  auditorPrompt,
  estimateCostUSD,
  generatorPrompt,
  jaccard,
  localGates,
  shingles,
  usageCostUSD,
  type Draft,
} from "../src/lib/llm-pipeline";

const OUT = "scripts/out";
const STATE = `${OUT}/llm-pipeline-state.json`;

interface RequestMeta {
  skillId: string;
  difficulty: number;
  topic: string;
}

interface Candidate {
  id: string;
  skillId: string;
  draft: Draft;
  /** Choices in the order shown to the auditor (and later to students). */
  order: number[];
  keyLabel: string;
}

interface State {
  generationBatch?: string;
  requests: Record<string, RequestMeta>;
  auditBatch?: string;
  candidates?: Candidate[];
  rejected: Record<string, number>;
  usage: { model: string; input: number; output: number }[];
}

function argValue(name: string, fallback: number): number {
  const i = process.argv.indexOf(name);
  return i > 0 ? Number(process.argv[i + 1]) : fallback;
}

function loadState(): State {
  return existsSync(STATE)
    ? (JSON.parse(readFileSync(STATE, "utf8")) as State)
    : { requests: {}, rejected: {}, usage: [] };
}

function saveState(state: State) {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(STATE, JSON.stringify(state, null, 2));
}

function reject(state: State, why: string) {
  state.rejected[why] = (state.rejected[why] ?? 0) + 1;
}

/** Current active questions per skill, so the plan only asks for the gap. */
async function countsBySkill(): Promise<Record<string, number>> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  const prisma = new PrismaClient({ adapter: createAdapter(url) });
  const rows = await prisma.question.groupBy({
    by: ["skillId"],
    where: { active: true },
    _count: { _all: true },
  });
  await prisma.$disconnect();
  return Object.fromEntries(rows.map((r) => [r.skillId, r._count._all]));
}

/**
 * Need per passage skill: the domain's per-test count × tests, minus what
 * the domain already has, shared across that domain's LLM skills.
 */
async function needs(tests: number): Promise<Record<string, number>> {
  const counts = await countsBySkill();
  const out: Record<string, number> = {};
  const domains = [...new Set(SKILL_SPECS.map((s) => s.domainId))];
  for (const domain of domains) {
    const have = ALL_SKILLS.filter((s) => s.domainId === domain).reduce((n, s) => n + (counts[s.id] ?? 0), 0);
    const gap = Math.max(0, Math.ceil((PER_TEST[domain] ?? 0) * tests * 1.1) - have);
    const specs = SKILL_SPECS.filter((s) => s.domainId === domain);
    for (const spec of specs) out[spec.skillId] = Math.ceil(gap / specs.length);
  }
  return out;
}

async function plan() {
  const tests = argValue("--tests", 80);
  const need = await needs(tests);
  const total = Object.values(need).reduce((a, b) => a + b, 0);
  console.log(`To reach ${tests} practice tests (with a 10% margin), passage skills need:\n`);
  for (const spec of SKILL_SPECS) console.log(`  ${spec.label.padEnd(36)} ${String(need[spec.skillId]).padStart(5)}`);
  const est = estimateCostUSD(total);
  console.log(`\n  Total accepted questions needed: ${total}`);
  console.log(`  Drafts to request (assuming ${Math.round(60)}% survive the gates): ${est.drafts}`);
  console.log(`  Estimated cost with the Batch API: about $${est.usd.toFixed(0)}`);
  console.log(`\nThis is an estimate from assumed token counts. Run a small wave first;`);
  console.log(`"finish" reports the measured cost, and the plan should be redone from it.`);
}

async function submit() {
  const state = loadState();
  if (state.generationBatch && !state.candidates) {
    throw new Error(`A drafting batch (${state.generationBatch}) is still open. Run "audit" first.`);
  }
  const perSkill = argValue("--per-skill", 10);
  const need = await needs(argValue("--tests", 80));
  const client = new Anthropic();
  const format = zodOutputFormat(DraftSchema);
  const requests: Anthropic.Messages.BatchCreateParams.Request[] = [];
  const meta: Record<string, RequestMeta> = {};
  const stamp = Date.now().toString(36);

  for (const spec of SKILL_SPECS) {
    const n = Math.min(perSkill, need[spec.skillId] ?? 0);
    for (let i = 0; i < n; i += 1) {
      const difficulty = [2, 3, 3, 4][i % 4]!;
      const topic = TOPICS[(i * 7 + spec.skillId.length) % TOPICS.length]!;
      const id = `${spec.skillId}-${stamp}-${i}`;
      meta[id] = { skillId: spec.skillId, difficulty, topic };
      requests.push({
        custom_id: id,
        params: {
          model: GENERATOR_MODEL,
          max_tokens: 16000,
          system: GENERATOR_SYSTEM,
          output_config: { effort: "high", format: { type: format.type, schema: format.schema } },
          messages: [{ role: "user", content: generatorPrompt(spec, topic, difficulty, i) }],
        },
      });
    }
  }

  if (requests.length === 0) {
    console.log("Nothing to do: every passage skill already has enough questions.");
    return;
  }
  const batch = await client.messages.batches.create({ requests });
  saveState({ generationBatch: batch.id, requests: meta, rejected: {}, usage: [] });
  console.log(`Submitted ${requests.length} drafting requests as batch ${batch.id}.`);
  console.log(`Most batches finish within an hour. Then run: npx tsx scripts/llm-generate-rw.ts audit`);
}

async function waitFor(client: Anthropic, id: string): Promise<boolean> {
  const batch = await client.messages.batches.retrieve(id);
  if (batch.processing_status !== "ended") {
    console.log(`Batch ${id} is ${batch.processing_status} (${batch.request_counts.processing} still processing). Try again later.`);
    return false;
  }
  return true;
}

function textOf(message: Anthropic.Messages.Message): string {
  return message.content
    .filter((b): b is Anthropic.Messages.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

async function audit() {
  const state = loadState();
  if (!state.generationBatch) throw new Error('No drafting batch. Run "submit" first.');
  const client = new Anthropic();
  if (!(await waitFor(client, state.generationBatch))) return;

  const candidates: Candidate[] = [];
  const seen: Set<string>[] = [];

  for await (const result of await client.messages.batches.results(state.generationBatch)) {
    const meta = state.requests[result.custom_id];
    if (!meta) continue;
    if (result.result.type !== "succeeded") {
      reject(state, `drafting ${result.result.type}`);
      continue;
    }
    const message = result.result.message;
    state.usage.push({ model: GENERATOR_MODEL, input: message.usage.input_tokens, output: message.usage.output_tokens });
    if (message.stop_reason === "refusal") {
      reject(state, "drafting refused");
      continue;
    }
    if (message.stop_reason === "max_tokens") {
      reject(state, "drafting cut off");
      continue;
    }
    let draft: Draft;
    try {
      const parsed = DraftSchema.safeParse(JSON.parse(textOf(message)));
      if (!parsed.success) {
        reject(state, "schema");
        continue;
      }
      draft = parsed.data;
    } catch {
      reject(state, "not JSON");
      continue;
    }
    const spec = SKILL_SPECS.find((s) => s.skillId === meta.skillId)!;
    const gate = localGates(spec, draft);
    if (gate) {
      reject(state, gate);
      continue;
    }
    const sh = shingles(draft.stimulus);
    if (seen.some((other) => jaccard(sh, other) > NEAR_DUPLICATE)) {
      reject(state, "near-duplicate passage");
      continue;
    }
    seen.push(sh);

    const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    const keyIndex = order.findIndex((i) => draft.choices[i]!.isCorrect);
    candidates.push({ id: result.custom_id, skillId: meta.skillId, draft, order, keyLabel: "ABCD"[keyIndex]! });
  }

  if (candidates.length === 0) {
    saveState({ ...state, candidates });
    console.log("No drafts survived the local gates.", state.rejected);
    return;
  }

  const format = zodOutputFormat(AuditSchema);
  const batch = await client.messages.batches.create({
    requests: candidates.map((c) => ({
      custom_id: c.id,
      params: {
        model: AUDITOR_MODEL,
        max_tokens: 16000,
        system: AUDITOR_SYSTEM,
        output_config: { effort: "high", format: { type: format.type, schema: format.schema } },
        messages: [
          {
            role: "user" as const,
            content: auditorPrompt(c.draft.stimulus, c.draft.stem, c.order.map((i) => c.draft.choices[i]!.text)),
          },
        ],
      },
    })),
  });
  saveState({ ...state, candidates, auditBatch: batch.id });
  console.log(`${candidates.length} drafts passed the local gates; submitted blind audit batch ${batch.id}.`);
  console.log("Rejected so far:", state.rejected);
  console.log(`When it ends, run: npx tsx scripts/llm-generate-rw.ts finish`);
}

async function finish() {
  const state = loadState();
  if (!state.auditBatch || !state.candidates) throw new Error('No audit batch. Run "audit" first.');
  const client = new Anthropic();
  if (!(await waitFor(client, state.auditBatch))) return;

  const byId = new Map(state.candidates.map((c) => [c.id, c]));
  const accepted: Candidate[] = [];
  for await (const result of await client.messages.batches.results(state.auditBatch)) {
    const c = byId.get(result.custom_id);
    if (!c) continue;
    if (result.result.type !== "succeeded") {
      reject(state, `audit ${result.result.type}`);
      continue;
    }
    const message = result.result.message;
    state.usage.push({ model: AUDITOR_MODEL, input: message.usage.input_tokens, output: message.usage.output_tokens });
    if (message.stop_reason === "refusal" || message.stop_reason === "max_tokens") {
      reject(state, `audit ${message.stop_reason}`);
      continue;
    }
    const parsed = (() => {
      try {
        return AuditSchema.safeParse(JSON.parse(textOf(message)));
      } catch {
        return null;
      }
    })();
    if (!parsed?.success) {
      reject(state, "audit unreadable");
      continue;
    }
    const verdict = auditVerdict(c.keyLabel, parsed.data);
    if (verdict) {
      reject(state, verdict);
      continue;
    }
    accepted.push(c);
  }

  // Import-ready rows, in the shape /admin/import expects.
  const rows = accepted.map((c) => ({
    skillId: c.skillId,
    difficulty: c.draft.difficulty,
    format: "mcq",
    stimulus: c.draft.stimulus,
    stimulusTitle: c.draft.stimulusTitle ?? undefined,
    stem: c.draft.stem,
    explanation: c.draft.explanation,
    choices: c.order.map((i, k) => ({
      label: "ABCD"[k],
      text: c.draft.choices[i]!.text,
      isCorrect: c.draft.choices[i]!.isCorrect,
      distractorType: c.draft.choices[i]!.distractorType ?? undefined,
      rationale: c.draft.choices[i]!.rationale,
    })),
    patternName: c.draft.patternName,
    concept: c.draft.concept,
    recognitionCues: c.draft.recognitionCues,
    fastestMethod: c.draft.fastestMethod,
    commonTraps: c.draft.commonTraps,
    generatorId: `llm-${c.skillId}`,
    generatorVersion: PROMPT_VERSION,
    qaStatus: "llm_audited",
    sourceRef: `Drafted by ${GENERATOR_MODEL}, blind-audited by ${AUDITOR_MODEL}`,
  }));

  const day = new Date().toISOString().slice(0, 10);
  const file = `${OUT}/llm-rw-${day}-${Date.now().toString(36)}.json`;
  writeFileSync(file, JSON.stringify(rows, null, 2));

  const spent = state.usage.reduce((sum, u) => sum + usageCostUSD(u.model, u.input, u.output), 0);
  const drafted = Object.keys(state.requests).length;
  console.log(`Accepted ${rows.length} of ${drafted} drafts (${Math.round((rows.length / Math.max(1, drafted)) * 100)}%).`);
  console.log("Rejections:", state.rejected);
  console.log(`Measured cost of this wave: $${spent.toFixed(2)} ($${(spent / Math.max(1, rows.length)).toFixed(3)} per accepted question).`);
  console.log(`\nWrote ${file}.`);
  console.log("Read a sample before importing it at /admin/import (source: questions we wrote).");

  saveState({ requests: {}, rejected: {}, usage: [] });
}

const command = process.argv[2];
const run = { plan, submit, audit, finish }[command as "plan"];
if (!run) {
  console.log("Usage: npx tsx scripts/llm-generate-rw.ts plan|submit|audit|finish");
  process.exit(1);
}
run().catch((error) => {
  if (error instanceof Anthropic.AuthenticationError) {
    console.error("Not signed in to the Claude API. Run `ant auth login`, or set ANTHROPIC_API_KEY.");
  } else if (error instanceof Anthropic.RateLimitError) {
    console.error("Rate limited. Wait a minute and run the same command again.");
  } else if (error instanceof Anthropic.APIError) {
    console.error(`Claude API error ${error.status}: ${error.message}`);
  } else {
    console.error(error);
  }
  process.exit(1);
});
