"use client";

import { useActionState, useState } from "react";
import { restoreAction, seedAction, wipeAction } from "@/app/actions";
import { FormMessage, Submit, TextInput } from "@/components/form";
import type { SeedPreview } from "@/lib/repo/seed";
import type { RestorePreview } from "@/lib/repo/backup";

function CountList({ counts }: { counts: Record<string, number> }) {
  return (
    <ul className="small" style={{ margin: "8px 0", paddingLeft: 18 }}>
      {Object.entries(counts).map(([k, v]) => (
        <li key={k}>{v} {k.replace(/_/g, " ").replace(/([A-Z])/g, " $1").toLowerCase()}</li>
      ))}
    </ul>
  );
}

export function SeedLoader({ which, label, description }: { which: "personal" | "example"; label: string; description: string }) {
  const [state, action] = useActionState(seedAction, undefined);
  const preview = (state?.data as { preview?: SeedPreview } | undefined)?.preview;
  const applied = state?.ok && !preview;
  return (
    <div className="panel" style={{ marginBottom: 16 }}>
      <h3>{label}</h3>
      <p className="muted small">{description}</p>
      <FormMessage state={state} />
      {preview && (
        <div className="note">
          <strong>Preview, nothing has changed yet.</strong>
          <CountList counts={preview.newCounts} />
          {preview.duplicates.length > 0 && (
            <details>
              <summary className="small">{preview.duplicates.length} already present and will be skipped</summary>
              <ul className="small">{preview.duplicates.map((d) => <li key={d}>{d}</li>)}</ul>
            </details>
          )}
          {preview.errors.length > 0 && <ul className="small">{preview.errors.map((d) => <li key={d}>{d}</li>)}</ul>}
          <p className="small">Proposed targets arrive marked as proposed. No task arrives completed. Nothing you already entered is overwritten.</p>
        </div>
      )}
      <form action={action} className="btn-row">
        <input type="hidden" name="which" value={which} />
        {preview && !preview.errors.length && <input type="hidden" name="apply" value="1" />}
        {!applied && <Submit className={preview ? "btn" : "btn btn-ghost"}>{preview ? "Load these records" : "Preview"}</Submit>}
      </form>
    </div>
  );
}

export function RestoreTool() {
  const [state, action] = useActionState(restoreAction, undefined);
  const [payload, setPayload] = useState("");
  const [filename, setFilename] = useState("");
  const preview = (state?.data as { preview?: RestorePreview } | undefined)?.preview;
  return (
    <div className="panel">
      <h3>Restore from a backup</h3>
      <p className="muted small">Replaces all planning data with the backup&apos;s contents. Your current data is saved to a safety file first.</p>
      <FormMessage state={state} />
      <div className="field" style={{ margin: "12px 0" }}>
        <label htmlFor="restore-file">Backup file (.json)</label>
        <input
          id="restore-file"
          type="file"
          accept="application/json,.json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setFilename(f.name);
            setPayload(await f.text());
          }}
        />
      </div>
      {preview && (
        <div className="note">
          <strong>This backup from {preview.exportedAt.slice(0, 10)} contains:</strong>
          <CountList counts={preview.counts} />
          {preview.warnings.map((w) => <p key={w} className="small">{w}</p>)}
        </div>
      )}
      <form action={action} className="btn-row">
        <input type="hidden" name="payload" value={payload} />
        <input type="hidden" name="filename" value={filename} />
        {preview && <input type="hidden" name="apply" value="1" />}
        <Submit className={preview ? "btn btn-danger" : "btn btn-ghost"} pendingText="Working">{preview ? "Replace my data with this backup" : "Check this file"}</Submit>
      </form>
    </div>
  );
}

export function WipeTool() {
  const [state, action] = useActionState(wipeAction, undefined);
  return (
    <div className="panel">
      <h3>Delete all planning data</h3>
      <p className="muted small">Removes every goal, task, milestone, focus and setting. Your sign-in stays. This cannot be undone without a backup.</p>
      <form action={action} className="form">
        <FormMessage state={state} />
        <label className="checkbox">
          <input type="checkbox" name="keep_copy" defaultChecked /> Keep a safety copy in the data folder first
        </label>
        <TextInput name="confirm_text" label="Type DELETE to confirm" error={state?.errors?.confirm_text} />
        <div><Submit className="btn btn-danger">Delete everything</Submit></div>
      </form>
    </div>
  );
}
