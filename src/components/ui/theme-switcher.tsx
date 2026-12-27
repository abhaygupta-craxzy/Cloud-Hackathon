"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import type { ThemePreference } from "@/types/database";

const OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { preference, setPreference } = useTheme();

  return (
    <div
      role="group"
      aria-label="Theme selection"
      className="inline-flex items-center rounded-xl p-1 border border-[var(--border-subtle)] bg-[var(--bg-recessed)]"
    >
      {OPTIONS.map((opt) => {
        const active = preference === opt.value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setPreference(opt.value)}
            title={`${opt.label} theme`}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 rounded-lg font-medium transition-all ${
              compact ? "px-2 py-1.5 text-[11px]" : "px-3 py-1.5 text-xs"
            } ${
              active
                ? "bg-[var(--bg-elevated)] text-[var(--text-main)] shadow-xs border border-[var(--border-strong)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-main)] border border-transparent"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {!compact && <span>{opt.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
