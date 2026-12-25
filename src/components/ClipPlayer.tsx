"use client";

import { useEffect, useState } from "react";
import { fetchClipAudio } from "@/lib/api-clips";
import { useAuth } from "@/lib/auth-context";

// Plays a clip the viewer may hear. The audio needs the sign-in token, so it is fetched once and
// played from a local object URL.
export function ClipPlayer({ clipId }: { clipId: string }) {
  const { token } = useAuth();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let objectUrl: string | null = null;
    let cancelled = false;
    fetchClipAudio(token, clipId)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch((err: Error) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token, clipId]);

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!url) return <p className="text-sm text-muted-foreground">Loading the audio…</p>;
  // eslint-disable-next-line jsx-a11y/media-has-caption -- a transcript summary is shown beside it
  return <audio controls src={url} className="w-full" data-testid="clip-audio" />;
}
