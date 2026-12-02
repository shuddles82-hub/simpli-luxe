"use client";

import { useActionState } from "react";
import { changePassphraseAction } from "@/app/actions";
import { FormMessage, Submit, TextInput } from "@/components/form";

export function PassphraseForm() {
  const [state, action] = useActionState(changePassphraseAction, undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form" style={{ maxWidth: 420 }}>
      <FormMessage state={state} />
      <TextInput name="current" label="Current passphrase" type="password" required />
      <TextInput name="next" label="New passphrase" type="password" required hint="At least 12 characters." />
      <TextInput name="confirm" label="Confirm new passphrase" type="password" required error={e.confirm} />
      <div><Submit>Change passphrase</Submit></div>
    </form>
  );
}
