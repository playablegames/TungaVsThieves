// Persistence. Two implementations behind one interface:
//   memory   - dev/tests, one Node process (`npm run dev`), clients poll
//   supabase - production; service-role key only, RLS on with NO policies (clients never touch tables)
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { State } from "@/rules/game";

/** seconds per decision — every decision gets the same clock ([2.8] 20 s). Older rows carry extra fields; ignored. */
export interface Timers { turn: number }

export interface GameRow {
  code: string;
  version: number;
  status: "lobby" | "playing" | "over";
  hostToken: string;
  /** bot = a bot seat from the lobby · away = a player who timed out twice; a stand-in plays safe for them */
  lobby: { name: string; token: string; bot?: boolean; away?: boolean; strikes?: number;
    /** (2026-10-12) a bot's skill — casual (a beginner: gambles), average, sharp (holds, times Dal Badal) */
    skill?: "casual" | "average" | "sharp";
    /** a person's finished games on their phone (step 5: the bots around a beginner are gentler) */
    games?: number;
    /** TURN ALERTS: this phone's web-push subscription, and whether it has switched away from the game right now */
    push?: { endpoint: string; keys: { p256dh: string; auth: string } } | null; hidden?: boolean;
    /** (designer 2026-10-14) the host muted this player's voice: mic held shut (messages stay open) */
    muted?: boolean;
    /** (2026-12-10) through the start screens (film, who wins, roles in play) */
    ready?: boolean;
    /** PLAY TO PAY (2026-11-29): the signed-in Google account in this seat (server-verified), if any */
    uid?: string;
    /** PLAY TO PAY anti-fraud (2026-11-29): moves this seat made itself, and timers it let run out */
    moves?: number; missed?: number }[];
  state: State | null;
  /** PLAY AGAIN: the table this group moved on to */
  next?: string | null;
  /** when the cards were dealt (ms): how long the game really took (Play to Pay counts only real games) */
  startedAt?: number;
  /** (owner 2026-11-23 lobby safety) names the host removed from this table: they can't sit down again under that name */
  removed?: string[];
  deadline: number | null;
  timers: Timers;
  createdAt: string;
}

export interface ChatMessage { id: number; seat: number; name: string; text: string; at: string; phase: string }

export interface Store {
  get(code: string): Promise<GameRow | null>;
  create(row: GameRow): Promise<boolean>;
  /** optimistic write: succeeds only if the stored version is still `expected` */
  update(row: GameRow, expected: number): Promise<boolean>;
  addMessage(code: string, m: Omit<ChatMessage, "id" | "at">): Promise<void>;
  messages(code: string, sinceId: number): Promise<ChatMessage[]>;
  /** rooms whose decision clock has run out — the server's sweep closes them even if every phone is asleep */
  due(now: number, limit: number): Promise<string[]>;
  /** (owner 2026-11-24) optional phone/email for the WhatsApp group — kept apart from games, so the 90-day game sweep never touches it */
  addContact(c: { name: string; phone: string | null; email: string | null }): Promise<void>;
}

// ------------------------------------------------------------------ memory
type Mem = { games: Map<string, GameRow>; chat: Map<string, ChatMessage[]>; seq: number; contacts?: { name: string; phone: string | null; email: string | null }[] };
const mem: Mem = ((globalThis as unknown as { __tunga?: Mem }).__tunga ??= { games: new Map(), chat: new Map(), seq: 0 });

export const memoryStore: Store = {
  async get(code) { const r = mem.games.get(code); return r ? structuredClone(r) : null; },
  async create(row) { if (mem.games.has(row.code)) return false; mem.games.set(row.code, structuredClone(row)); return true; },
  async update(row, expected) {
    const cur = mem.games.get(row.code);
    if (!cur || cur.version !== expected) return false;
    mem.games.set(row.code, structuredClone(row));
    return true;
  },
  async addMessage(code, m) {
    const list = mem.chat.get(code) ?? [];
    list.push({ ...m, id: ++mem.seq, at: new Date().toISOString() });
    mem.chat.set(code, list.slice(-500));
  },
  async messages(code, since) { return (mem.chat.get(code) ?? []).filter((m) => m.id > since); },
  async due(now, limit) {
    return [...mem.games.values()].filter((g) => g.status === "playing" && g.deadline !== null && g.deadline < now).slice(0, limit).map((g) => g.code);
  },
  async addContact(c) { (mem.contacts ??= []).push(c); },
};

// ------------------------------------------------------------------ supabase
function supabaseStore(sb: SupabaseClient): Store {
  const toRow = (d: Record<string, unknown>): GameRow => ({
    code: d.code as string, version: d.version as number, status: d.status as GameRow["status"],
    hostToken: d.host_token as string, lobby: d.lobby as GameRow["lobby"], state: d.state as State | null,
    deadline: d.deadline as number | null, timers: { turn: Number((d.timers as Timers | null)?.turn) || 20 },
    next: (d.timers as { next?: string } | null)?.next ?? null, createdAt: d.created_at as string,
    startedAt: (d.timers as { startedAt?: number } | null)?.startedAt,
    removed: (d.timers as { removed?: string[] } | null)?.removed ?? [],
  });
  const fromRow = (r: GameRow) => ({
    code: r.code, version: r.version, status: r.status, host_token: r.hostToken, lobby: r.lobby,
    // PLAY AGAIN's new code rides in the timers column (no table change needed)
    state: r.state, deadline: r.deadline, timers: { ...r.timers, ...(r.next ? { next: r.next } : {}), ...(r.removed?.length ? { removed: r.removed } : {}), ...(r.startedAt ? { startedAt: r.startedAt } : {}) },
  });
  return {
    async get(code) {
      const { data, error } = await sb.from("games").select("*").eq("code", code).maybeSingle();
      if (error) throw error;
      return data ? toRow(data) : null;
    },
    async create(row) {
      const { error } = await sb.from("games").insert(fromRow(row));
      if (error && error.code === "23505") return false; // code taken
      if (error) throw error;
      return true;
    },
    async update(row, expected) {
      const { data, error } = await sb.from("games").update(fromRow(row)).eq("code", row.code).eq("version", expected).select("code");
      if (error) throw error;
      return (data ?? []).length === 1;
    },
    async addMessage(code, m) {
      const { error } = await sb.from("messages").insert({ code, seat: m.seat, name: m.name, text: m.text, phase: m.phase });
      if (error) throw error;
    },
    async messages(code, since) {
      const { data, error } = await sb.from("messages").select("*").eq("code", code).gt("id", since).order("id").limit(200);
      if (error) throw error;
      return (data ?? []).map((d) => ({ id: d.id, seat: d.seat, name: d.name, text: d.text, at: d.created_at, phase: d.phase }));
    },
    async due(now, limit) {
      const { data, error } = await sb.from("games").select("code").eq("status", "playing").lt("deadline", now).limit(limit);
      if (error) throw error;
      return (data ?? []).map((d) => d.code as string);
    },
    async addContact(c) {
      const { error } = await sb.from("contacts").insert(c);
      if (error) throw error;
    },
  };
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
export const usingSupabase = Boolean(url && service);
export const store: Store = usingSupabase
  ? supabaseStore(createClient(url!, service!, { auth: { persistSession: false } }))
  : memoryStore;

/** Tell every phone in the game that something changed. Carries NO game information. */
export async function ping(code: string, version: number): Promise<void> {
  if (!usingSupabase) return; // memory mode: clients poll
  try {
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: service!, Authorization: `Bearer ${service}` },
      body: JSON.stringify({ messages: [{ topic: `game:${code}`, event: "v", payload: { version } }] }),
    });
  } catch {
    /* a missed ping only delays an update until the client's fallback poll */
  }
}
