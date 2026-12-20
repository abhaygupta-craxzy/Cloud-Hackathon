import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

function resolveLocalGitCommit(): string | null {
  try {
    const gitDir = path.join(process.cwd(), ".git");
    const headPath = path.join(gitDir, "HEAD");
    if (!fs.existsSync(headPath)) return null;

    const headContent = fs.readFileSync(headPath, "utf8").trim();
    if (headContent.startsWith("ref: ")) {
      const refRelPath = headContent.slice(5).trim();
      const refFullPath = path.join(gitDir, refRelPath);
      if (fs.existsSync(refFullPath)) {
        return fs.readFileSync(refFullPath, "utf8").trim().slice(0, 7);
      }
      return null;
    }
    return headContent.slice(0, 7);
  } catch {
    return null;
  }
}

export async function GET() {
  const rollNo = process.env.ROLL_NUMBER?.trim();
  const commit =
    process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ||
    process.env.GITHUB_COMMIT_SHA?.slice(0, 7) ||
    resolveLocalGitCommit() ||
    "unavailable";

  if (!rollNo) {
    return NextResponse.json(
      {
        error: "ROLL_NUMBER environment variable is not configured.",
        problem: "Problem 3",
        commit,
        status: "misconfigured",
      },
      { status: 503 }
    );
  }

  return NextResponse.json(
    {
      roll_no: rollNo,
      problem: "Problem 3",
      commit,
      status: "ok",
      service: "CampusDrive Multi-Tenant Vault",
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
