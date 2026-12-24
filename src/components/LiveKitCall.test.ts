import { describe, expect, it } from "vitest";
import { isDeviceError } from "./LiveKitCall";

describe("isDeviceError", () => {
  it("treats a missing or blocked camera/mic as a device problem, not a failed call", () => {
    expect(isDeviceError(new DOMException("Requested device not found", "NotFoundError"))).toBe(true);
    expect(isDeviceError(new DOMException("Permission denied", "NotAllowedError"))).toBe(true);
  });

  it("leaves connection errors as real failures", () => {
    expect(isDeviceError(new Error("could not establish signal connection"))).toBe(false);
  });
});
