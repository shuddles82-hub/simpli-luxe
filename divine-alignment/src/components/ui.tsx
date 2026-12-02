import Link from "next/link";
import type { ReactNode } from "react";
import { DATE_STATUS_LABEL, formatFuzzy, type DatePrecision, type DateStatus } from "@/lib/dates";
import { formatPercent, type ProgressResult } from "@/lib/progress";

export function PageHeader({ eyebrow, title, lede, actions }: { eyebrow?: string; title: string; lede?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div className="page-head-row">
        <div>
          {eyebrow && <div className="eyebrow">{eyebrow}</div>}
          <h1>{title}</h1>
        </div>
        {actions && <div className="btn-row">{actions}</div>}
      </div>
      {lede && <p className="lede">{lede}</p>}
    </header>
  );
}

export function SectionHead({ title, href, linkLabel, id }: { title: string; href?: string; linkLabel?: string; id?: string }) {
  return (
    <div className="section-head">
      <h2 id={id}>{title}</h2>
      {href && <Link href={href}>{linkLabel ?? "View all"}</Link>}
    </div>
  );
}

export function Badge({ children, tone }: { children: ReactNode; tone?: "gold" | "solid" | "alert" | "ok" }) {
  return <span className={`badge${tone ? ` badge-${tone}` : ""}`}>{children}</span>;
}

const STATUS_TONE: Record<string, "gold" | "solid" | "alert" | "ok" | undefined> = {
  "On Track": "ok",
  Completed: "solid",
  "At Risk": "alert",
  Blocked: "alert",
  "In Progress": "gold",
};

export function GoalStatus({ status }: { status: string }) {
  return <Badge tone={STATUS_TONE[status]}>{status}</Badge>;
}

export function ApprovalBadge({ approval }: { approval: string }) {
  if (approval === "proposed") return <Badge tone="gold">Proposed target</Badge>;
  if (approval === "approved") return <Badge tone="ok">Approved target</Badge>;
  return null;
}

export function ProgressLine({ progress, compact }: { progress: ProgressResult; compact?: boolean }) {
  if (progress.isReflective) {
    return <p className="faint italic" style={{ margin: 0 }}>Held in reflection, never scored.</p>;
  }
  const unknown = progress.value === null;
  return (
    <div className={`progress${unknown ? " progress-unknown" : ""}`}>
      <div
        className="progress-track"
        role={unknown ? undefined : "progressbar"}
        aria-valuenow={unknown ? undefined : Math.round(progress.value! * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={unknown ? undefined : "Progress"}
      >
        {!unknown && <div className="progress-fill" style={{ width: `${progress.value! * 100}%` }} />}
      </div>
      {!compact || unknown ? (
        <div className="progress-label">
          <span>
            {progress.note}
            {progress.isManual && !unknown ? " (manual)" : ""}
          </span>
          {!unknown && <span className="progress-value">{formatPercent(progress.value)}</span>}
        </div>
      ) : (
        <div className="progress-label">
          <span>{progress.isManual ? "Manual estimate" : ""}</span>
          <span>{formatPercent(progress.value)}</span>
        </div>
      )}
    </div>
  );
}

/** Shows a date at the precision it is known, with its certainty label. Never upgrades a target to a confirmed date. */
export function DateText({
  value,
  precision,
  status,
  end,
  showStatus = true,
}: {
  value: string | null;
  precision: DatePrecision;
  status?: DateStatus;
  end?: string | null;
  showStatus?: boolean;
}) {
  const text = formatFuzzy(value, precision, end);
  const window = precision !== "day" && precision !== "unknown" && value;
  return (
    <span>
      {text}
      {window ? <span className="faint"> (planning window)</span> : null}
      {showStatus && status && value && (
        <>
          {" "}
          <Badge tone={status === "confirmed" ? undefined : "gold"}>{DATE_STATUS_LABEL[status]}</Badge>
        </>
      )}
    </span>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <span className="italic">{title}</span>
      {children}
    </div>
  );
}

export function money(n: number | null, unit?: string | null): string {
  if (n === null || n === undefined) return "Not recorded";
  if (unit && /usd/i.test(unit)) {
    const s = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
    const rest = unit.replace(/usd/i, "").trim();
    return rest ? `${s} ${rest}` : s;
  }
  const s = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);
  return unit ? `${s} ${unit}` : s;
}
