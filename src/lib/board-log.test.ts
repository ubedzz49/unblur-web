import { describe, expect, it } from "vitest";
import { BoardLog, MAX_CHANGES_PER_BATCH, MAX_PENDING_CHANGES, MERGE_WITHIN_MS, type BoardBatch } from "./board-log";

type El = { id: string; version: number };

describe("BoardLog", () => {
  it("sends the changes with when each happened and when the batch went out", async () => {
    let clock = 1000;
    const sent: BoardBatch<El>[] = [];
    const log = new BoardLog<El>(async (b) => void sent.push(b), () => clock);
    log.add([{ id: "a", version: 1 }]);
    clock = 1000 + MERGE_WITHIN_MS;
    log.add([]);
    log.add([{ id: "a", version: 2 }]);
    clock = 3000;
    await log.flush();
    expect(sent).toEqual([
      {
        sentAt: 3000,
        changes: [
          { at: 1000, elements: [{ id: "a", version: 1 }] },
          { at: 1000 + MERGE_WITHIN_MS, elements: [{ id: "a", version: 2 }] },
        ],
      },
    ]);
    await log.flush();
    expect(sent).toHaveLength(1);
  });

  it("keeps changes that failed to send for the next try, in order", async () => {
    let fail = true;
    const sent: BoardBatch<El>[] = [];
    const log = new BoardLog<El>(async (b) => {
      if (fail) throw new Error("offline");
      sent.push(b);
    });
    log.add([{ id: "a", version: 1 }]);
    await log.flush();
    log.add([{ id: "b", version: 1 }]);
    fail = false;
    await log.flush();
    expect(sent[0].changes.flatMap((c) => c.elements.map((e) => e.id))).toEqual(["a", "b"]);
  });

  it("sends at most one server-sized batch at a time and caps what waits", async () => {
    const sent: BoardBatch<El>[] = [];
    let clock = 0;
    const spaced = new BoardLog<El>(async (b) => void sent.push(b), () => (clock += MERGE_WITHIN_MS));
    for (let i = 0; i < MAX_PENDING_CHANGES + 10; i++) spaced.add([{ id: String(i), version: 1 }]);
    const log = spaced;
    expect(log.size).toBe(MAX_PENDING_CHANGES);
    await log.flush();
    expect(sent[0].changes).toHaveLength(MAX_CHANGES_PER_BATCH);
    expect(sent[0].changes[0].elements[0].id).toBe("10");
  });

  it("merges changes within a quarter second into one, keeping the newest copy of each element", async () => {
    let clock = 0;
    const sent: BoardBatch<El & { text?: string }>[] = [];
    const log = new BoardLog<El & { text?: string }>(async (b) => void sent.push(b), () => clock);
    log.add([{ id: "t", version: 1, text: "s" }]);
    clock = 100;
    log.add([{ id: "t", version: 2, text: "sh" }, { id: "u", version: 1 }]);
    clock = 200;
    log.add([{ id: "t", version: 3, text: "sha" }]);
    clock = 600;
    log.add([{ id: "t", version: 4, text: "shad" }]);
    await log.flush();
    expect(sent[0].changes).toEqual([
      { at: 0, elements: [{ id: "t", version: 3, text: "sha" }, { id: "u", version: 1 }] },
      { at: 600, elements: [{ id: "t", version: 4, text: "shad" }] },
    ]);
  });

  it("keeps a copy of each element, not the board's own object", async () => {
    const sent: BoardBatch<El & { x: number }>[] = [];
    const log = new BoardLog<El & { x: number }>(async (b) => void sent.push(b));
    const el = { id: "a", version: 1, x: 1 };
    log.add([el]);
    el.x = 99;
    await log.flush();
    expect(sent[0].changes[0].elements[0].x).toBe(1);
  });

  it("tells the sender which batch is the last one", async () => {
    const finals: boolean[] = [];
    const log = new BoardLog<El>(async (_b, final) => void finals.push(final));
    log.add([{ id: "a", version: 1 }]);
    await log.flush();
    log.add([{ id: "a", version: 2 }]);
    await log.flush(true);
    expect(finals).toEqual([false, true]);
  });
});
