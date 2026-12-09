import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter_Tight, Roboto_Mono } from "next/font/google";
import "./globals.css";

const interTight = Inter_Tight({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-inter-tight",
});
const robotoMono = Roboto_Mono({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-roboto-mono",
});

export const metadata: Metadata = {
  title: "MedSupply — Medicine Supply Intelligence",
  description:
    "Predicts stockout and expiry risk across a regional hospital network and recommends human-approved transfers and procurement.",
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`h-full ${interTight.variable} ${robotoMono.variable}`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
