import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import { AuthGuard } from "./auth-guard";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Leadtrawl — find anything, get the contacts",
  description: "Search anything on Google Maps and export contact-ready leads",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="bg-slate-50 text-slate-900 antialiased min-h-screen">
        <header className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-sm">
          <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-orange-500 text-white text-xs font-bold">
                L
              </div>
              <span className="font-semibold text-slate-900 text-sm">Leadtrawl</span>
              <span className="hidden sm:block text-slate-300 text-xs">|</span>
              <span className="hidden sm:block text-slate-500 text-xs">Search anything, get the contacts</span>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-6 py-8">
          <AuthGuard>{children}</AuthGuard>
        </main>
      </body>
    </html>
  );
}
