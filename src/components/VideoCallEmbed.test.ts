import { describe, expect, it } from "vitest";
import { parseLiveKitJoinUrl } from "./VideoCallEmbed";

describe("parseLiveKitJoinUrl", () => {
  it("turns a same-origin LiveKit link into a websocket URL on that origin", () => {
    expect(parseLiveKitJoinUrl("/livekit?provider=livekit&room=r1&token=abc", "http://localhost:8088")).toEqual({
      serverUrl: "ws://localhost:8088/livekit",
      token: "abc",
    });
  });

  it("uses wss for an https page or an absolute wss server", () => {
    expect(parseLiveKitJoinUrl("/livekit?provider=livekit&room=r1&token=abc", "https://app.example")?.serverUrl).toBe(
      "wss://app.example/livekit",
    );
    expect(parseLiveKitJoinUrl("wss://lk.example?provider=livekit&room=r1&token=abc", "https://app.example")?.serverUrl).toBe(
      "wss://lk.example",
    );
  });

  it("returns null for Daily links and LiveKit links without a token", () => {
    expect(parseLiveKitJoinUrl("https://unblur-app.daily.co/room?t=xyz", "https://app.example")).toBeNull();
    expect(parseLiveKitJoinUrl("/livekit?provider=livekit&room=r1", "https://app.example")).toBeNull();
  });
});
