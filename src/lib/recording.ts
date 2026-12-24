/**
 * Whether calls on this deployment are recorded. Set at build time; anything other than
 * "false" counts as on, so a deployment that forgets the flag still warns users rather
 * than recording them silently. Turn it off only where the video provider records nothing
 * (e.g. the self-hosted LiveKit dev stack).
 */
export function sessionsRecorded(value: string | undefined = process.env.NEXT_PUBLIC_SESSIONS_RECORDED): boolean {
  return value?.trim().toLowerCase() !== "false";
}
