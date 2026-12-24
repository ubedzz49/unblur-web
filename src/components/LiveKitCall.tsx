"use client";

import { useEffect, useState } from "react";
import { LiveKitRoom, VideoConference, useConnectionState, useRoomContext } from "@livekit/components-react";
import { ConnectionState, MediaDeviceFailure } from "livekit-client";
import { useMe } from "@/lib/queries/users";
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

// Tokens carry the user id (or a guest id) as the identity, so once connected the participant
// renames itself to the signed-in user's name for the other side's tile.
export function DisplayName({ name }: { name: string | undefined }) {
  const room = useRoomContext();
  const state = useConnectionState();
  useEffect(() => {
    if (!name || state !== ConnectionState.Connected || room.localParticipant.name === name) return;
    room.localParticipant.setName(name).catch(() => {
      // cosmetic only: the tile keeps showing the id
    });
  }, [name, state, room]);
  return null;
}

export function LiveKitCall({ serverUrl, token, onLeave }: LiveKitCallProps) {
  const [error, setError] = useState<string | null>(null);
  const [deviceNotice, setDeviceNotice] = useState<string | null>(null);
  const me = useMe();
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
          <DisplayName name={me.data?.name ?? undefined} />
        <VideoConference />
        </LiveKitRoom>
      </div>
    </>
  );
}
