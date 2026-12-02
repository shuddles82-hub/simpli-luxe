"use client";

import { useActionState, useState } from "react";
import { saveTaskAction } from "@/app/actions";
import { CATEGORIES, DOMAINS, EFFORTS, PRIORITIES, RECURRENCE, TASK_STATUSES, VISIBILITY, type DomainId } from "@/lib/constants";
import type { Task } from "@/lib/repo/types";
import { FormMessage, Select, Submit, TextArea, TextInput } from "./form";

export function TaskForm({
  task,
  goals,
  owners,
  defaults,
  back,
}: {
  task?: Task;
  goals: { id: string; title: string; domain_id: string; category: string }[];
  owners: string[];
  defaults: Partial<Task>;
  back: string;
}) {
  const [state, action] = useActionState(saveTaskAction, undefined);
  const t = { ...defaults, ...task, ...(state?.values as Partial<Task> | undefined) } as Partial<Task>;
  const [domain, setDomain] = useState<DomainId>((t.domain_id as DomainId) ?? "my_life");
  const e = state?.errors ?? {};
  const ownerList = Array.from(new Set([...(owners.length ? owners : ["Me"]), ...(t.owner ? [t.owner] : [])]));

  return (
    <form action={action} className="form" noValidate>
      {task && <input type="hidden" name="id" value={task.id} />}
      <input type="hidden" name="back" value={back} />
      <FormMessage state={state} />
      <div className="form-grid">
        <TextInput name="title" label="Task" defaultValue={t.title} error={e.title} required className="span-2" />
        <Select
          name="goal_id"
          label="Linked goal"
          blank="No linked goal"
          options={goals.map((g) => ({ id: g.id, label: g.title }))}
          defaultValue={t.goal_id}
          error={e.goal_id}
          className="span-2"
          hint="Completing a linked task updates that goal's progress when it is measured by tasks."
        />
        <Select name="domain_id" label="Life domain" options={DOMAINS.map((d) => ({ id: d.id, label: d.name }))} defaultValue={domain} onChange={(v) => setDomain(v as DomainId)} />
        <TextInput name="category" label="Category" defaultValue={t.category} list="task-category-list" />
        <datalist id="task-category-list">
          {CATEGORIES[domain].map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <TextInput name="due_date" label="Due date" type="date" defaultValue={t.due_date} error={e.due_date} hint="Optional." />
        <Select name="priority" label="Priority" options={PRIORITIES} defaultValue={t.priority ?? "Medium"} />
        <Select name="owner" label="Owner" options={ownerList} defaultValue={t.owner} error={e.owner} hint="Assign to someone else only with their agreement." />
        <Select name="status" label="Status" options={TASK_STATUSES} defaultValue={t.status ?? "todo"} />
        <Select name="effort" label="Estimated effort" options={EFFORTS} defaultValue={t.effort ?? ""} />
        <Select name="recurrence" label="Repeats" options={RECURRENCE} defaultValue={t.recurrence ?? "none"} hint="When a repeating task is done, the next one is created." />
        <Select name="visibility" label="Visibility" options={VISIBILITY} defaultValue={t.visibility ?? "private"} />
        <TextArea name="notes" label="Notes" defaultValue={t.notes} className="span-2" />
      </div>
      <div className="btn-row">
        <Submit>{task ? "Save changes" : "Add task"}</Submit>
      </div>
    </form>
  );
}
