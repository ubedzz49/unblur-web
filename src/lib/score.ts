// GD scores are sums of fractions (total time / time spoken), so they are shown to one decimal
// everywhere, the same as the GD results and the home tiles.
export function formatScore(points: number): string {
  return (Number.isFinite(points) ? points : 0).toFixed(1);
}

// speaking time on a profile: seconds when it is under a minute, so a short turn doesn't read as 0
export function formatSpeakingTime(seconds: number): string {
  if (seconds > 0 && seconds < 60) return `${Math.round(seconds)} sec`;
  const minutes = Math.round(seconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
}
