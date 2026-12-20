import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: "CampusDrive — Multi-Tenant Cloud File Vault",
  description:
    "One cloud platform. Multiple campuses. Completely isolated workspaces for universities, departments, and organizations.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#F8F9FB] text-slate-900 selection:bg-indigo-100 selection:text-indigo-900">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
