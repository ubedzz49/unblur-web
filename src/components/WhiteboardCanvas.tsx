"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CaptureUpdateAction, Excalidraw, reconcileElements } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { RemoteExcalidrawElement } from "@excalidraw/excalidraw/data/reconcile";
import { useRoomContext } from "@livekit/components-react";
import "@excalidraw/excalidraw/index.css";
import { THEMES, isThemeId } from "@/lib/looks";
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

// The board itself. Loaded only in the browser (Excalidraw needs the DOM), from inside the
// LiveKit room so it can use the call's connection.
export default function WhiteboardCanvas() {
  const room = useRoomContext();
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const tracker = useRef(new VersionTracker());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const theme = useBoardTheme();
  const { localeCode } = useTranslation();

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
    if (changed.length > 0) send(encodeMessage({ type: "elements", elements: changed }));
  }, [api, send]);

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

// The board follows the person's colour theme: dark themes get Excalidraw's dark mode.
function useBoardTheme(): "light" | "dark" {
  const [mode, setMode] = useState<"light" | "dark">("light");
  useEffect(() => {
    const read = () => {
      const id = document.documentElement.dataset.theme;
      setMode(isThemeId(id) ? THEMES[id].mode : "dark");
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return mode;
}
