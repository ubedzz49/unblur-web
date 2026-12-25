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

export class BoardLog<E> {
  private pending: BoardChange<E>[] = [];
  private sending = false;

  constructor(
    private readonly send: (batch: BoardBatch<E>) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {}

  add(elements: readonly E[]) {
    if (elements.length === 0) return;
    this.pending.push({ at: this.now(), elements: [...elements] });
    if (this.pending.length > MAX_PENDING_CHANGES) this.pending.splice(0, this.pending.length - MAX_PENDING_CHANGES);
  }

  get size() {
    return this.pending.length;
  }

  // sends what is waiting; on failure the changes go back to the front to be tried next time
  async flush(): Promise<void> {
    if (this.sending || this.pending.length === 0) return;
    this.sending = true;
    const changes = this.pending.splice(0, MAX_CHANGES_PER_BATCH);
    try {
      await this.send({ sentAt: this.now(), changes });
    } catch {
      this.pending.unshift(...changes);
    } finally {
      this.sending = false;
    }
  }
}
