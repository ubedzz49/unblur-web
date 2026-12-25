import { render } from "@testing-library/react";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import type { BoardTimeline } from "@/lib/board-replay";

// A stand-in for Excalidraw: it hands over its API straight away but reports itself as loading
// until the test says otherwise, the way the real one does while it loads its starting scene.
const fake = {
  loading: true,
  updateScene: vi.fn(),
  scrollToContent: vi.fn(),
  getAppState: () => ({ isLoading: fake.loading, width: fake.loading ? 0 : 560, height: fake.loading ? 0 : 400 }),
};
vi.mock("@excalidraw/excalidraw", async () => {
  const { useEffect } = await import("react");
  return {
    CaptureUpdateAction: { NEVER: "never" },
    Excalidraw: ({ excalidrawAPI }: { excalidrawAPI: (api: unknown) => void }) => {
      useEffect(() => excalidrawAPI(fake), [excalidrawAPI]);
      return null;
    },
  };
});
vi.mock("@excalidraw/excalidraw/index.css", () => ({}));
vi.mock("./board-theme", () => ({ useBoardTheme: () => "light" }));

const { default: BoardReplayCanvas } = await import("./BoardReplayCanvas");

const timeline: BoardTimeline = {
  version: 1,
  initial: [{ id: "title", version: 1, type: "text" }],
  frames: [{ t: 10, elements: [{ id: "arrow", version: 1, type: "arrow" }] }],
};
const nextFrame = () => act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))));

describe("BoardReplayCanvas", () => {
  it("waits for the board to load, then shows the opening board and fits the whole drawing", async () => {
    const audio = document.createElement("audio");
    render(<BoardReplayCanvas timeline={timeline} audio={audio} />);
    await nextFrame();
    await nextFrame();
    // anything set while it is still loading would be replaced, so nothing is set yet
    expect(fake.updateScene).not.toHaveBeenCalled();
    expect(fake.scrollToContent).not.toHaveBeenCalled();

    fake.loading = false;
    await nextFrame();
    await nextFrame();
    const shown = fake.updateScene.mock.calls.map((c) => c[0].elements.map((e: { id: string }) => e.id));
    expect(shown).toEqual([["title"]]);
    const [target, opts] = fake.scrollToContent.mock.calls[0];
    expect(target.map((e: { id: string }) => e.id).sort()).toEqual(["arrow", "title"]);
    expect(opts).toMatchObject({ fitToViewport: true });
  });
});
