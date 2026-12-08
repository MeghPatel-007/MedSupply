import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createAuth, migrateAndSeed, type AuthContext } from "@/lib/auth";
import { DEMO_STAFF } from "@/lib/demo-staff";

const ORIGIN = "http://localhost:3000";
let context: AuthContext;
let directory: string;

beforeAll(async () => {
  directory = mkdtempSync(path.join(tmpdir(), "medsupply-auth-"));
  context = createAuth({
    databasePath: path.join(directory, "auth.sqlite"),
    secret: "vitest-only-secret-not-used-outside-tests-0123456789",
    baseURL: ORIGIN,
  });
  await migrateAndSeed(context);
});

afterAll(() => {
  context.database.close();
  rmSync(directory, { recursive: true, force: true });
});

function authRequest(pathname: string, init: RequestInit) {
  return context.auth.handler(
    new Request(`${ORIGIN}/api/auth/${pathname}`, {
      ...init,
      headers: { origin: ORIGIN, "content-type": "application/json", ...init.headers },
    }),
  );
}

async function signIn(email: string, password: string) {
  return authRequest("sign-in/email", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

function cookiesOf(response: Response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

describe("better auth staff accounts", () => {
  it("seeds the coordinator and the three facility pharmacists", async () => {
    for (const staff of DEMO_STAFF) {
      const response = await signIn(staff.email, staff.password);
      expect(response.status).toBe(200);

      const session = await context.auth.api.getSession({
        headers: new Headers({ cookie: cookiesOf(response) }),
      });

      expect(session?.user).toMatchObject({
        email: staff.email,
        role: staff.role,
        facility: staff.facility,
      });
    }
  });

  it("rejects a wrong password", async () => {
    const response = await signIn("coordinator@medsupply.demo", "wrong-password");

    expect(response.status).toBe(401);
    expect((await response.json()).message).toMatch(/invalid/i);
  });

  it("creates a session on sign-in and clears it on sign-out", async () => {
    const response = await signIn("coordinator@medsupply.demo", "medsupply-demo");
    const cookie = cookiesOf(response);

    expect(cookie).not.toBe("");

    const before = await context.auth.api.getSession({
      headers: new Headers({ cookie }),
    });
    expect(before?.user.email).toBe("coordinator@medsupply.demo");

    const signOut = await authRequest("sign-out", {
      method: "POST",
      headers: { cookie },
    });
    expect(signOut.status).toBe(200);

    const after = await context.auth.api.getSession({
      headers: new Headers({ cookie }),
    });
    expect(after).toBeNull();
  });

  it("has no session without a cookie", async () => {
    const session = await context.auth.api.getSession({ headers: new Headers() });

    expect(session).toBeNull();
  });
});
