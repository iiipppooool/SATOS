/**
 * Prisma's datasource `provider` has to live in the schema file: it cannot be
 * read from an environment variable and `prisma.config.ts` does not accept it.
 * The models themselves are provider-agnostic (no native enums, no scalar
 * lists), so the only thing that has to change between SQLite and Postgres is
 * that one line.
 *
 * This script rewrites it to match DATABASE_URL before `prisma generate` runs.
 * Locally the URL is a `file:` one, so it writes "sqlite" -- the value already
 * committed, which leaves the working tree clean. On a Postgres deployment it
 * writes "postgresql" into the ephemeral checkout.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const schemaPath = resolve(root, "prisma/schema.prisma");

function providerFor(url) {
  if (!url) return "sqlite";
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) return "postgresql";
  if (url.startsWith("file:")) return "sqlite";
  throw new Error(
    `DATABASE_URL has an unsupported scheme: ${url.split(":")[0]}:. ` +
      "This app supports file: (SQLite) and postgresql:.",
  );
}

// Read .env when present so `npm run build` behaves the same as the app, but do
// not overwrite a value the platform already injected (Vercel sets it directly).
if (!process.env.DATABASE_URL) {
  try {
    const env = readFileSync(resolve(root, ".env"), "utf8");
    const line = env.split(/\r?\n/).find((l) => /^\s*DATABASE_URL\s*=/.test(l));
    if (line) {
      process.env.DATABASE_URL = line.replace(/^\s*DATABASE_URL\s*=\s*/, "").replace(/^["']|["']$/g, "");
    }
  } catch {
    // No .env yet: fall through to the SQLite default.
  }
}

// On Vercel a missing or SQLite URL can never work: the filesystem is read-only
// at runtime and every deploy starts empty. Stop the build with a clear fix
// instead of letting prisma create a throwaway SQLite file.
if (process.env.VERCEL) {
  const u = process.env.DATABASE_URL ?? "";
  if (!u.startsWith("postgres://") && !u.startsWith("postgresql://")) {
    const env = process.env.VERCEL_ENV ?? "this";
    console.error(
      `\nDATABASE_URL is ${u ? "not a Postgres URL" : "not set"} for the ${env} environment.\n` +
        "Fix: Vercel -> Project -> Storage -> create a Postgres database (e.g. Neon) and connect it\n" +
        `to Production AND Preview, or add DATABASE_URL by hand under Settings -> Environment Variables\n` +
        `with the "${env}" environment ticked. Also set AUTH_SECRET. Then redeploy.\n`,
    );
    process.exit(1);
  }
  if (!process.env.AUTH_SECRET) {
    console.error(`\nAUTH_SECRET is not set for the ${process.env.VERCEL_ENV ?? "this"} environment. Add it under Settings -> Environment Variables (any long random string, e.g. from \`openssl rand -base64 32\`), then redeploy.\n`);
    process.exit(1);
  }
}

const provider = providerFor(process.env.DATABASE_URL);
const schema = readFileSync(schemaPath, "utf8");
const pattern = /(datasource db \{[^}]*?provider\s*=\s*)"[a-z0-9]+"/;

if (!pattern.test(schema)) {
  throw new Error("Could not find the datasource provider in prisma/schema.prisma.");
}

const updated = schema.replace(pattern, `$1"${provider}"`);
if (updated !== schema) {
  writeFileSync(schemaPath, updated);
  console.log(`prisma/schema.prisma: datasource provider set to "${provider}"`);
} else {
  console.log(`prisma/schema.prisma: datasource provider already "${provider}"`);
}
