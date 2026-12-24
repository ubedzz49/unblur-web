import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

const setName = vi.fn(() => Promise.resolve());
const localParticipant = { name: "user-1", setName };
let state = "connected";

vi.mock("@livekit/components-react", () => ({
  LiveKitRoom: () => null,
  VideoConference: () => null,
  useRoomContext: () => ({ localParticipant }),
  useConnectionState: () => state,
}));

import { DisplayName } from "./LiveKitCall";

describe("DisplayName", () => {
  it("renames the local participant to the user's name once connected", () => {
    state = "connected";
    setName.mockClear();
    render(<DisplayName name="Asha Verma" />);
    expect(setName).toHaveBeenCalledWith("Asha Verma");
  });

  it("waits for the connection, and does nothing without a name", () => {
    setName.mockClear();
    state = "connecting";
    render(<DisplayName name="Asha Verma" />);
    state = "connected";
    render(<DisplayName name={undefined} />);
    expect(setName).not.toHaveBeenCalled();
  });
});
