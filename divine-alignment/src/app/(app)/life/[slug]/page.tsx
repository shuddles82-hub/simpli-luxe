import Link from "next/link";
import { notFound } from "next/navigation";
import { appContext } from "@/lib/context";
import { goalsWithProgress } from "@/lib/repo/goals";
import { listMilestones, viewMilestone } from "@/lib/repo/milestones";
import { listTasks } from "@/lib/repo/tasks";
import { CATEGORIES, domainBySlug } from "@/lib/constants";
import { summarize, formatPercent } from "@/lib/progress";
import { MODULE_GROUPS } from "@/lib/modules";
import { ApprovalBadge, Badge, DateText, Empty, GoalStatus, PageHeader, ProgressLine, SectionHead } from "@/components/ui";
import { TaskRow } from "@/components/TaskRow";

export default async function DomainPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const domain = domainBySlug(slug);
  if (!domain) notFound();
  const { conn, profile, today } = await appContext();
  const goals = goalsWithProgress(conn).filter((g) => g.domain_id === domain.id && !g.archived_at && g.year === profile.editionYear);
  const top = goals.filter((g) => !g.parent_id);
  const s = summarize(top.filter((g) => g.level !== "vision"));
  const known = new Set(CATEGORIES[domain.id]);
  const categories = [...CATEGORIES[domain.id], ...Array.from(new Set(top.map((g) => g.category))).filter((c) => !known.has(c))];
  const milestones = listMilestones(conn, { domain: domain.id }).map((m) => viewMilestone(m, today));
  const tasks = listTasks(conn, { view: "upcoming", domain: domain.id }, today).slice(0, 6);
  const overdue = listTasks(conn, { view: "overdue", domain: domain.id }, today);
  const modules = MODULE_GROUPS.find((g) => g.title === domain.name)?.modules ?? [];
  const back = `/life/${domain.slug}`;

  return (
    <>
      <PageHeader
        eyebrow={`${profile.editionYear} · Life domain`}
        title={domain.name}
        lede={domain.line}
        actions={<Link className="btn" href={`/goals/new?domain=${domain.id}`}>New goal</Link>}
      />
      <div className="grid grid-3" style={{ marginBottom: 48 }}>
        <div className="panel-quiet">
          <div className="eyebrow">Measured progress</div>
          <div className="big-number" style={{ marginTop: 8 }}>{s.average === null ? "" : formatPercent(s.average)}</div>
          {s.average === null && <p className="faint">Not yet measurable. Progress appears once baselines and actuals are recorded or tasks are completed.</p>}
        </div>
        <div className="panel-quiet">
          <div className="eyebrow">Goals</div>
          <p className="muted" style={{ marginTop: 8 }}>
            {s.total} this year. {s.measurable} measured, {s.unmeasured} awaiting data, {s.milestones} milestones, {s.reflective} held in reflection, {s.completed} completed.
          </p>
        </div>
        <div className="panel-quiet">
          <div className="eyebrow">Proposed targets</div>
          <p className="muted" style={{ marginTop: 8 }}>
            {goals.filter((g) => g.target_approval === "proposed").length} awaiting review.{" "}
            <Link href={`/goals?domain=${domain.id}&approval=proposed`}>Review</Link>
          </p>
        </div>
      </div>

      {categories.map((c) => {
        const list = top.filter((g) => g.category === c);
        if (!list.length) return null;
        return (
          <section key={c} className="section">
            <SectionHead title={c} />
            <ul className="list">
              {list.map((g) => (
                <li key={g.id}>
                  <div className="row">
                    <Link className="row-title" href={`/goals/${g.id}`}>{g.title}</Link>
                    <div className="btn-row"><ApprovalBadge approval={g.target_approval} /><GoalStatus status={g.status} /></div>
                  </div>
                  <div style={{ maxWidth: 520, marginTop: 6 }}><ProgressLine progress={g.progress} /></div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {top.filter((g) => !g.category).length > 0 && (
        <section className="section">
          <SectionHead title="Uncategorized" />
          <ul className="list">{top.filter((g) => !g.category).map((g) => <li key={g.id}><Link href={`/goals/${g.id}`}>{g.title}</Link></li>)}</ul>
        </section>
      )}
      {top.length === 0 && <Empty title={`No ${domain.name} goals for ${profile.editionYear} yet.`} />}

      <div className="grid grid-2">
        <section className="section">
          <SectionHead title="Milestones" href={`/milestones?domain=${domain.id}`} />
          {milestones.length ? (
            <ul className="list">
              {milestones.slice(0, 8).map((m) => (
                <li key={m.id}>
                  <span className="row-title">{m.title}</span>
                  <div className="row-meta">
                    <DateText value={m.recurs_annually ? m.nextDate : m.date_value} precision={m.date_precision} status={m.date_status} end={m.recurs_annually ? null : m.date_end} />
                    {m.completed_at && <Badge tone="solid">Reached</Badge>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No milestones." />
          )}
        </section>
        <section className="section">
          <SectionHead title="Coming up" href={`/tasks?view=upcoming&domain=${domain.id}`} />
          {overdue.length > 0 && <p className="note note-alert">{overdue.length} past due in {domain.name}.</p>}
          {tasks.length ? <ul className="list">{tasks.map((t) => <TaskRow key={t.id} task={t} today={today} back={back} showFocus={false} />)}</ul> : <Empty title="Nothing due soon." />}
        </section>
      </div>

      {modules.length > 0 && (
        <section className="section">
          <SectionHead title={`${domain.name} modules`} href="/modules" linkLabel="Full roadmap" />
          <ul className="list">
            {modules.map((m) => (
              <li key={m.name} className="row">
                <span>{m.name}</span>
                {m.status === "available" ? <Badge tone="ok">Ready</Badge> : <Badge>{`Phase ${m.phase}`}</Badge>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
