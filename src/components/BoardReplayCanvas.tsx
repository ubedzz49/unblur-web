"use client";

import { useEffect, useRef, useState } from "react";
import { CaptureUpdateAction, Excalidraw } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import "@excalidraw/excalidraw/index.css";
import { BoardReplay, type BoardTimeline } from "@/lib/board-replay";
import { useBoardTheme } from "./board-theme";

interface BoardReplayCanvasProps {
  timeline: BoardTimeline;
  // the clip's audio: the board follows its current time, including pauses and seeking
  audio: HTMLAudioElement | null;
}

// The session's whiteboard, redrawn in step with the clip's audio. Read only; loaded only in the
// browser (Excalidraw needs the DOM).
export default function BoardReplayCanvas({ timeline, audio }: BoardReplayCanvasProps) {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const replay = useRef<BoardReplay | null>(null);
  const theme = useBoardTheme();

  useEffect(() => {
    if (!api) return;
    const r = new BoardReplay(timeline);
    replay.current = r;
    const show = (elements: unknown[]) =>
      api.updateScene({ elements: elements as ExcalidrawElement[], captureUpdate: CaptureUpdateAction.NEVER });

    let lastPosition = -1;
    const draw = () => {
      const elements = r.at(audio?.currentTime ?? 0);
      if (r.position !== lastPosition) {
        lastPosition = r.position;
        show(elements);
      }
    };
    // frame the view on the finished drawing, so it stays still while the drawing appears; 0.8
    // leaves a margin and keeps the drawing clear of the menu bar along the bottom
    const fit = () => {
      const final = r.final() as unknown as ExcalidrawElement[];
      if (final.length > 0) api.scrollToContent(final, { fitToViewport: true, viewportZoomFactor: 0.8, animate: false });
    };

    let frame = 0;
    let started = false;
    const loop = () => {
      draw();
      frame = requestAnimationFrame(loop);
    };
    const play = () => {
      if (!started) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(loop);
    };
    const stop = () => {
      if (!started) return;
      cancelAnimationFrame(frame);
      draw();
    };
    // Excalidraw loads its starting scene after handing over the API, and that load replaces
    // anything set before it finishes, so wait until it has loaded and knows its size
    const start = () => {
      const state = api.getAppState();
      if (state.isLoading || !state.width || !state.height) {
        frame = requestAnimationFrame(start);
        return;
      }
      started = true;
      fit();
      draw();
      if (audio && !audio.paused) play();
    };
    frame = requestAnimationFrame(start);
    audio?.addEventListener("play", play);
    audio?.addEventListener("pause", stop);
    audio?.addEventListener("seeked", stop);
    audio?.addEventListener("ended", stop);
    return () => {
      cancelAnimationFrame(frame);
      audio?.removeEventListener("play", play);
      audio?.removeEventListener("pause", stop);
      audio?.removeEventListener("seeked", stop);
      audio?.removeEventListener("ended", stop);
    };
  }, [api, timeline, audio]);

  return (
    <div className="board-replay h-full w-full">
      <Excalidraw
        excalidrawAPI={setApi}
        theme={theme}
        viewModeEnabled
        zenModeEnabled
        UIOptions={{ canvasActions: { loadScene: false, saveToActiveFile: false, export: false, toggleTheme: false, changeViewBackgroundColor: false, clearCanvas: false, saveAsImage: false } }}
      />
    </div>
  );
}
