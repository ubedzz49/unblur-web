// The shared whiteboard in a 1:1 call keeps both sides' drawings in step over the call's own
// LiveKit connection (a text stream on one topic), so no extra server or storage is needed and
// the board lives only as long as the call.
//
// Messages are small JSON objects:
// - hello: sent on joining; whoever is already there answers with the whole scene.
// - elements: the elements that changed since the last send (Excalidraw bumps an element's
//   version on every edit, deletions included, so "version went up" is the whole diff).

export const WHITEBOARD_TOPIC = "unblur.whiteboard";

// Anything with an id and a version: Excalidraw elements in the app, plain objects in tests.
export interface Versioned {
  id: string;
  version: number;
}

export type WhiteboardMessage<E extends Versioned = Versioned> =
  | { type: "hello" }
  | { type: "elements"; elements: E[] };

export function encodeMessage(message: WhiteboardMessage): string {
  return JSON.stringify(message);
}

// Returns null for anything that isn't a message this version understands: a newer client, or
// a malformed packet, must never break the board.
export function decodeMessage(text: string): WhiteboardMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const message = data as { type?: unknown; elements?: unknown };
  if (message.type === "hello") return { type: "hello" };
  if (message.type !== "elements" || !Array.isArray(message.elements)) return null;
  const elements = message.elements.filter(
    (el): el is Versioned =>
      !!el && typeof el === "object" && typeof (el as Versioned).id === "string" && typeof (el as Versioned).version === "number",
  );
  return { type: "elements", elements };
}

// Tracks the newest version of each element both sides already have, so a send only carries
// real edits, and drawing the other side's changes doesn't echo them straight back.
export class VersionTracker {
  private known = new Map<string, number>();

  // The elements newer than what was last sent or received, marking them as sent.
  takeChanged<E extends Versioned>(elements: readonly E[]): E[] {
    const changed = elements.filter((el) => el.version > (this.known.get(el.id) ?? -1));
    for (const el of changed) this.known.set(el.id, el.version);
    return changed;
  }

  // Records elements that came from the other side, so they aren't sent back.
  markSeen(elements: readonly Versioned[]) {
    for (const el of elements) {
      if (el.version > (this.known.get(el.id) ?? -1)) this.known.set(el.id, el.version);
    }
  }
}

// Only 1:1 resolution sessions get a whiteboard; group calls and seminars don't.
export function isWhiteboardRoom(joinUrl: string): boolean {
  try {
    const room = new URL(joinUrl, "http://localhost").searchParams.get("room");
    return !!room && room.startsWith("resolution-");
  } catch {
    return false;
  }
}
