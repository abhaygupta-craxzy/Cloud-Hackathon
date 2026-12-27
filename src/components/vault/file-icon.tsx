import {
  FileText,
  FileSpreadsheet,
  Presentation,
  Image as ImageIcon,
  Archive,
  File as FileIcon,
} from "lucide-react";

export function FileTypeBadge({
  fileType,
  fileName,
  size = "md",
}: {
  fileType: string;
  fileName?: string;
  size?: "sm" | "md" | "lg";
}) {
  const lower = (fileName || "").toLowerCase();
  const isPdf = lower.endsWith(".pdf");

  const boxSize =
    size === "lg"
      ? "h-11 w-11 rounded-xl"
      : size === "sm"
      ? "h-7 w-7 rounded-lg"
      : "h-9 w-9 rounded-lg";
  const iconSize = size === "lg" ? "h-5 w-5" : size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";

  if (isPdf) {
    return (
      <div
        className={`${boxSize} flex items-center justify-center shrink-0 border`}
        style={{
          backgroundColor: "var(--accent-storage-tint)",
          color: "var(--accent-storage)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <FileText className={iconSize} />
      </div>
    );
  }

  switch (fileType) {
    case "document":
      return (
        <div
          className={`${boxSize} flex items-center justify-center shrink-0 border`}
          style={{
            backgroundColor: "var(--accent-files-tint)",
            color: "var(--accent-files)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <FileText className={iconSize} />
        </div>
      );
    case "spreadsheet":
      return (
        <div
          className={`${boxSize} flex items-center justify-center shrink-0 border`}
          style={{
            backgroundColor: "var(--accent-activity-tint)",
            color: "var(--accent-activity)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <FileSpreadsheet className={iconSize} />
        </div>
      );
    case "presentation":
      return (
        <div
          className={`${boxSize} flex items-center justify-center shrink-0 border`}
          style={{
            backgroundColor: "var(--accent-folders-tint)",
            color: "var(--accent-folders)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <Presentation className={iconSize} />
        </div>
      );
    case "image":
      return (
        <div
          className={`${boxSize} flex items-center justify-center shrink-0 border`}
          style={{
            backgroundColor: "var(--accent-dashboard-tint)",
            color: "var(--accent-dashboard)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <ImageIcon className={iconSize} />
        </div>
      );
    case "archive":
      return (
        <div
          className={`${boxSize} flex items-center justify-center shrink-0 border`}
          style={{
            backgroundColor: "var(--accent-members-tint)",
            color: "var(--accent-members)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <Archive className={iconSize} />
        </div>
      );
    default:
      return (
        <div
          className={`${boxSize} flex items-center justify-center shrink-0 border border-[var(--border-subtle)] bg-[var(--bg-recessed)] text-[var(--text-secondary)]`}
        >
          <FileIcon className={iconSize} />
        </div>
      );
  }
}
