"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ThemePreference } from "@/types/database";

type ResolvedTheme = "light" | "dark";

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (next: ThemePreference, persistRemote?: boolean) => void;
  syncFromServer: (pref?: ThemePreference) => void;
}

const STORAGE_KEY = "campusdrive-theme";
const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyThemeToDom(pref: ThemePreference): ResolvedTheme {
  const resolved = pref === "system" ? resolveSystemTheme() : pref;
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", resolved);
    document.documentElement.classList.toggle("dark", resolved === "dark");
  }
  return resolved;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPrefState] = useState<ThemePreference>("system");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");

  useEffect(() => {
    const cached = localStorage.getItem(STORAGE_KEY);
    const initial: ThemePreference =
      cached === "light" || cached === "dark" || cached === "system" ? cached : "system";
    if (initial !== "system") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPrefState(initial);
    }
    setResolvedTheme(applyThemeToDom(initial));
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      setResolvedTheme(applyThemeToDom(preference));
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference, persistRemote = true) => {
    setPrefState(next);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, next);
    }
    setResolvedTheme(applyThemeToDom(next));

    if (persistRemote) {
      fetch("/api/settings/theme", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme_preference: next }),
      }).catch(() => {});
    }
  }, []);

  const syncFromServer = useCallback((pref?: ThemePreference) => {
    if (!pref) return;
    if (pref === "light" || pref === "dark" || pref === "system") {
      const cached = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
      // Do not let server default 'system' overwrite an explicit local choice
      if (pref === "system" && (cached === "light" || cached === "dark")) {
        return;
      }
      setPrefState(pref);
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEY, pref);
      }
      setResolvedTheme(applyThemeToDom(pref));
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ preference, resolvedTheme, setPreference, syncFromServer }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
