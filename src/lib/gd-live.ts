// What gd-service sends on "speaking_state". speakingSince is when the current turn started, by
// the server's clock (null when that person isn't speaking).
export interface GdSpeakingState {
  speakers: { userId: string; spokenSeconds: number; limitSeconds: number; speakingSince?: number | null }[];
  serverNow?: number;
}

// Seconds used so far, including the turn in progress. The server owns the real count; this
// only keeps the bar moving between its updates. clockOffsetMs is server time minus local time.
export function liveSpokenSeconds(
  speaker: GdSpeakingState["speakers"][number],
  clockOffsetMs: number,
  nowMs: number,
): number {
  if (!speaker.speakingSince) return speaker.spokenSeconds;
  const turn = Math.max(0, Math.floor((nowMs + clockOffsetMs - speaker.speakingSince) / 1000));
  return Math.min(speaker.limitSeconds, speaker.spokenSeconds + turn);
}
