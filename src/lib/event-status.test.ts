import { describe, expect, it } from "vitest";
import { eventStatusLabel, humanStatus, paymentStatusLabel } from "./event-status";

describe("eventStatusLabel", () => {
  it("reads like a label, not an enum", () => {
    expect(eventStatusLabel("cancelled")).toBe("Cancelled");
    expect(eventStatusLabel("live")).toBe("Live now");
    expect(eventStatusLabel("completed")).toBe("Finished");
    expect(eventStatusLabel("some_new_state")).toBe("Some new state");
  });

  it("labels payments and anything else readably", () => {
    expect(paymentStatusLabel("completed")).toBe("Paid");
    expect(humanStatus("rejected")).toBe("Rejected");
  });
});
