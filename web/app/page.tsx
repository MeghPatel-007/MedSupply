import { redirect } from "next/navigation";

export default function HomePage() {
  // Hero Landing ships in a later ticket; the workspace is the entry point today.
  redirect("/dashboard");
}
