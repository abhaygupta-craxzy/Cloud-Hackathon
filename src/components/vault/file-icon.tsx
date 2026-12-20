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
      <div className={`${boxSize} bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center shrink-0`}>
        <FileText className={iconSize} />
      </div>
    );
  }

  switch (fileType) {
    case "document":
      return (
        <div className={`${boxSize} bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0`}>
          <FileText className={iconSize} />
        </div>
      );
    case "spreadsheet":
      return (
        <div className={`${boxSize} bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0`}>
          <FileSpreadsheet className={iconSize} />
        </div>
      );
    case "presentation":
      return (
        <div className={`${boxSize} bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center shrink-0`}>
          <Presentation className={iconSize} />
        </div>
      );
    case "image":
      return (
        <div className={`${boxSize} bg-violet-50 text-violet-600 border border-violet-100 flex items-center justify-center shrink-0`}>
          <ImageIcon className={iconSize} />
        </div>
      );
    case "archive":
      return (
        <div className={`${boxSize} bg-pink-50 text-pink-600 border border-pink-100 flex items-center justify-center shrink-0`}>
          <Archive className={iconSize} />
        </div>
      );
    default:
      return (
        <div className={`${boxSize} bg-slate-100 text-slate-600 border border-slate-200 flex items-center justify-center shrink-0`}>
          <FileIcon className={iconSize} />
        </div>
      );
  }
}

