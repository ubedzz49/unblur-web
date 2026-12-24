"use client";

import { useState } from "react";
import { LiveKitRoom, VideoConference } from "@livekit/components-react";
import "@livekit/components-styles";
import styles from "./VideoCallEmbed.module.css";

interface LiveKitCallProps {
  serverUrl: string;
  token: string;
  onLeave?: () => void;
}

// The in-page call for rooms on a self-hosted LiveKit server, using LiveKit's prebuilt
// conference layout (video grid, mic/camera/screen-share controls, chat, leave).
export function LiveKitCall({ serverUrl, token, onLeave }: LiveKitCallProps) {
  const [error, setError] = useState<string | null>(null);

  if (error) {
    return <p className={styles.error}>{error}</p>;
  }

  return (
    <div className={styles.frame} data-lk-theme="default">
      <LiveKitRoom
        serverUrl={serverUrl}
        token={token}
        connect
        video
        audio
        onDisconnected={() => onLeave?.()}
        onError={() => setError("Couldn't join the call — check your connection and try again.")}
        style={{ height: "100%" }}
      >
        <VideoConference />
      </LiveKitRoom>
    </div>
  );
}
