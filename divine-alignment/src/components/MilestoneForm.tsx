"use client";

import { useActionState } from "react";
import { saveMilestoneAction } from "@/app/actions";
import { DOMAINS, MILESTONE_KINDS, VISIBILITY } from "@/lib/constants";
import { DATE_STATUS_LABEL, type DateStatus } from "@/lib/dates";
import type { Milestone } from "@/lib/repo/types";
import { FormMessage, Select, Submit, TextArea, TextInput } from "./form";
import { FuzzyDateFields } from "./DateFields";

export function MilestoneForm({ milestone, goals }: { milestone?: Milestone; goals: { id: string; title: string }[] }) {
  const [state, action] = useActionState(saveMilestoneAction, undefined);
  const m = { ...milestone, ...(state?.values as Partial<Milestone> | undefined) } as Partial<Milestone>;
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form" noValidate>
      {milestone && <input type="hidden" name="id" value={milestone.id} />}
      <FormMessage state={state} />
      <div className="form-grid">
        <TextInput name="title" label="Milestone" defaultValue={m.title} error={e.title} required className="span-2" />
        <Select name="domain_id" label="Life domain" options={DOMAINS.map((d) => ({ id: d.id, label: d.name }))} defaultValue={m.domain_id ?? "my_life"} />
        <Select name="kind" label="Kind" options={MILESTONE_KINDS} defaultValue={m.kind ?? "personal"} />
        <FuzzyDateFields precisionName="date_precision" valueName="date_value" endName="date_end" precision={m.date_precision ?? "unknown"} value={m.date_value ?? null} end={m.date_end} label="Date" errors={e} />
        <Select
          name="date_status"
          label="How certain is this date?"
          options={(Object.keys(DATE_STATUS_LABEL) as DateStatus[]).map((id) => ({ id, label: DATE_STATUS_LABEL[id] }))}
          defaultValue={m.date_status ?? "to_be_decided"}
          hint="Countdowns appear only for confirmed, exact dates."
        />
        <div className="field">
          <span className="label">Repeats</span>
          <label className="checkbox">
            <input type="checkbox" name="recurs_annually" defaultChecked={m.recurs_annually === 1 || (m.recurs_annually as unknown) === "on"} />
            Every year on this date (birthdays, anniversaries)
          </label>
        </div>
        <Select name="linked_goal_id" label="Linked goal" blank="None" options={goals.map((g) => ({ id: g.id, label: g.title }))} defaultValue={m.linked_goal_id} />
        <Select name="visibility" label="Visibility" options={VISIBILITY} defaultValue={m.visibility ?? "private"} />
        <TextArea name="description" label="Description" defaultValue={m.description} className="span-2" />
        <TextArea name="notes" label="Notes" defaultValue={m.notes} className="span-2" />
      </div>
      <div className="btn-row">
        <Submit>{milestone ? "Save changes" : "Add milestone"}</Submit>
      </div>
    </form>
  );
}
