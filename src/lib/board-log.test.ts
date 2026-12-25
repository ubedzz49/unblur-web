import { describe, expect, it } from "vitest";
import { BoardLog, MAX_CHANGES_PER_BATCH, MAX_PENDING_CHANGES, type BoardBatch } from "./board-log";

type El = { id: string; version: number };

describe("BoardLog", () => {
  it("sends the changes with when each happened and when the batch went out", async () => {
    let clock = 1000;
    const sent: BoardBatch<El>[] = [];
    const log = new BoardLog<El>(async (b) => void sent.push(b), () => clock);
    log.add([{ id: "a", version: 1 }]);
    clock = 1500;
    log.add([]);
    log.add([{ id: "a", version: 2 }]);
    clock = 3000;
    await log.flush();
    expect(sent).toEqual([
      {
        sentAt: 3000,
        changes: [
          { at: 1000, elements: [{ id: "a", version: 1 }] },
          { at: 1500, elements: [{ id: "a", version: 2 }] },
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
    expect(sent[0].changes.map((c) => c.elements[0].id)).toEqual(["a", "b"]);
  });

  it("sends at most one server-sized batch at a time and caps what waits", async () => {
    const sent: BoardBatch<El>[] = [];
    const log = new BoardLog<El>(async (b) => void sent.push(b));
    for (let i = 0; i < MAX_PENDING_CHANGES + 10; i++) log.add([{ id: String(i), version: 1 }]);
    expect(log.size).toBe(MAX_PENDING_CHANGES);
    await log.flush();
    expect(sent[0].changes).toHaveLength(MAX_CHANGES_PER_BATCH);
    expect(sent[0].changes[0].elements[0].id).toBe("10");
  });
});
