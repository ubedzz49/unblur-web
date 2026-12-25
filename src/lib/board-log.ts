// Sends what this side draws on a 1:1 call's whiteboard to the server, a batch every few
// seconds, so an answer clip made from the session can replay the board with its audio. Only
// this side's own changes are sent; the other side sends theirs.

export interface BoardChange<E> {
  at: number;
  elements: E[];
}

export interface BoardBatch<E> {
  sentAt: number;
  changes: BoardChange<E>[];
}

// A batch the server would refuse holds at most this many changes; anything beyond waits for the next.
export const MAX_CHANGES_PER_BATCH = 200;
// If the server can't be reached for a long while, the oldest changes are dropped rather than
// letting memory grow for the whole call.
export const MAX_PENDING_CHANGES = 2000;
// Changes this close together are merged into one, keeping the newest copy of each element: a
// stroke or a word being typed is sent many times a second, and the replay only needs a quarter
// second's resolution (the server keeps the same).
export const MERGE_WITHIN_MS = 250;

type Versioned = { id: string; version: number };

export class BoardLog<E extends Versioned> {
  private pending: BoardChange<E>[] = [];
  private sending = false;

  constructor(
    // final: the last send before the board goes away (the caller may use keepalive for it)
    private readonly send: (batch: BoardBatch<E>, final: boolean) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {}

  add(elements: readonly E[]) {
    if (elements.length === 0) return;
    const at = this.now();
    // copies: the board may keep changing the same objects while they wait here
    const copies = elements.map((el) => structuredClone(el));
    const last = this.pending[this.pending.length - 1];
    if (last && at - last.at < MERGE_WITHIN_MS) {
      const byId = new Map(last.elements.map((el) => [el.id, el]));
      for (const el of copies) if (el.version >= (byId.get(el.id)?.version ?? -1)) byId.set(el.id, el);
      last.elements = [...byId.values()];
      return;
    }
    this.pending.push({ at, elements: copies });
    if (this.pending.length > MAX_PENDING_CHANGES) this.pending.splice(0, this.pending.length - MAX_PENDING_CHANGES);
  }

  get size() {
    return this.pending.length;
  }

  // sends what is waiting; on failure the changes go back to the front to be tried next time
  async flush(final = false): Promise<void> {
    if (this.sending || this.pending.length === 0) return;
    this.sending = true;
    const changes = this.pending.splice(0, MAX_CHANGES_PER_BATCH);
    try {
      await this.send({ sentAt: this.now(), changes }, final);
    } catch {
      this.pending.unshift(...changes);
    } finally {
      this.sending = false;
    }
  }
}
