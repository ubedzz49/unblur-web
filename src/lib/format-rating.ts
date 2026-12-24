/** Average rating as shown in the UI: one decimal, or a dash when nobody has rated yet. */
export function formatAvgRating(stats: { avgRating: number; ratingCount: number }): string {
  return stats.ratingCount > 0 ? stats.avgRating.toFixed(1) : "—";
}
