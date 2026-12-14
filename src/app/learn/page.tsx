"use client";
// TEACH ME (owner 2026-12-12, built 2026-12-14): the guided first game, on this phone only. No sign-in, nothing sent.
// Finishing or skipping marks the phone as taught, so the first-Play question isn't asked again. "Play a real game"
// at the end opens a bot table the normal way (age check + sign-in on the home screen).
import { useRouter } from "next/navigation";
import { TeachTable } from "@/tutorial/TeachTable";
import { markLearned } from "@/tutorial/learned";

export default function Learn() {
  const router = useRouter();
  return (
    <TeachTable onDone={(finished) => {
      markLearned();
      router.replace(finished ? "/?go=bots" : "/");
    }} />
  );
}
