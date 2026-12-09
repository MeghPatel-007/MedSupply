import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { nextCookies } from "better-auth/next-js";

import { DEMO_STAFF } from "./demo-staff";

type CreateAuthOptions = {
  databasePath?: string;
  secret?: string;
  baseURL?: string;
};

/** Signed cookie cache lifetime for stateless Vercel instances. */
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
const USE_SERVERLESS_SESSION_CACHE = process.env.VERCEL === "1";

export function defaultDatabasePath(): string {
  if (process.env.AUTH_DB_PATH) return process.env.AUTH_DB_PATH;
  // Vercel functions write only to /tmp, so they use signed session cookies.
  return process.env.VERCEL
    ? join(tmpdir(), "medsupply", "auth.sqlite")
    : ".data/auth.sqlite";
}

/**
 * One SQLite file inside the container, per ADR-0002. The secret is read from
 * the environment only; production refuses to boot without it.
 */
export function createAuth({
  databasePath = defaultDatabasePath(),
  secret = process.env.BETTER_AUTH_SECRET,
  baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
}: CreateAuthOptions = {}) {
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET must be set in the environment.");
  }

  mkdirSync(dirname(databasePath), { recursive: true });
  const database = new DatabaseSync(databasePath);
  database.exec("PRAGMA journal_mode = WAL;");

  const auth = betterAuth({
    appName: "MedSupply",
    baseURL,
    secret,
    database,
    emailAndPassword: {
      enabled: true,
    },
    session: {
      cookieCache: {
        // Vercel functions do not share SQLite. This cache lets each instance
        // verify sessions; revocation takes effect when the signed cache expires.
        enabled: USE_SERVERLESS_SESSION_CACHE,
        maxAge: SESSION_MAX_AGE_SECONDS,
      },
    },
    user: {
      additionalFields: {
        // Set by the seed (or a later admin flow), never by public sign-up.
        role: {
          type: "string",
          required: false,
          defaultValue: "facility_pharmacist",
          input: false,
        },
        facility: {
          type: "string",
          required: false,
          input: false,
        },
      },
    },
    plugins: [nextCookies()],
  });

  return { auth, database };
}

export type AuthContext = ReturnType<typeof createAuth>;

/**
 * Better Auth has no built-in migrate-on-boot. Migrations and demo staff seeding
 * run once per process on the first auth request (or from instrumentation.ts).
 */
export async function migrateAndSeed({ auth, database }: AuthContext) {
  const { runMigrations } = await getMigrations(auth.options);
  await runMigrations();

  const findUser = database.prepare('SELECT id FROM "user" WHERE email = ?');
  const assignScope = database.prepare(
    'UPDATE "user" SET role = ?, facility = ? WHERE email = ?',
  );

  for (const staff of DEMO_STAFF) {
    if (!findUser.get(staff.email)) {
      await auth.api.signUpEmail({
        body: {
          email: staff.email,
          password: staff.password,
          name: staff.name,
        },
      });
    }
    assignScope.run(staff.role, staff.facility, staff.email);
  }
}

let context: AuthContext | null = null;
let ready: Promise<AuthContext> | null = null;

export function getAuthContext(): AuthContext {
  context ??= createAuth();
  return context;
}

export function ensureAuthReady(): Promise<AuthContext> {
  ready ??= (async () => {
    const current = getAuthContext();
    await migrateAndSeed(current);
    return current;
  })();
  return ready;
}
