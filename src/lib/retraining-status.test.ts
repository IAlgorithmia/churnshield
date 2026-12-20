import { describe, expect, it } from "vitest";
import { getRetrainingPollInterval } from "@/lib/retraining-status";

describe("getRetrainingPollInterval", () => {
  it.each(["queued", "running", undefined])("continues polling while status is %s", (status) => {
    expect(getRetrainingPollInterval(status)).toBe(1500);
  });

  it.each(["completed", "failed"])("stops polling when status is %s", (status) => {
    expect(getRetrainingPollInterval(status)).toBe(false);
  });
});
