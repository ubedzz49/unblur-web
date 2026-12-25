// The whiteboard of an answer clip: the board as it stood when the clip starts, then each change
// at its time (seconds from the clip start). Built by ai-notes-service from the call's board log.

export interface ReplayElement {
  id: string;
  version: number;
  isDeleted?: boolean;
  [field: string]: unknown;
}

export interface BoardTimeline {
  version: 1;
  initial: ReplayElement[];
  frames: { t: number; elements: ReplayElement[] }[];
}

// Replays a timeline at any time. Playing forward only applies the frames since the last call,
// so it is cheap to ask every animation frame; seeking back starts over from the initial board.
export class BoardReplay {
  private scene = new Map<string, ReplayElement>();
  private next = 0;
  private lastT = -Infinity;

  constructor(private readonly timeline: BoardTimeline) {
    this.reset();
  }

  private reset() {
    this.scene = new Map(this.timeline.initial.map((el) => [el.id, el]));
    this.next = 0;
    this.lastT = -Infinity;
  }

  private apply(elements: ReplayElement[]) {
    for (const el of elements) {
      const known = this.scene.get(el.id);
      if (!known || el.version > known.version) this.scene.set(el.id, el);
    }
  }

  // how many frames have been applied: the scene only changes when this does
  get position() {
    return this.next;
  }

  at(t: number): ReplayElement[] {
    if (t < this.lastT) this.reset();
    this.lastT = t;
    const frames = this.timeline.frames;
    while (this.next < frames.length && frames[this.next].t <= t) this.apply(frames[this.next++].elements);
    return [...this.scene.values()];
  }

  // everything drawn by the end of the clip, to frame the view once so it doesn't jump around
  final(): ReplayElement[] {
    const replay = new BoardReplay(this.timeline);
    return replay.at(Infinity).filter((el) => !el.isDeleted);
  }
}

export function isBoardTimeline(value: unknown): value is BoardTimeline {
  const v = value as BoardTimeline | null;
  return !!v && v.version === 1 && Array.isArray(v.initial) && Array.isArray(v.frames);
}
