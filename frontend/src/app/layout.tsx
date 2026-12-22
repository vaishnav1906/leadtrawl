import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import { AuthGuard } from "./auth-guard";
import BackendStatus from "@/components/BackendStatus";
import "./globals.css";

export const metadata: Metadata = {
  title: "Leadtrawl — find anything, get the contacts",
  description: "Search anything on Google Maps and export contact-ready leads",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans text-ink antialiased">
        <header className="sticky top-0 z-50 border-b border-white/10 bg-canvas/70 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
            <a href="/" className="flex items-center gap-3">
              <svg viewBox="-48 -42 96 100" className="h-7 w-7 text-lime" aria-hidden="true">
                <path d="M0 -34 C-17 -34 -28 -22 -28 -8 C-28 12 0 38 0 38 S28 12 28 -8 C28 -22 17 -34 0 -34Z" fill="currentColor" />
                <circle cx="0" cy="-10" r="9" fill="#050d0f" />
                <ellipse cx="0" cy="46" rx="26" ry="7" fill="none" stroke="currentColor" strokeWidth="3" />
                <ellipse cx="0" cy="46" rx="42" ry="11" fill="none" stroke="currentColor" strokeWidth="2" opacity=".5" />
              </svg>
              <span className="font-display text-xl font-bold tracking-tight">Leadtrawl</span>
              <span className="label hidden sm:block">Mission control</span>
            </a>
            <BackendStatus />
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-6 py-10">
          <AuthGuard>{children}</AuthGuard>
        </main>
      </body>
    </html>
  );
}
