"use client";

import { useEffect, useRef, useState } from "react";
import DailyIframe, { DailyCall } from "@daily-co/daily-js";
import styles from "./VideoCallEmbed.module.css";
import { LiveKitCall } from "./LiveKitCall";
import { isWhiteboardRoom } from "@/lib/whiteboard-sync";

// A LiveKit join link is the server's public URL (absolute, or a same-origin path like /livekit)
// with provider=livekit, the room and a signed token. Returns the websocket URL LiveKit's client
// connects to, plus the token, or null for any other kind of link.
export function parseLiveKitJoinUrl(joinUrl: string, origin: string): { serverUrl: string; token: string } | null {
  let url: URL;
  try {
    url = new URL(joinUrl, origin);
  } catch {
    return null;
  }
  const token = url.searchParams.get("token");
  if (url.searchParams.get("provider") !== "livekit" || !token) return null;
  const protocol = url.protocol === "https:" || url.protocol === "wss:" ? "wss:" : "ws:";
  return { serverUrl: `${protocol}//${url.host}${url.pathname.replace(/\/+$/, "")}`, token };
}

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
  // meeting-service tags LiveKit join links with provider=livekit; anything else is a Daily room
  const liveKit = parseLiveKitJoinUrl(joinUrl, typeof window === "undefined" ? "http://localhost" : window.location.origin);
  if (liveKit) {
    return (
      <LiveKitCall
        serverUrl={liveKit.serverUrl}
        token={liveKit.token}
        onLeave={onLeave}
        whiteboard={isWhiteboardRoom(joinUrl)}
      />
    );
  }
  return <DailyCallEmbed joinUrl={joinUrl} onLeave={onLeave} />;
}

function DailyCallEmbed({ joinUrl, onLeave }: VideoCallEmbedProps) {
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
