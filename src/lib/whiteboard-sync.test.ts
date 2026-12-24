import { describe, expect, it } from "vitest";
import { VersionTracker, decodeMessage, encodeMessage, isWhiteboardRoom } from "./whiteboard-sync";

describe("whiteboard sync", () => {
  it("sends only elements whose version went up", () => {
    const tracker = new VersionTracker();
    const a = { id: "a", version: 1 };
    const b = { id: "b", version: 1 };
    expect(tracker.takeChanged([a, b])).toEqual([a, b]);
    expect(tracker.takeChanged([a, b])).toEqual([]);
    const a2 = { id: "a", version: 2 };
    expect(tracker.takeChanged([a2, b])).toEqual([a2]);
  });

  it("does not echo back what the other side sent", () => {
    const tracker = new VersionTracker();
    const remote = { id: "r", version: 5 };
    tracker.markSeen([remote]);
    expect(tracker.takeChanged([remote])).toEqual([]);
    // an older copy arriving late doesn't lower what we know
    tracker.markSeen([{ id: "r", version: 3 }]);
    expect(tracker.takeChanged([{ id: "r", version: 4 }])).toEqual([]);
    expect(tracker.takeChanged([{ id: "r", version: 6 }])).toHaveLength(1);
  });

  it("round-trips messages and ignores anything malformed", () => {
    expect(decodeMessage(encodeMessage({ type: "hello" }))).toEqual({ type: "hello" });
    const msg = { type: "elements" as const, elements: [{ id: "x", version: 1 }] };
    expect(decodeMessage(encodeMessage(msg))).toEqual(msg);
    expect(decodeMessage("not json")).toBeNull();
    expect(decodeMessage('{"type":"cursor"}')).toBeNull();
    expect(decodeMessage('{"type":"elements","elements":[{"id":1},{"id":"ok","version":2}]}')).toEqual({
      type: "elements",
      elements: [{ id: "ok", version: 2 }],
    });
  });

  it("offers the board only in 1:1 resolution rooms", () => {
    expect(isWhiteboardRoom("/livekit?provider=livekit&room=resolution-abc&token=t")).toBe(true);
    expect(isWhiteboardRoom("/livekit?provider=livekit&room=gd-abc&token=t")).toBe(false);
    expect(isWhiteboardRoom("/livekit?provider=livekit&room=seminar-abc&token=t")).toBe(false);
    expect(isWhiteboardRoom("https://unblur.daily.co/room")).toBe(false);
  });
});
