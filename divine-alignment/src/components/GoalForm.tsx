"use client";

import { useActionState, useState } from "react";
import { saveGoalAction } from "@/app/actions";
import {
  CATEGORIES,
  COMMITMENT,
  DOMAINS,
  GOAL_LEVELS,
  GOAL_STATUSES,
  GOAL_TYPES,
  PRIORITIES,
  PROGRESS_METHODS,
  TARGET_APPROVAL,
  VISIBILITY,
  type DomainId,
} from "@/lib/constants";
import type { Goal } from "@/lib/repo/types";
import { FormMessage, Select, Submit, TextArea, TextInput } from "./form";
import { FuzzyDateFields } from "./DateFields";

const DEFAULT_METHOD: Record<string, string> = { numeric: "numeric", milestone: "milestone", checklist: "tasks", habit: "tasks", reflective: "none" };

export function GoalForm({
  goal,
  parents,
  owners,
  defaults,
}: {
  goal?: Goal;
  parents: { id: string; title: string; year: number }[];
  owners: string[];
  defaults: Partial<Goal>;
}) {
  const [state, action] = useActionState(saveGoalAction, undefined);
  const g = { ...defaults, ...goal, ...(state?.values as Partial<Goal> | undefined) } as Partial<Goal>;
  const [domain, setDomain] = useState<DomainId>((g.domain_id as DomainId) ?? "my_life");
  const [type, setType] = useState(g.goal_type ?? "checklist");
  const [method, setMethod] = useState(g.progress_method ?? DEFAULT_METHOD[g.goal_type ?? "checklist"]);
  const e = state?.errors ?? {};
  const ownerList = Array.from(new Set([...(owners.length ? owners : ["Me"]), ...(g.owner ? [g.owner] : [])]));

  return (
    <form action={action} className="form" noValidate>
      {goal && <input type="hidden" name="id" value={goal.id} />}
      <FormMessage state={state} />

      <fieldset className="fieldset">
        <legend>The goal</legend>
        <div className="form-grid">
          <TextInput name="title" label="Title" defaultValue={g.title} error={e.title} required className="span-2" />
          <TextArea name="description" label="Description" defaultValue={g.description} className="span-2" />
          <Select name="domain_id" label="Life domain" options={DOMAINS.map((d) => ({ id: d.id, label: d.name }))} defaultValue={domain} onChange={(v) => setDomain(v as DomainId)} />
          <TextInput name="category" label="Category" defaultValue={g.category} list="category-list" hint="Choose a suggestion or write your own." />
          <datalist id="category-list">
            {CATEGORIES[domain].map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <Select name="level" label="Level" options={GOAL_LEVELS} defaultValue={g.level ?? "annual"} />
          <TextInput name="year" label="Year" defaultValue={g.year} inputMode="numeric" error={e.year} />
          <TextInput name="period_key" label="Period (optional)" defaultValue={g.period_key} placeholder="2027-Q1, 2027-03 or a week's Monday date" />
          <Select name="parent_id" label="Parent goal" blank="None (top level)" options={parents.filter((p) => p.id !== goal?.id).map((p) => ({ id: p.id, label: `${p.title} (${p.year})` }))} defaultValue={g.parent_id} error={e.parent_id} />
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Timing</legend>
        <div className="form-grid">
          <FuzzyDateFields precisionName="target_precision" valueName="target_date" precision={g.target_precision ?? "unknown"} value={g.target_date ?? null} label="Target date" errors={e} />
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Measuring progress</legend>
        <div className="form-grid">
          <Select
            name="goal_type"
            label="Goal type"
            options={GOAL_TYPES}
            defaultValue={type}
            onChange={(v) => {
              setType(v as Goal["goal_type"]);
              setMethod(DEFAULT_METHOD[v] as Goal["progress_method"]);
            }}
          />
          <div className="field">
            <label htmlFor="f-progress_method">How progress is calculated</label>
            <select id="f-progress_method" name="progress_method" value={method} onChange={(ev) => setMethod(ev.target.value as Goal["progress_method"])}>
              {PROGRESS_METHODS.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </div>
          {(method === "numeric" || type === "numeric" || g.target_value != null) && (
            <>
              <TextInput name="baseline" label="Baseline" defaultValue={g.baseline} inputMode="decimal" error={e.baseline} hint="Leave blank if not known yet. Blank is never treated as zero." />
              <TextInput name="target_value" label="Target value" defaultValue={g.target_value} inputMode="decimal" error={e.target_value} />
              <TextInput name="actual_value" label="Actual value so far" defaultValue={g.actual_value} inputMode="decimal" error={e.actual_value} />
              <TextInput name="unit" label="Unit" defaultValue={g.unit} placeholder="USD, subscribers, books" />
              <Select name="target_approval" label="Target status" options={TARGET_APPROVAL} defaultValue={g.target_approval ?? "proposed"} hint="Proposed targets stay labeled until you approve them." />
            </>
          )}
          {method !== "numeric" && type !== "numeric" && g.target_value === null && <input type="hidden" name="target_approval" value="not_applicable" />}
          {method === "manual" && (
            <TextInput name="manual_progress" label="Manual estimate (0 to 100)" defaultValue={g.manual_progress} inputMode="decimal" error={e.manual_progress} hint="Shown with a Manual label wherever it appears." />
          )}
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Ownership and status</legend>
        <div className="form-grid">
          <Select name="status" label="Status" options={GOAL_STATUSES} defaultValue={g.status ?? "Planned"} />
          <Select name="priority" label="Priority" options={PRIORITIES} defaultValue={g.priority ?? "Medium"} />
          <Select name="owner" label="Owner" options={ownerList} defaultValue={g.owner} error={e.owner} hint="Assign to someone else only with their agreement." />
          <Select name="commitment" label="Commitment" options={COMMITMENT} defaultValue={g.commitment ?? "individual"} />
          <Select name="visibility" label="Visibility" options={VISIBILITY} defaultValue={g.visibility ?? "private"} hint="Everything is private unless you choose otherwise." />
          <TextArea name="notes" label="Notes" defaultValue={g.notes} className="span-2" />
        </div>
      </fieldset>

      <div className="btn-row">
        <Submit>{goal ? "Save changes" : "Create goal"}</Submit>
      </div>
    </form>
  );
}
