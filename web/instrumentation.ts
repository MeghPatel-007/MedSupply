/**
 * Better Auth migrates and seeds the local SQLite file when the server starts,
 * so the first login never races the schema. Route handlers call the same
 * idempotent guard as a fallback.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { ensureAuthReady } = await import("./lib/auth");
  await ensureAuthReady();
}
