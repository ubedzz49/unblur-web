"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { fetchClipAudio, fetchClipBoard } from "@/lib/api-clips";
import { useAuth } from "@/lib/auth-context";
import { isBoardTimeline, type BoardTimeline } from "@/lib/board-replay";

const BoardReplayCanvas = dynamic(() => import("./BoardReplayCanvas"), {
  ssr: false,
  loading: () => <p className="text-sm text-muted-foreground">Loading the whiteboard…</p>,
});

// Plays a clip the viewer may hear, with the session's whiteboard redrawn in step when the helper
// used it. The audio and board need the sign-in token, so they are fetched once; the audio plays
// from a local object URL.
export function ClipPlayer({ clipId, hasBoard = false }: { clipId: string; hasBoard?: boolean }) {
  const { token } = useAuth();
  const [url, setUrl] = useState<string | null>(null);
  const [board, setBoard] = useState<BoardTimeline | null>(null);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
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
    // the board is extra: if it can't load, the clip still plays as audio
    if (hasBoard) {
      fetchClipBoard(token, clipId)
        .then((data) => !cancelled && isBoardTimeline(data) && setBoard(data))
        .catch(() => {});
    }
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token, clipId, hasBoard]);

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!url) return <p className="text-sm text-muted-foreground">Loading the audio…</p>;
  return (
    <div className="flex flex-col gap-3">
      {board && (
        <div className="h-[340px] overflow-hidden rounded-md border border-border sm:h-[400px]" data-testid="clip-board">
          <BoardReplayCanvas timeline={board} audio={audio} />
        </div>
      )}
      <audio ref={setAudio} controls src={url} className="w-full" data-testid="clip-audio" />
      {board && <p className="text-xs text-muted-foreground">The whiteboard replays as the helper drew it, in step with the audio.</p>}
    </div>
  );
}
