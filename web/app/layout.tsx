import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "MedSupply — Medicine Supply Intelligence",
  description:
    "Predicts stockout and expiry risk across a regional hospital network and recommends human-approved transfers and procurement.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
