type ClockSample = {
  offset: number;
  clientTime: number;
  tick: number;
};

let sample: ClockSample | undefined;

/** Sinkronkan dari waktu server. Jangan timpa dengan respons paralel yang lebih lama. */
export function syncServerClock(serverTime: string) {
  const parsed = Date.parse(serverTime);
  if (!Number.isFinite(parsed) || (sample && parsed < sample.clientTime + sample.offset)) return;
  const clientTime = Date.now();
  sample = { offset: parsed - clientTime, clientTime, tick: performance.now() };
}

export function serverNow() {
  if (!sample) return Date.now();
  // Jam perangkat bisa diubah saat timer berjalan; hitung selang dengan jam monotonik.
  return sample.clientTime + sample.offset + (performance.now() - sample.tick);
}

export function remainingPaymentSeconds(expiresAt: string) {
  return Math.max(0, Math.ceil((Date.parse(expiresAt) - serverNow()) / 1000));
}
