import { ensureAuthReady } from "@/lib/auth";

async function handle(request: Request) {
  const { auth } = await ensureAuthReady();
  return auth.handler(request);
}

export { handle as GET, handle as POST };
