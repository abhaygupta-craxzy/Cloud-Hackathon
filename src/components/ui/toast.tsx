"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  type: ToastType;
}

interface ToastContextValue {
  toast: (opts: { title: string; description?: string; type?: ToastType }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    ({
      title,
      description,
      type = "info",
    }: {
      title: string;
      description?: string;
      type?: ToastType;
    }) => {
      const id = Math.random().toString(36).slice(2, 9);
      setItems((prev) => [...prev, { id, title, description, type }]);
      setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-full pointer-events-none">
        {items.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto glass-elevated flex items-start gap-3 rounded-xl p-3.5 transition-all"
          >
            {item.type === "success" && (
              <CheckCircle2 className="h-5 w-5 text-[var(--accent-security)] shrink-0 mt-0.5" />
            )}
            {item.type === "error" && (
              <AlertCircle className="h-5 w-5 text-[var(--accent-members)] shrink-0 mt-0.5" />
            )}
            {item.type === "info" && (
              <Info className="h-5 w-5 text-[var(--accent-files)] shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[var(--text-main)]">{item.title}</p>
              {item.description && (
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">{item.description}</p>
              )}
            </div>
            <button
              onClick={() => dismiss(item.id)}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] p-0.5 rounded-md transition-colors"
              aria-label="Close notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
