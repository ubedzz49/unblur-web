"use client";

import { useState } from "react";
import { LiveKitRoom, VideoConference } from "@livekit/components-react";
import { MediaDeviceFailure } from "livekit-client";
import "@livekit/components-styles";
import styles from "./VideoCallEmbed.module.css";

interface LiveKitCallProps {
  serverUrl: string;
  token: string;
  onLeave?: () => void;
}

// The in-page call for rooms on a self-hosted LiveKit server, using LiveKit's prebuilt
// conference layout (video grid, mic/camera/screen-share controls, chat, leave).
// A missing or blocked camera/mic is not a failed call: the user stays in the room (they can
// still hear and see the other side, and turn devices on later), so it only gets a notice.
export function isDeviceError(err: unknown): boolean {
  const failure = MediaDeviceFailure.getFailure(err);
  return failure !== undefined && failure !== MediaDeviceFailure.Other;
}

export function LiveKitCall({ serverUrl, token, onLeave }: LiveKitCallProps) {
  const [error, setError] = useState<string | null>(null);
  const [deviceNotice, setDeviceNotice] = useState<string | null>(null);
  const noDevice = () =>
    setDeviceNotice(
      "Your camera or microphone isn't available. You're in the call; turn them on from the controls once they're allowed.",
    );

  if (error) {
    return <p className={styles.error}>{error}</p>;
  }

  return (
    <>
      {deviceNotice && <p className={styles.notice}>{deviceNotice}</p>}
      <div className={styles.frame} data-lk-theme="default">
        <LiveKitRoom
          serverUrl={serverUrl}
          token={token}
          connect
          video
          audio
          onDisconnected={() => onLeave?.()}
          onMediaDeviceFailure={noDevice}
          onError={(err) =>
            isDeviceError(err)
              ? noDevice()
              : setError(
                  "Couldn't join the call — check your connection and try again.",
                )
          }
          style={{ height: "100%" }}
        >
          <VideoConference />
        </LiveKitRoom>
      </div>
    </>
  );
}
