"use client";
// Table voice over LiveKit (2026-10-07). Same store shape as the mesh (voice.ts), so the screens don't change.
// Each phone sends its voice ONCE to LiveKit's server, which passes it on — 12 phones no longer send 11 copies each.
// Who hears whom is decided by the passes our server hands out (server/livekit.ts):
//   alive → the table room (speak + listen) · out → the table room listen-only + the Gone room (speak + listen)
// so the living can't hear the gone even if a phone misbehaves.
// (2026-10-14, "the game loads slowly") LiveKit is 700 KB: it loads only when a voice call actually starts (start()),
// never for a table of bots or the home screen
import type { Room, Participant, RemoteParticipant } from "livekit-client";
import { loadToken } from "./client";
import { DUCKED, playAndRecord, type VoicePeer, type VoiceSnap } from "./voice";

const PREF = "tunga:voice";
interface Passes { url: string; table: string; gone: string | null; alive: boolean }

const seatOf = (p: Participant) => { const m = /^s(\d+)-/.exec(p.identity); return m ? Number(m[1]) : -1; };

export class LiveKitVoice {
  private rooms: Room[] = [];
  private listeners = new Set<() => void>();
  private hushed = new Set<number>();
  private gen = 0;
  private alive = true;
  private me = { seat: -1, name: "" };
  private amGone = false;
  private held = false;
  private fx: AudioContext | null = null;
  /** everything this phone hears (and says), mixed — the source of the highlight clips */
  private mix: { ac: AudioContext; dest: MediaStreamAudioDestinationNode } | null = null;
  private snap: VoiceSnap = { status: "off", micOn: true, micBlocked: false, speaking: false, peers: {} };

  constructor(private code: string) {}

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getSnapshot = () => this.snap;
  private set(patch: Partial<VoiceSnap>) { this.snap = { ...this.snap, ...patch }; this.listeners.forEach((f) => f()); }

  get wanted() { try { return localStorage.getItem(PREF) !== "off"; } catch { return true; } }

  /** the table moved on: if I went out (or came back), my passes change — reconnect with the new ones */
  setTable(seat: number, name: string, open: boolean, gone: number[]) {
    const moved = seat !== this.me.seat;
    this.me = { seat, name };
    const amGone = !open && gone.includes(seat);
    // my seat changed (the deal re-shuffles seats) or I went out / came back: my passes change — reconnect
    if (amGone !== this.amGone || moved) {
      this.amGone = amGone;
      if (this.rooms.length) { this.stop(); void this.start(); }
    }
  }

  async start() {
    if (this.rooms.length) return;
    const gen = ++this.gen;
    try { localStorage.setItem(PREF, "on"); } catch {}
    this.set({ status: "connecting" });
    const token = loadToken(this.code);
    let passes: Passes;
    try {
      const r = await fetch(`/api/games/${this.code}/voice`, { headers: { "x-player-token": token ?? "" }, cache: "no-store" });
      passes = (await r.json()) as Passes;
      if (!passes.url) throw new Error("LiveKit is off");
    } catch { this.set({ status: "unavailable" }); return; }
    if (gen !== this.gen) return;
    this.alive = passes.alive;
    playAndRecord();
    const { Room, RoomEvent, Track, AudioPresets } = await import("livekit-client");
    if (gen !== this.gen) return;

    const join = async (pass: string, speak: boolean, ghostly = false) => {
      // BATTERY + DATA (research 2026-10-12): the "speech" preset (the default is music quality, ~2× the bits), DTX
      // sends next to nothing while you are silent, RED keeps words through lost packets on mobile networks
      const room = new Room({
        audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        publishDefaults: { audioPreset: AudioPresets.speech, dtx: true, red: true },
      });
      const refresh = () => this.refresh();
      room
        .on(RoomEvent.ParticipantConnected, refresh).on(RoomEvent.ParticipantDisconnected, refresh)
        .on(RoomEvent.ActiveSpeakersChanged, refresh).on(RoomEvent.TrackMuted, refresh).on(RoomEvent.TrackUnmuted, refresh)
        .on(RoomEvent.TrackSubscribed, (track, _pub, p) => {
          if (track.kind === Track.Kind.Audio) {
            this.toMix(track.mediaStreamTrack);
            // the Gone room sounds like ghosts: an echoing, hollow "bhoot" voice (research 2026-10-07)
            if (ghostly && this.bhoot(track.mediaStreamTrack)) { refresh(); return; }
            const el = track.attach();
            el.style.display = "none";
            document.body.appendChild(el);
            if (this.hushed.has(seatOf(p))) (p as RemoteParticipant).setVolume(0);
          }
          refresh();
        })
        .on(RoomEvent.TrackUnsubscribed, (track) => { track.detach().forEach((e) => e.remove()); refresh(); })
        .on(RoomEvent.AudioPlaybackStatusChanged, () => this.set({ status: this.rooms.every((r) => r.canPlaybackAudio) ? "on" : "needs-tap" }))
        .on(RoomEvent.Disconnected, refresh);
      room.on(RoomEvent.LocalTrackPublished, (pub) => { if (pub.track?.kind === Track.Kind.Audio) this.toMix(pub.track.mediaStreamTrack); });
      await room.connect(passes.url, pass, { autoSubscribe: true });
      this.rooms.push(room);
      if (speak) {
        try { await room.localParticipant.setMicrophoneEnabled(this.snap.micOn && !this.held); this.set({ micBlocked: false }); }
        catch { this.set({ micBlocked: true }); }
      }
    };
    try {
      await join(passes.table, true); // (owner 2026-12-07) out players speak too
      if (passes.gone) await join(passes.gone, true, true);
    } catch { this.stop(); this.set({ status: "unavailable" }); return; }
    if (gen !== this.gen) { this.stop(); return; }
    this.set({ status: this.rooms.every((r) => r.canPlaybackAudio) ? "on" : "needs-tap" });
    this.refresh();
  }

  /** who's at the table, who's talking, who muted themselves — from every room this phone is in */
  private refresh() {
    const peers: Record<number, VoicePeer> = {};
    let speaking = false;
    for (const room of this.rooms) {
      speaking ||= room.localParticipant.isSpeaking;
      for (const p of room.remoteParticipants.values()) {
        const seat = seatOf(p);
        if (seat < 0) continue;
        const prev = peers[seat];
        const talking = p.isSpeaking && p.isMicrophoneEnabled;
        peers[seat] = {
          seat, name: p.name ?? "", connected: true, hushed: this.hushed.has(seat),
          muted: prev ? prev.muted && !p.isMicrophoneEnabled : !p.isMicrophoneEnabled,
          speaking: (prev?.speaking ?? false) || talking,
        };
      }
    }
    this.set({ peers, speaking });
  }

  /** a ghost's voice: hollow (band-passed), with a long echo — played through Web Audio instead of a plain <audio> */
  private bhoot(track: MediaStreamTrack): boolean {
    try {
      const ac = (this.fx ??= new AudioContext());
      void ac.resume();
      const src = ac.createMediaStreamSource(new MediaStream([track]));
      const band = ac.createBiquadFilter(); band.type = "bandpass"; band.frequency.value = 900; band.Q.value = 0.9;
      const dry = ac.createGain(); dry.gain.value = 0.85;
      const delay = ac.createDelay(1); delay.delayTime.value = 0.23;
      const feedback = ac.createGain(); feedback.gain.value = 0.42;
      const wet = ac.createGain(); wet.gain.value = 0.55;
      src.connect(band);
      band.connect(dry).connect(ac.destination);
      band.connect(delay); delay.connect(feedback).connect(delay); delay.connect(wet).connect(ac.destination);
      // Chrome only pulls audio from a remote WebRTC track if something plays it — a silent element keeps it flowing
      const keep = new Audio(); keep.srcObject = new MediaStream([track]); keep.muted = true; void keep.play().catch(() => {});
      return true;
    } catch { return false; }
  }

  private toMix(track: MediaStreamTrack) {
    try {
      if (!this.mix) { const ac = new AudioContext(); this.mix = { ac, dest: ac.createMediaStreamDestination() }; }
      void this.mix.ac.resume();
      this.mix.ac.createMediaStreamSource(new MediaStream([track])).connect(this.mix.dest);
    } catch {}
  }

  /** record the next `ms` of what this phone hears as a highlight (kept on this phone only, at most 8) */
  clip(label: string, ms: number) {
    if (!this.mix || typeof MediaRecorder === "undefined") return;
    try {
      const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(this.mix.dest.stream, type ? { mimeType: type, audioBitsPerSecond: 32_000 } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        if (!chunks.length) return;
        const url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType }));
        this.set({ clips: [...(this.snap.clips ?? []), { label, url }].slice(-8) });
      };
      rec.start();
      setTimeout(() => { if (rec.state !== "inactive") rec.stop(); }, ms);
    } catch {}
  }

  /** hold the mic shut (someone else has the floor, last words, or push-to-talk is up) without changing my own mute */
  setHeld(held: boolean) {
    if (held === this.held) return;
    this.held = held;
    for (const r of this.rooms) if (r.localParticipant.permissions?.canPublish !== false) void r.localParticipant.setMicrophoneEnabled(this.snap.micOn && !held).catch(() => {});
  }

  /** browsers won't play sound until the page is touched; one tap unlocks every voice */
  async unlock() {
    void this.fx?.resume();
    void this.mix?.ac.resume();
    await Promise.all(this.rooms.map((r) => r.startAudio().catch(() => {})));
    if (this.rooms.length) this.set({ status: this.rooms.every((r) => r.canPlaybackAudio) ? "on" : "needs-tap" });
  }

  stop(remember = false) {
    this.gen++;
    if (remember) try { localStorage.setItem(PREF, "off"); } catch {}
    for (const r of this.rooms) void r.disconnect();
    this.rooms = [];
    void this.fx?.close().catch(() => {});
    this.fx = null;
    void this.mix?.ac.close().catch(() => {});
    this.mix = null;
    this.set({ status: "off", speaking: false, peers: {} });
  }

  async toggleMic() {
    const on = !this.snap.micOn || this.snap.micBlocked;
    const speakIn = this.rooms.filter((r) => r.localParticipant.permissions?.canPublish !== false);
    try {
      await Promise.all(speakIn.map((r) => r.localParticipant.setMicrophoneEnabled(on && !this.held)));
      this.set({ micOn: on, micBlocked: false });
    } catch { this.set({ micBlocked: true }); }
  }

  /** mute one player for you only */
  hush(seat: number) {
    if (this.hushed.has(seat)) this.hushed.delete(seat); else this.hushed.add(seat);
    this.applyVolume();
    this.refresh();
  }

  private ducked = false;
  /** an update is being spoken on this phone: the table's voices drop under it */
  duck(on: boolean) { this.ducked = on; this.applyVolume(); }
  private applyVolume() {
    for (const room of this.rooms) for (const p of room.remoteParticipants.values())
      p.setVolume(this.hushed.has(seatOf(p)) ? 0 : this.ducked ? DUCKED : 1);
  }
}

const lk = new Map<string, LiveKitVoice>();
export const liveKitVoiceFor = (code: string) => {
  const key = code.toUpperCase();
  if (!lk.has(key)) lk.set(key, new LiveKitVoice(key));
  return lk.get(key)!;
};
