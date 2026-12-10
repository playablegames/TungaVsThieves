// CHAT TEXT (owner 2026-12-05): "only text, no emoji nonsense, text input is limited" — so nobody spams and the log
// stays small. Letters of any language (Hinglish, Hindi), numbers, spaces and plain punctuation; everything else
// (emoji, symbols) is dropped. Used by the type box AND the server, so both agree.
export const CHAT_MAX = 200; // (owner 2026-12-10 "not unreasonable": was 80, too short to argue a case)
const NOT_TEXT = /[^\p{L}\p{M}\p{N} .,!?'"\-:;()/&@#%+=*₹]/gu;
/** while typing: drop what isn't text, cap the length (spaces kept so you can keep typing) */
export const typingText = (t: string) => t.replace(/\s/g, " ").replace(NOT_TEXT, "").slice(0, CHAT_MAX);
/** what is sent and stored */
export const cleanText = (t: unknown) => String(t ?? "").replace(/\s+/g, " ").replace(NOT_TEXT, "").replace(/ +/g, " ").trim().slice(0, CHAT_MAX);
