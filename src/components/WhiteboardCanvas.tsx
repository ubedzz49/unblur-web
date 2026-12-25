"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CaptureUpdateAction, Excalidraw, reconcileElements } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { RemoteExcalidrawElement } from "@excalidraw/excalidraw/data/reconcile";
import { useRoomContext } from "@livekit/components-react";
import "@excalidraw/excalidraw/index.css";
import { useBoardTheme } from "./board-theme";
import { useAuth } from "@/lib/auth-context";
import { BoardLog } from "@/lib/board-log";
import { useTranslation } from "@/lib/i18n/context";
import { VersionTracker, WHITEBOARD_TOPIC, decodeMessage, encodeMessage } from "@/lib/whiteboard-sync";

// Excalidraw translates its own tools; these are its codes for the app's languages.
const BOARD_LANGUAGES: Record<string, string> = {
  en: "en",
  hi: "hi-IN",
  es: "es-ES",
  pt: "pt-BR",
  fr: "fr-FR",
  de: "de-DE",
  ja: "ja-JP",
  zh: "zh-CN",
  ar: "ar-SA",
  id: "id-ID",
};

// How often local edits go out at most: fast enough to feel live, slow enough that a freehand
// stroke doesn't send a packet per mouse move.
const SEND_EVERY_MS = 120;

// How often this side's drawing is saved for answer clips: the server only needs it by the end
// of the call, so a few seconds keeps requests rare.
const SAVE_EVERY_MS = 3000;
const SAVE_TIMEOUT_MS = 10_000;
const KEEPALIVE_MAX_BYTES = 60_000;
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

// The board itself. Loaded only in the browser (Excalidraw needs the DOM), from inside the
// LiveKit room so it can use the call's connection.
export default function WhiteboardCanvas() {
  const room = useRoomContext();
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const tracker = useRef(new VersionTracker());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const theme = useBoardTheme();
  const { localeCode } = useTranslation();
  const { token } = useAuth();
  const saveChanges = useBoardLog(room.name, token);

  const send = useCallback(
    (text: string) => {
      room.localParticipant.sendText(text, { topic: WHITEBOARD_TOPIC }).catch(() => {
        // the other side may have just left; their next hello asks for the full scene anyway
      });
    },
    [room],
  );

  const flush = useCallback(() => {
    timer.current = null;
    if (!api) return;
    const changed = tracker.current.takeChanged(api.getSceneElementsIncludingDeleted());
    if (changed.length === 0) return;
    send(encodeMessage({ type: "elements", elements: changed }));
    saveChanges(changed);
  }, [api, send, saveChanges]);

  const onChange = useCallback(() => {
    if (!timer.current) timer.current = setTimeout(flush, SEND_EVERY_MS);
  }, [flush]);

  // The board sits in a scrolling page, and Excalidraw maps the pointer to the canvas from an
  // offset it measured earlier: re-measure on any scroll or resize so strokes land under the pen.
  useEffect(() => {
    if (!api) return;
    const refresh = () => api.refresh();
    window.addEventListener("scroll", refresh, { passive: true, capture: true });
    window.addEventListener("resize", refresh);
    return () => {
      window.removeEventListener("scroll", refresh, { capture: true });
      window.removeEventListener("resize", refresh);
    };
  }, [api]);

  useEffect(() => {
    if (!api) return;
    room.registerTextStreamHandler(WHITEBOARD_TOPIC, async (reader) => {
      const message = decodeMessage(await reader.readAll());
      if (!message) return;
      if (message.type === "hello") {
        const all = api.getSceneElementsIncludingDeleted();
        if (all.length > 0) send(encodeMessage({ type: "elements", elements: [...all] }));
        return;
      }
      const remote = message.elements as unknown as RemoteExcalidrawElement[];
      tracker.current.markSeen(remote);
      const merged = reconcileElements(api.getSceneElementsIncludingDeleted(), remote, api.getAppState());
      api.updateScene({ elements: merged, captureUpdate: CaptureUpdateAction.NEVER });
    });
    // ask whoever is already on the board for what they've drawn so far
    send(encodeMessage({ type: "hello" }));
    return () => {
      room.unregisterTextStreamHandler(WHITEBOARD_TOPIC);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [api, room, send]);

  return (
    <Excalidraw
      excalidrawAPI={setApi}
      onChange={onChange}
      theme={theme}
      langCode={BOARD_LANGUAGES[localeCode] ?? "en"}
      UIOptions={{
        tools: { image: false },
        canvasActions: { loadScene: false, saveToActiveFile: false, export: false, toggleTheme: false },
      }}
    />
  );
}

// Saves this side's changes to the server so a clip from the session can replay the board. The
// last batch goes out with keepalive when the call ends, so leaving doesn't lose it. Returns the
// function that queues changes.
function useBoardLog(roomName: string, token: string | null) {
  const logRef = useRef<BoardLog<{ id: string; version: number }> | null>(null);
  useEffect(() => {
    if (!roomName || !token) return;
    const log = new BoardLog<{ id: string; version: number }>(async (batch, final) => {
      const body = JSON.stringify(batch);
      // keepalive lets the last batch outlive the page, but browsers refuse keepalive bodies over
      // 64 KB, so only a small final batch uses it; a request that hangs is given up and retried
      const res = await fetch(`${API_BASE}/boards/${encodeURIComponent(roomName)}/events`, {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${token}` },
        body,
        keepalive: final && body.length < KEEPALIVE_MAX_BYTES,
        signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
      });
      // a refusal (not in this session, bad batch) won't get better by retrying
      if (res.status >= 500) throw new Error(`board save failed: ${res.status}`);
    });
    logRef.current = log;
    const timer = setInterval(() => void log.flush(), SAVE_EVERY_MS);
    const onHide = () => void log.flush(true);
    window.addEventListener("pagehide", onHide);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", onHide);
      void log.flush(true);
      if (logRef.current === log) logRef.current = null;
    };
  }, [roomName, token]);
  return useCallback((elements: readonly { id: string; version: number }[]) => logRef.current?.add(elements), []);
}
