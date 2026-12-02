"use client";

import { useActionState } from "react";
import { saveProfileAction } from "@/app/actions";
import type { Profile } from "@/lib/repo/settings";
import { FormMessage, Submit, TextArea, TextInput } from "@/components/form";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action] = useActionState(saveProfileAction, undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form">
      <FormMessage state={state} />
      <div className="form-grid">
        <TextInput name="ownerName" label="Your name" defaultValue={profile.ownerName} />
        <TextInput name="appName" label="App name" defaultValue={profile.appName} />
        <TextInput name="editionYear" label="Active year" defaultValue={profile.editionYear} inputMode="numeric" error={e.editionYear} hint="Change this to plan a new year. Earlier years stay intact." />
        <TextInput name="editionTitle" label="Edition title" defaultValue={profile.editionTitle} placeholder="The Becoming Era" />
        <TextInput name="theme" label="Annual theme" defaultValue={profile.theme} />
        <TextInput name="milestoneLabel" label="Milestone label" defaultValue={profile.milestoneLabel} />
        <TextInput name="tagline" label="Tagline" defaultValue={profile.tagline} />
        <TextInput name="supportingPhrase" label="Supporting phrase" defaultValue={profile.supportingPhrase} />
        <TextInput name="principles" label="Guiding principles" defaultValue={profile.principles.join(", ")} hint="Separate with commas." className="span-2" />
        <TextArea name="affirmation" label="Annual affirmation" defaultValue={profile.affirmation} className="span-2" />
        <TextInput name="scriptureRef" label="Scripture reference" defaultValue={profile.scriptureRef} />
        <TextArea name="scriptureText" label="Scripture text" defaultValue={profile.scriptureText} rows={2} />
        <TextInput name="timezone" label="Time zone" defaultValue={profile.timezone} error={e.timezone} hint="Used for today, countdowns and due dates." />
        <TextInput name="weeklyTaskLimit" label="Comfortable tasks per week" defaultValue={profile.weeklyTaskLimit} inputMode="numeric" hint="Above this, the app suggests lightening the week. It never blocks you." />
        <TextInput name="owners" label="People who can own tasks" defaultValue={profile.owners.join(", ")} hint="Separate with commas. Adding a name here does not give that person any access." className="span-2" />
      </div>
      <div><Submit>Save</Submit></div>
    </form>
  );
}
