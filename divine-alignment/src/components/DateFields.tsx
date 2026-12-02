"use client";

import { useState } from "react";
import { Select, TextInput } from "./form";
import { DATE_PRECISION_LABEL, type DatePrecision } from "@/lib/dates";

const PRECISIONS: DatePrecision[] = ["unknown", "day", "month", "late_month", "quarter", "year"];

/**
 * Date entry that respects how well a date is known. A month-level target is entered
 * as a month and can never be turned into a specific day by accident.
 */
export function FuzzyDateFields({
  precisionName,
  valueName,
  endName,
  precision,
  value,
  end,
  label,
  errors,
}: {
  precisionName: string;
  valueName: string;
  endName?: string;
  precision: DatePrecision;
  value: string | null;
  end?: string | null;
  label: string;
  errors?: Record<string, string>;
}) {
  const [p, setP] = useState<DatePrecision>(precision);
  const quarterValue = value && /Q/.test(value) ? value : "";
  return (
    <>
      <Select
        name={precisionName}
        label={`${label}: how well is it known?`}
        options={PRECISIONS.map((id) => ({ id, label: DATE_PRECISION_LABEL[id] }))}
        defaultValue={precision}
        onChange={(v) => setP(v as DatePrecision)}
      />
      {p === "day" && (
        <TextInput key="day" name={valueName} label={endName ? "Date (or start date)" : "Date"} type="date" defaultValue={value && value.length === 10 ? value : ""} error={errors?.[valueName]} />
      )}
      {(p === "month" || p === "late_month") && (
        <TextInput key="month" name={valueName} label="Month" type="month" defaultValue={value ? value.slice(0, 7) : ""} error={errors?.[valueName]} hint="Shown as a planning window, never as an exact date." />
      )}
      {p === "quarter" && (
        <TextInput key="quarter" name={valueName} label="Quarter" defaultValue={quarterValue} placeholder="2027-Q1" error={errors?.[valueName]} />
      )}
      {p === "year" && <TextInput key="year" name={valueName} label="Year" defaultValue={value ? value.slice(0, 4) : ""} placeholder="2027" inputMode="numeric" error={errors?.[valueName]} />}
      {p === "unknown" && <input type="hidden" name={valueName} value="" />}
      {endName && p === "day" && <TextInput name={endName} label="End date (optional)" type="date" defaultValue={end ?? ""} error={errors?.[endName]} />}
    </>
  );
}
