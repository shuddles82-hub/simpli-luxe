import { describe, expect, it } from "vitest";
import {
  addMonths,
  canCountdown,
  daysBetween,
  formatFuzzy,
  nextAnnualOccurrence,
  normalizeFuzzy,
  quarterOf,
  rangeOf,
  startOfWeek,
  todayISO,
  isValidISODate,
} from "@/lib/dates";

describe("todayISO in America/Detroit", () => {
  it("uses the Detroit calendar day, not UTC", () => {
    // 03:30 UTC on Dec 2 is still the evening of Dec 1 in Detroit (UTC-5 in winter).
    expect(todayISO("America/Detroit", new Date("2026-12-02T03:30:00Z"))).toBe("2026-12-01");
    expect(todayISO("America/Detroit", new Date("2026-12-02T05:30:00Z"))).toBe("2026-12-02");
  });
  it("handles daylight saving time (UTC-4 in summer)", () => {
    expect(todayISO("America/Detroit", new Date("2027-07-15T03:59:00Z"))).toBe("2027-07-14");
    expect(todayISO("America/Detroit", new Date("2027-07-15T04:00:00Z"))).toBe("2027-07-15");
  });
});

describe("countdowns", () => {
  it("counts whole calendar days across a DST change", () => {
    expect(daysBetween("2027-03-13", "2027-03-15")).toBe(2);
    expect(daysBetween("2026-12-02", "2027-09-14")).toBe(286);
    expect(daysBetween("2027-09-14", "2027-09-14")).toBe(0);
    expect(daysBetween("2027-09-15", "2027-09-14")).toBe(-1);
  });
  it("only runs for confirmed exact dates", () => {
    expect(canCountdown("day", "confirmed")).toBe(true);
    expect(canCountdown("day", "proposed")).toBe(false);
    expect(canCountdown("day", "contingent")).toBe(false);
    expect(canCountdown("month", "confirmed")).toBe(false);
    expect(canCountdown("month", "target")).toBe(false);
  });
});

describe("fuzzy dates", () => {
  it("formats target months without inventing a day", () => {
    expect(formatFuzzy("2027-08", "month")).toBe("August 2027");
    expect(formatFuzzy("2027-08", "late_month")).toBe("Late August 2027");
    expect(formatFuzzy("2027-Q1", "quarter")).toBe("Q1 2027");
    expect(formatFuzzy(null, "unknown")).toBe("Date to be decided");
    expect(formatFuzzy("2027-04-19", "day", "2027-04-22")).toBe("April 19 to 22, 2027");
  });
  it("normalizes a value to its precision", () => {
    expect(normalizeFuzzy("2027-08-15", "month")).toBe("2027-08");
    expect(normalizeFuzzy("2027-05", "quarter")).toBe("2027-Q2");
    expect(normalizeFuzzy("2027-02-30", "day")).toBeNull();
    expect(normalizeFuzzy("2027-13", "month")).toBeNull();
  });
  it("computes the window a fuzzy date covers", () => {
    expect(rangeOf("2027-08", "month")).toEqual({ start: "2027-08-01", end: "2027-08-31" });
    expect(rangeOf("2027-08", "late_month")).toEqual({ start: "2027-08-21", end: "2027-08-31" });
    expect(rangeOf("2028-Q1", "quarter")).toEqual({ start: "2028-01-01", end: "2028-03-31" });
  });
});

describe("calendar helpers", () => {
  it("validates real dates only", () => {
    expect(isValidISODate("2028-02-29")).toBe(true);
    expect(isValidISODate("2027-02-29")).toBe(false);
  });
  it("starts weeks on Monday", () => {
    expect(startOfWeek("2026-12-02")).toBe("2026-11-30"); // Wednesday
    expect(startOfWeek("2026-12-06")).toBe("2026-11-30"); // Sunday
    expect(startOfWeek("2026-12-07")).toBe("2026-12-07"); // Monday
  });
  it("clamps month math to the end of the month", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2027-12-15", 1)).toBe("2028-01-15");
  });
  it("finds quarters", () => {
    expect(quarterOf("2027-09-14").key).toBe("2027-Q3");
  });
  it("finds the next yearly occurrence and the year count", () => {
    expect(nextAnnualOccurrence("2024-05-10", "2026-12-02")).toEqual({ date: "2027-05-10", years: 3 });
    expect(nextAnnualOccurrence("2024-05-10", "2027-05-10")).toEqual({ date: "2027-05-10", years: 3 });
    expect(nextAnnualOccurrence("2024-02-29", "2026-12-02")).toEqual({ date: "2027-02-28", years: 3 });
    expect(nextAnnualOccurrence("2027-09-14", "2026-12-02")).toEqual({ date: "2027-09-14", years: 0 });
  });
});

describe("formatStamp", () => {
  it("shows a UTC timestamp as the Detroit calendar day", async () => {
    const { formatStamp } = await import("@/lib/dates");
    expect(formatStamp("2026-12-02T01:45:00.000Z", "America/Detroit")).toBe("Dec 1, 2026");
  });
});
