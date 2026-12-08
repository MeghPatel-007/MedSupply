import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { requireStaffSession } from "@/lib/session";

export default async function LoginPage() {
  const session = await requireStaffSession(await headers());
  if (session) redirect("/dashboard");

  return (
    <main className="flex flex-1 items-center justify-center bg-bone-white px-6 py-16">
      <div className="motion-login-card w-full max-w-[460px] rounded-card border border-lichen bg-paper p-10">
        <LoginForm />
      </div>
    </main>
  );
}
