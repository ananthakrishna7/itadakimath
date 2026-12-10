import { describe, expect, it } from "vitest";
import { addDays, dayRange, daysBetween, daysInMonth, isValidTimeZone, localDate, localHour, monthRange, zonedMidnight } from "./time.js";

describe("time helpers", () => {
  it("uses the user's timezone for calendar dates", () => {
    const at = new Date("2026-12-10T16:30:00Z"); // 01:30 on the 11th in Tokyo
    expect(localDate("Asia/Tokyo", at)).toBe("2026-12-11");
    expect(localDate("UTC", at)).toBe("2026-12-10");
    expect(localHour("Asia/Tokyo", at)).toBe(1);
  });
  it("does date arithmetic across month ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(daysBetween("2026-12-10", "2026-12-16")).toBe(6);
    expect(daysInMonth("2028-02")).toBe(29);
  });
  it("computes zoned day and month boundaries, including legacy aliases and DST", () => {
    expect(zonedMidnight("2026-12-10", "Asia/Tokyo").toISOString()).toBe("2026-12-09T15:00:00.000Z");
    expect(zonedMidnight("2026-12-10", "Asia/Calcutta").toISOString()).toBe("2026-12-09T18:30:00.000Z");
    const [s, e] = monthRange("2026-12", "Asia/Tokyo");
    expect([s.toISOString(), e.toISOString()]).toEqual(["2026-11-30T15:00:00.000Z", "2026-12-31T15:00:00.000Z"]);
    // DST start in New York: the day is 23 hours long
    const [ds, de] = dayRange("2026-03-08", "America/New_York");
    expect((de.getTime() - ds.getTime()) / 3_600_000).toBe(23);
    expect(isValidTimeZone("Asia/Calcutta")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });
});
