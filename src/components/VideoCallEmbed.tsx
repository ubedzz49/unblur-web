"use client";

import { useEffect, useRef, useState } from "react";
import DailyIframe, { DailyCall } from "@daily-co/daily-js";
import styles from "./VideoCallEmbed.module.css";

interface VideoCallEmbedProps {
  joinUrl: string;
  // called once the participant leaves (either via Daily's own leave button, or the tab/window
  // closing) -- callers use this to collapse the embed back to a "rejoin" state, not to mark
  // anything as complete server-side (that's still a separate explicit action, e.g. the
  // booking's own "Complete" button).
  onLeave?: () => void;
}

// Embeds the actual call in-page via Daily's iframe SDK, instead of the old behavior of
// window.open()-ing joinUrl in a new tab. Used by 1-on-1 resolution bookings, seminars, and
// GDs alike -- all three already get a real joinUrl from meeting-service, this component just
// renders whichever one it's given. GD's own speaking-queue UI (Socket.IO, separate from this)
// sits alongside this, not inside it -- Daily only owns the audio/video here.
export function VideoCallEmbed({ joinUrl, onLeave }: VideoCallEmbedProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const callRef = useRef<DailyCall | null>(null);
  const [error, setError] = useState<string | null>(null);

  // latest-ref pattern: the join effect below should only re-run (tear down + rejoin) when
  // joinUrl itself changes, never just because the caller passed a new onLeave closure identity
  const onLeaveRef = useRef(onLeave);
  useEffect(() => {
    onLeaveRef.current = onLeave;
  });

  useEffect(() => {
    if (!containerRef.current) return;

    const call = DailyIframe.createFrame(containerRef.current, {
      iframeStyle: { width: "100%", height: "100%", border: "0" },
      showLeaveButton: true,
    });
    callRef.current = call;

    call.on("left-meeting", () => onLeaveRef.current?.());
    call.on("error", (event) => setError(event?.errorMsg ?? "The call hit an error"));

    call.join({ url: joinUrl }).catch(() => {
      setError("Couldn't join the call — check your connection and try again.");
    });

    return () => {
      // destroy(), not just leave() -- unmounting means this component is going away entirely,
      // so the underlying iframe/media must be torn down too, not left running in the background
      call.destroy();
      callRef.current = null;
    };
  }, [joinUrl]);

  if (error) {
    return <p className={styles.error}>{error}</p>;
  }

  return <div ref={containerRef} className={styles.frame} />;
}
