"use client";
// DEV ONLY (2026-12-14): the Teach me lesson, for the owner's screenshots. ?step=N opens at step N (0-based).
import { notFound, useSearchParams } from "next/navigation";
import { TeachTable } from "@/tutorial/TeachTable";

export default function DevLearn() {
  if (process.env.NODE_ENV === "production") notFound();
  const q = useSearchParams();
  if (q.get("phone")) {
    const inner = new URLSearchParams(q); inner.delete("phone");
    return <iframe src={`/dev/learn?${inner}`} width={442} height={884} className="fixed left-0 top-0 border-0" title="lesson" />;
  }
  return <TeachTable key={q.get("step") ?? "0"} startAt={Number(q.get("step")) || 0} onDone={(f) => alert(f ? "Lesson done" : "Skipped")} />;
}
