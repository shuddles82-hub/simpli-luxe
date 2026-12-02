"use client";

import { useActionState } from "react";
import { loginAction, setupAction } from "@/app/actions";
import { FormMessage, Submit, TextInput } from "@/components/form";

export function LoginForm() {
  const [state, action] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="form">
      <FormMessage state={state} />
      <TextInput name="passphrase" label="Passphrase" type="password" required />
      <Submit pendingText="Opening">Open</Submit>
    </form>
  );
}

export function SetupForm() {
  const [state, action] = useActionState(setupAction, undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form">
      <FormMessage state={state} />
      <TextInput name="name" label="Your first name" required defaultValue={state?.values?.name} />
      <TextInput name="passphrase" label="Choose a passphrase" type="password" required hint="At least 12 characters. A short sentence you will remember works well." />
      <TextInput name="confirm" label="Confirm passphrase" type="password" required error={e.confirm} />
      <Submit pendingText="Setting up">Begin</Submit>
    </form>
  );
}
