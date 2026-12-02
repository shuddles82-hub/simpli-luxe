"use client";

import { useActionState } from "react";
import { savePeriodAction } from "@/app/actions";
import { FormMessage, Submit, TextArea, TextInput } from "@/components/form";

export function PeriodForm({ periodKey, title, focus, lockKey }: { periodKey?: string; title?: string; focus?: string; lockKey?: boolean }) {
  const [state, action] = useActionState(savePeriodAction, undefined);
  return (
    <form action={action} className="form">
      <FormMessage state={state} />
      <div className="form-grid">
        {lockKey ? <input type="hidden" name="period_key" value={periodKey} /> : <TextInput name="period_key" label="Period" defaultValue={periodKey} placeholder="2027-02 or 2027-Q2" />}
        <TextInput name="title" label="Title" defaultValue={title} />
        <TextArea name="focus" label="Focus" defaultValue={focus} className="span-2" rows={2} />
      </div>
      <div><Submit className="btn btn-ghost">Save focus</Submit></div>
    </form>
  );
}
