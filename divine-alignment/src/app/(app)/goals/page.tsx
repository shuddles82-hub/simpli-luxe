import Link from "next/link";
import { appContext, param, type SearchParams } from "@/lib/context";
import { goalsWithProgress } from "@/lib/repo/goals";
import { DOMAINS, GOAL_LEVELS, GOAL_STATUSES, domainById, labelOf } from "@/lib/constants";
import type { GoalWithProgress } from "@/lib/repo/types";
import { ApprovalBadge, Badge, DateText, Empty, GoalStatus, PageHeader, ProgressLine } from "@/components/ui";
import { Notice } from "@/components/Notice";

export const metadata = { title: "Goals" };

const SORTS = [
  { id: "priority", label: "Priority" },
  { id: "target", label: "Target date" },
  { id: "progress", label: "Progress" },
  { id: "title", label: "Title" },
  { id: "updated", label: "Recently updated" },
];

function sortGoals(list: GoalWithProgress[], sort: string) {
  const pr = { High: 0, Medium: 1, Low: 2 } as const;
  const copy = [...list];
  copy.sort((a, b) => {
    switch (sort) {
      case "target":
        return (a.target_date ?? "9999").localeCompare(b.target_date ?? "9999");
      case "progress":
        return (b.progress.value ?? -1) - (a.progress.value ?? -1);
      case "title":
        return a.title.localeCompare(b.title);
      case "updated":
        return b.updated_at.localeCompare(a.updated_at);
      default:
        return pr[a.priority] - pr[b.priority] || a.title.localeCompare(b.title);
    }
  });
  return copy;
}

function GoalItem({ g, kids, byParent, sort }: { g: GoalWithProgress; kids: GoalWithProgress[]; byParent: Map<string, GoalWithProgress[]>; sort: string }) {
  return (
    <li style={{ padding: "14px 0", borderBottom: "1px solid var(--line)" }}>
      <div className="row">
        <div className="row-main">
          <Link href={`/goals/${g.id}`} className="row-title">{g.title}</Link>
          <div className="row-meta">
            <span>{domainById(g.domain_id)?.name}</span>
            {g.category && <span>{g.category}</span>}
            <span>{labelOf(GOAL_LEVELS, g.level)}</span>
            {g.target_date && <DateText value={g.target_date} precision={g.target_precision} showStatus={false} />}
            {g.owner && <span>{g.owner}</span>}
            {g.commitment !== "individual" && <span>{g.commitment === "shared_agreed" ? "Shared, agreed" : "Shared, to confirm"}</span>}
          </div>
        </div>
        <div className="btn-row">
          <ApprovalBadge approval={g.target_approval} />
          {g.priority === "High" && <Badge>High</Badge>}
          <GoalStatus status={g.status} />
        </div>
      </div>
      <div style={{ marginTop: 8, maxWidth: 520 }}>
        <ProgressLine progress={g.progress} />
      </div>
      {kids.length > 0 && (
        <ul className="tree" style={{ marginTop: 8 }}>
          {sortGoals(kids, sort).map((k) => (
            <GoalItem key={k.id} g={k} kids={byParent.get(k.id) ?? []} byParent={byParent} sort={sort} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default async function GoalsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { conn, profile } = await appContext();
  const f = {
    q: param(sp, "q").toLowerCase(),
    domain: param(sp, "domain"),
    level: param(sp, "level"),
    status: param(sp, "status"),
    approval: param(sp, "approval"),
    year: param(sp, "year") || String(profile.editionYear),
    sort: param(sp, "sort") || "priority",
  };
  const all = goalsWithProgress(conn).filter((g) => !g.archived_at);
  const years = Array.from(new Set([profile.editionYear, ...all.map((g) => g.year)])).sort();
  const filtered = all.filter(
    (g) =>
      (f.year === "all" || String(g.year) === f.year) &&
      (!f.domain || g.domain_id === f.domain) &&
      (!f.level || g.level === f.level) &&
      (!f.status || g.status === f.status) &&
      (!f.approval || g.target_approval === f.approval) &&
      (!f.q || `${g.title} ${g.description} ${g.category} ${g.notes}`.toLowerCase().includes(f.q)),
  );
  // Show as a tree when nothing narrows it down; otherwise a flat list so filtered sub-goals still appear.
  const flat = !!(f.q || f.level || f.status || f.approval);
  const ids = new Set(filtered.map((g) => g.id));
  const byParent = new Map<string, GoalWithProgress[]>();
  for (const g of filtered) if (g.parent_id && ids.has(g.parent_id)) byParent.set(g.parent_id, [...(byParent.get(g.parent_id) ?? []), g]);
  const roots = flat ? filtered : filtered.filter((g) => !g.parent_id || !ids.has(g.parent_id));

  return (
    <>
      <Notice value={param(sp, "notice")} />
      <PageHeader
        eyebrow="Goal Manager"
        title="Goals"
        lede="Annual, quarterly, monthly and weekly goals across My Life, Our Life and My Legacy. Progress comes from real recorded data, never estimates."
        actions={<Link className="btn" href="/goals/new">New goal</Link>}
      />
      <form className="filters" method="get" role="search">
        <div className="field field-search">
          <label htmlFor="q">Search</label>
          <input id="q" name="q" type="search" defaultValue={param(sp, "q")} />
        </div>
        <div className="field">
          <label htmlFor="domain">Domain</label>
          <select id="domain" name="domain" defaultValue={f.domain}>
            <option value="">All</option>
            {DOMAINS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="level">Level</label>
          <select id="level" name="level" defaultValue={f.level}>
            <option value="">All</option>
            {GOAL_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={f.status}>
            <option value="">All active</option>
            {GOAL_STATUSES.filter((s) => s !== "Archived").map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="approval">Targets</label>
          <select id="approval" name="approval" defaultValue={f.approval}>
            <option value="">All</option>
            <option value="proposed">Proposed only</option>
            <option value="approved">Approved only</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="year">Year</label>
          <select id="year" name="year" defaultValue={f.year}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
            <option value="all">All years</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="sort">Sort</label>
          <select id="sort" name="sort" defaultValue={f.sort}>
            {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
        <button className="btn btn-ghost" type="submit">Apply</button>
      </form>

      {filtered.length === 0 ? (
        <Empty title={all.length ? "No goals match these filters." : "No goals yet."}>
          {!all.length && (
            <p className="small">
              Create your first goal, or load your seed data from <Link href="/settings/data">Settings, Data</Link>.
            </p>
          )}
        </Empty>
      ) : (
        <>
          <p className="faint small">{filtered.length} goal{filtered.length === 1 ? "" : "s"}{flat ? "" : ", shown with sub-goals nested"}.</p>
          <ul className="tree">
            {sortGoals(roots, f.sort).map((g) => (
              <GoalItem key={g.id} g={g} kids={flat ? [] : byParent.get(g.id) ?? []} byParent={byParent} sort={f.sort} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}
