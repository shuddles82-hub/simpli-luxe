const KNOWN: Record<string, string> = {
  saved: "Saved.",
  deleted: "Deleted.",
  approved: "Target approved.",
};

/** Shows a short confirmation passed back in the URL after an action. React escapes the text. */
export function Notice({ value }: { value?: string }) {
  if (!value) return null;
  const text = KNOWN[value] ?? value.slice(0, 200);
  const isProblem = /cannot|refuse|circular|already has|release one|enter|invalid|error|before approving/i.test(text);
  return (
    <div className={`note${isProblem ? " note-alert" : ""}`} role="status">
      {text}
    </div>
  );
}
