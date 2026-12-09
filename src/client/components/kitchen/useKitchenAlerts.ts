import { useEffect, useRef, useState } from "react";
import { KITCHEN_NEW_TICKET_MS } from "../../../shared/constants";
import type { KitchenTicket } from "../../../shared/kitchen";
import { serverNow } from "../../lib/serverClock";

function playTone(context: AudioContext) {
  const tone = context.createOscillator();
  const gain = context.createGain();
  const start = context.currentTime;
  tone.frequency.setValueAtTime(740, start);
  gain.gain.setValueAtTime(0.12, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
  tone.connect(gain);
  gain.connect(context.destination);
  tone.start(start);
  tone.stop(start + 0.22);
}

export function useKitchenAlerts(tickets: KitchenTicket[] | undefined) {
  const [sound, setSound] = useState(false);
  const [newUntil, setNewUntil] = useState<ReadonlyMap<string, number>>(new Map());
  const previous = useRef<Set<string> | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const soundOn = useRef(false);

  async function toggleSound() {
    if (soundOn.current) {
      soundOn.current = false;
      setSound(false);
      return;
    }
    // Context dibuat dan diaktifkan dari klik pengguna, bukan dari polling.
    const context = audio.current ?? (audio.current = new AudioContext());
    await context.resume();
    soundOn.current = true;
    setSound(true);
  }

  useEffect(() => {
    if (!tickets) return;
    const before = previous.current;
    previous.current = new Set(tickets.map(({ id }) => id));
    if (!before) return; // Daftar awal adalah riwayat, bukan batch baru.
    const added = tickets.filter(({ id }) => !before.has(id));
    if (!added.length) return;
    const now = serverNow();
    setNewUntil((old) => {
      const next = new Map([...old].filter(([, expires]) => expires > now));
      for (const { id } of added) next.set(id, now + KITCHEN_NEW_TICKET_MS);
      return next;
    });
    if (soundOn.current && audio.current?.state === "running") playTone(audio.current);
  }, [tickets]);

  useEffect(() => () => {
    if (audio.current) void audio.current.close().catch(() => {});
    audio.current = null;
    soundOn.current = false;
  }, []);

  return { sound, toggleSound, newUntil };
}