"use client";

import { LogIn, Monitor } from "lucide-react";

export function AuthGate() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900/30 to-slate-900">
      <div className="flex flex-col items-center gap-8 rounded-2xl border border-white/10 bg-white/5 p-12 backdrop-blur-xl">
        <Monitor className="h-16 w-16 text-purple-400" />
        <div className="text-center">
          <h1 className="text-3xl font-bold text-white">
            Bundu Family Signage
          </h1>
          <p className="mt-2 text-white/50">
            Connect your Google account to display photos, calendar, and tasks
          </p>
        </div>

        <a
          href="/api/auth/google"
          className="flex items-center gap-3 rounded-xl bg-white px-8 py-4 text-lg font-semibold text-slate-900 transition-transform hover:scale-105"
        >
          <LogIn className="h-5 w-5" />
          Connect Google Account
        </a>

        <div className="max-w-sm text-center text-sm text-white/30">
          Requires access to Google Calendar, Tasks, and Photos (read-only).
          Press{" "}
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">
            F
          </kbd>{" "}
          for fullscreen.
        </div>
      </div>
    </div>
  );
}
