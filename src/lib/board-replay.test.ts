import { describe, expect, it } from "vitest";
import { BoardReplay, isBoardTimeline, type BoardTimeline } from "./board-replay";

const timeline: BoardTimeline = {
  version: 1,
  initial: [{ id: "a", version: 1 }],
  frames: [
    { t: 2, elements: [{ id: "b", version: 1 }] },
    { t: 5, elements: [{ id: "b", version: 2, x: 9 }, { id: "a", version: 2, isDeleted: true }] },
  ],
};

describe("BoardReplay", () => {
  it("shows the board as it was at any moment of the clip", () => {
    const replay = new BoardReplay(timeline);
    expect(replay.at(0)).toEqual([{ id: "a", version: 1 }]);
    expect(replay.at(2).map((e) => e.id)).toEqual(["a", "b"]);
    expect(replay.position).toBe(1);
    expect(replay.at(6)).toEqual([{ id: "a", version: 2, isDeleted: true }, { id: "b", version: 2, x: 9 }]);
  });

  it("seeking back starts over from the initial board", () => {
    const replay = new BoardReplay(timeline);
    replay.at(10);
    expect(replay.at(1)).toEqual([{ id: "a", version: 1 }]);
    expect(replay.position).toBe(0);
  });

  it("frames the view on everything still on the board at the end", () => {
    expect(new BoardReplay(timeline).final()).toEqual([{ id: "b", version: 2, x: 9 }]);
  });

  it("recognises a timeline", () => {
    expect(isBoardTimeline(timeline)).toBe(true);
    expect(isBoardTimeline({ version: 2 })).toBe(false);
    expect(isBoardTimeline(null)).toBe(false);
  });
});
