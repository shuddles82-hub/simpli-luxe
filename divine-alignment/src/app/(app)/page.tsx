import Link from "next/link";
import { appContext, param, type SearchParams } from "@/lib/context";
import { dashboard } from "@/lib/dashboard";
import { getWidgets, type WidgetId } from "@/lib/repo/settings";
import { formatDay, formatFuzzy, greetingFor, monthName, ordinal, countdownLabel } from "@/lib/dates";
import { formatPercent } from "@/lib/progress";
import { ApprovalBadge, Badge, DateText, Empty, GoalStatus, ProgressLine, SectionHead, money } from "@/components/ui";
import { TaskRow } from "@/components/TaskRow";
import { Notice } from "@/components/Notice";
import type { MilestoneView } from "@/lib/repo/milestones";

export const metadata = { title: "Command Center" };

function MilestoneLine({ m }: { m: MilestoneView }) {
  const showYears = m.years !== null && m.years > 0 && (m.kind === "anniversary" || m.kind === "birthday");
  return (
    <li>
      <div className="row">
        <div className="row-main">
          <Link href={`/milestones#${m.id}`} className="row-title">
            {showYears ? `${m.title}, ${ordinal(m.years!)}` : m.title}
          </Link>
          <div className="row-meta">
            {m.recurs_annually && m.nextDate ? (
              <span>{formatDay(m.nextDate, "medium")}</span>
            ) : (
              <DateText value={m.date_value} precision={m.date_precision} status={m.date_status} end={m.date_end} />
            )}
          </div>
        </div>
        {m.countdown !== null && m.countdown >= 0 && (
          <div className="countdown" aria-label={countdownLabel(m.countdown)}>
            {m.countdown === 0 ? "Today" : m.countdown}
            <small>{m.countdown === 0 ? "" : m.countdown === 1 ? "day" : "days"}</small>
          </div>
        )}
      </div>
    </li>
  );
}

export default async function CommandCenter({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { conn, profile, today, hour, user } = await appContext();
  const d = dashboard(conn, profile, today);
  const widgets = getWidgets(conn);
  const back = "/";
  const name = profile.ownerName || user.display_name;
  const [, mm] = today.split("-").map(Number);

  const sections: Record<WidgetId, React.ReactNode> = {
    focus: (
      <section className="section" aria-labelledby="w-focus">
        <SectionHead id="w-focus" title={d.preLaunch ? "Pre-launch focus" : "Current focus"} href="/settings/focus" linkLabel="Edit focus" />
        <div className="grid grid-2">
          <div>
            <div className="eyebrow">This month, {monthName(mm)}</div>
            {d.monthPeriod ? (
              <>
                <h3 style={{ margin: "6px 0" }}>{d.monthPeriod.title}</h3>
                <p className="muted">{d.monthPeriod.focus}</p>
              </>
            ) : (
              <p className="muted">No monthly focus set yet. <Link href="/settings/focus">Set one</Link> when you are ready.</p>
            )}
          </div>
          <div>
            <div className="eyebrow">{d.preLaunch ? `Next: Q1 ${profile.editionYear}` : `Quarter ${d.quarter.quarter}`}</div>
            {(() => {
              const p = d.preLaunch ? null : d.quarterPeriod;
              return p ? (
                <>
                  <h3 style={{ margin: "6px 0" }}>{p.title}</h3>
                  <p className="muted">{p.focus}</p>
                </>
              ) : d.preLaunch ? (
                <p className="muted">The {profile.editionYear} roadmap begins in January. See it under <Link href="/settings/focus">focus periods</Link>.</p>
              ) : (
                <p className="muted">No quarterly focus set yet.</p>
              );
            })()}
          </div>
        </div>
      </section>
    ),
    today: (
      <section className="section" aria-labelledby="w-today">
        <SectionHead id="w-today" title="Today's three" href="/tasks?view=today" linkLabel="Choose" />
        {d.todayTasks.length ? (
          <ul className="list">{d.todayTasks.map((t) => <TaskRow key={t.id} task={t} today={today} back={back} showFocus={false} />)}</ul>
        ) : (
          <Empty title="Nothing chosen for today.">
            <p className="small">Pick up to three tasks that matter most. Everything else can wait.</p>
          </Empty>
        )}
      </section>
    ),
    week: (
      <section className="section" aria-labelledby="w-week">
        <SectionHead id="w-week" title="This week's priorities" href="/tasks?view=week" linkLabel="This week" />
        {d.weekTasks.length ? (
          <ul className="list">{d.weekTasks.map((t) => <TaskRow key={t.id} task={t} today={today} back={back} showFocus={false} />)}</ul>
        ) : (
          <Empty title="No weekly priorities yet.">
            <p className="small">Choose up to three for the week from your task list.</p>
          </Empty>
        )}
        {d.workload.map((n, i) => (
          <div key={i} className="note">{n.message}</div>
        ))}
      </section>
    ),
    deadlines: (
      <section className="section" aria-labelledby="w-deadlines">
        <SectionHead id="w-deadlines" title="Upcoming deadlines" href="/tasks?view=upcoming" />
        {d.overdue > 0 && (
          <p className="note note-alert">
            {d.overdue} task{d.overdue > 1 ? "s are" : " is"} past due. <Link href="/tasks?view=overdue">Review gently</Link>: reschedule, release or finish.
          </p>
        )}
        {d.deadlines.length ? (
          <ul className="list">{d.deadlines.slice(0, 6).map((t) => <TaskRow key={t.id} task={t} today={today} back={back} />)}</ul>
        ) : (
          <Empty title="Nothing due in the next month." />
        )}
      </section>
    ),
    milestones: (
      <section className="section" aria-labelledby="w-ms">
        <SectionHead id="w-ms" title="Life milestones" href="/milestones" />
        {d.milestones.length ? <ul className="list">{d.milestones.map((m) => <MilestoneLine key={m.id} m={m} />)}</ul> : <Empty title="No milestones yet." />}
        <p className="faint small">Countdowns appear only for confirmed exact dates. Target months show as planning windows.</p>
      </section>
    ),
    domains: (
      <section className="section" aria-labelledby="w-domains">
        <SectionHead id="w-domains" title={`${profile.editionYear} goals by life domain`} href="/goals" />
        <div className="grid grid-3">
          {d.domains.map((dm) => (
            <Link key={dm.id} href={`/life/${dm.slug}`} className="domain-card panel-quiet" style={{ textDecoration: "none", display: "block" }}>
              <h3>{dm.name}</h3>
              <div style={{ margin: "12px 0 8px" }}>
                {dm.summary.average === null ? (
                  <span className="faint">Not yet measurable</span>
                ) : (
                  <span className="big-number">{formatPercent(dm.summary.average)}</span>
                )}
              </div>
              <div className="faint small">
                {dm.summary.total} goals. {dm.summary.measurable} measured, {dm.summary.unmeasured} awaiting data
                {dm.summary.milestones ? `, ${dm.summary.milestones} milestone${dm.summary.milestones > 1 ? "s" : ""}` : ""}
                {dm.summary.reflective ? `, ${dm.summary.reflective} held in reflection` : ""}.
                {dm.summary.completed ? ` ${dm.summary.completed} completed.` : ""}
              </div>
              {dm.atRisk > 0 && <div style={{ marginTop: 8 }}><Badge tone="alert">{dm.atRisk} need attention</Badge></div>}
            </Link>
          ))}
        </div>
      </section>
    ),
    decisions: (
      <section className="section" aria-labelledby="w-decisions">
        <SectionHead id="w-decisions" title="Items requiring a decision" />
        {!d.proposed.length && !d.attention.length && !d.overlaps.length && !d.decisionTasks ? (
          <Empty title="Nothing waiting on you." />
        ) : (
          <ul className="list">
            {d.overlaps.map((o, i) => (
              <li key={`o${i}`}>
                <div className="row-title">Possible overlap, {formatFuzzy(o.start.slice(0, 7), "month")}</div>
                <div className="row-meta">
                  <span>{o.items.map((x) => x.title).join(", ")}</span>
                </div>
                <p className="faint small" style={{ margin: "4px 0 0" }}>Worth deciding together before anything is booked.</p>
              </li>
            ))}
            {d.proposed.length > 0 && (
              <li>
                <Link href="/goals?approval=proposed" className="row-title">
                  {d.proposed.length} proposed target{d.proposed.length > 1 ? "s" : ""} awaiting your review
                </Link>
                <div className="row-meta">
                  <span>{d.proposed.slice(0, 3).map((g) => g.title).join(", ")}{d.proposed.length > 3 ? ", and more" : ""}</span>
                </div>
              </li>
            )}
            {d.attention.map((g) => (
              <li key={g.id}>
                <Link href={`/goals/${g.id}`} className="row-title">{g.title}</Link> <GoalStatus status={g.status} />
              </li>
            ))}
            {d.decisionTasks > 0 && (
              <li>
                <Link href="/tasks?view=board" className="row-title">{d.decisionTasks} task{d.decisionTasks > 1 ? "s need" : " needs"} a decision</Link>
              </li>
            )}
          </ul>
        )}
      </section>
    ),
    wedding: (
      <section className="section" aria-labelledby="w-wedding">
        <SectionHead id="w-wedding" title="Engagement and wedding" href="/life/our-life" linkLabel="Our Life" />
        {d.wedding.milestones.length ? (
          <ul className="list">
            {d.wedding.milestones.map((m) => (
              <li key={m.id}>
                <div className="row-title">{m.title}</div>
                <div className="row-meta">
                  <DateText value={m.date_value} precision={m.date_precision} status={m.date_status} end={m.date_end} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No engagement or wedding milestones yet." />
        )}
        <p className="faint small">No date is shown as confirmed until you enter an exact, confirmed date. Budget, guests, vendors and decisions arrive with Wedding HQ in Phase 2.</p>
      </section>
    ),
    travel: (
      <section className="section" aria-labelledby="w-travel">
        <SectionHead id="w-travel" title="Upcoming travel" href="/milestones" />
        {d.travel.upcoming.length ? (
          <ul className="list">
            {d.travel.upcoming.map((m) => (
              <li key={m.id}>
                <div className="row-title">{m.title}</div>
                <div className="row-meta">
                  <DateText value={m.date_value} precision={m.date_precision} status={m.date_status} end={m.date_end} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No trips recorded yet." />
        )}
      </section>
    ),
    finance: (
      <section className="section" aria-labelledby="w-finance">
        <SectionHead id="w-finance" title="Financial goals" href="/life/my-life" />
        {d.finance.length ? (
          <ul className="list">
            {d.finance.map((g) => (
              <li key={g.id}>
                <div className="row">
                  <Link href={`/goals/${g.id}`} className="row-title">{g.title}</Link>
                  <ApprovalBadge approval={g.target_approval} />
                </div>
                {g.target_value !== null && (
                  <div className="row-meta"><span>Target {money(g.target_value, g.unit)}</span><span>Actual {money(g.actual_value, g.unit)}</span></div>
                )}
                <ProgressLine progress={g.progress} compact />
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No financial goals yet." />
        )}
        <p className="faint small">Accounts, debts, sinking funds and calculators arrive with the Financial Command Center in Phase 3.</p>
      </section>
    ),
    business: (
      <section className="section" aria-labelledby="w-business">
        <SectionHead id="w-business" title="Business revenue" href="/life/my-legacy" />
        {d.business.length ? (
          <ul className="list">
            {d.business.map((g) => (
              <li key={g.id}>
                <div className="row">
                  <Link href={`/goals/${g.id}`} className="row-title">{g.title}</Link>
                  <ApprovalBadge approval={g.target_approval} />
                </div>
                <div className="row-meta"><span>Recorded so far {money(g.actual_value, g.unit)}</span></div>
                <ProgressLine progress={g.progress} compact />
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No revenue goals yet." />
        )}
        <p className="faint small">Figures shown are only what you have recorded. Revenue records and invoices arrive in Phase 4.</p>
      </section>
    ),
    habits: (
      <section className="section" aria-labelledby="w-habits">
        <SectionHead id="w-habits" title="Habits" />
        <Empty title="The habit tracker arrives in Phase 6.">
          <p className="small">It will support pausing for travel, illness or wedding season, with no streak pressure.</p>
        </Empty>
      </section>
    ),
    reflection: (
      <section className="section" aria-labelledby="w-reflection">
        <SectionHead id="w-reflection" title="A moment of gratitude" />
        <p className="affirmation" style={{ fontSize: "1.3rem" }}>{d.prompt}</p>
        <p className="faint small">A private journal for gratitude and prayer arrives with the Faith module. For now, hold the thought.</p>
      </section>
    ),
    completed: (
      <section className="section" aria-labelledby="w-done">
        <SectionHead id="w-done" title="Recently completed" />
        {d.completed.length ? (
          <ul className="list">
            {d.completed.map((c) => (
              <li key={c.id}>
                <Link className="row-title" href={c.type === "goal" ? `/goals/${c.id}` : `/tasks/${c.id}`}>{c.title}</Link>
                <div className="row-meta"><span>{c.type === "goal" ? "Goal" : "Task"}</span></div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Nothing completed in the last two weeks yet." />
        )}
      </section>
    ),
  };

  return (
    <>
      <Notice value={param(sp, "notice")} />
      <header className="hero">
        <div className="hero-date">
          {formatDay(today, "long")}
          {d.preLaunch ? ` · Pre-launch for ${profile.editionYear}` : ""}
        </div>
        <h1>
          {greetingFor(hour)}
          {name ? `, ${name}` : ""}.
        </h1>
        {(profile.theme || profile.milestoneLabel) && (
          <div className="eyebrow">
            {[profile.theme, `${profile.editionYear}${profile.editionTitle ? ` ${profile.editionTitle}` : ""}`, profile.milestoneLabel].filter(Boolean).join("  ·  ")}
          </div>
        )}
        {profile.affirmation && <p className="affirmation">{profile.affirmation}</p>}
        {profile.scriptureText && (
          <p className="scripture">
            “{profile.scriptureText}” {profile.scriptureRef && <span className="faint">{profile.scriptureRef}</span>}
          </p>
        )}
        {profile.principles.length > 0 && (
          <div className="principles" aria-label="Guiding principles">
            {profile.principles.map((p) => <span key={p}>{p}</span>)}
          </div>
        )}
        <div className="btn-row" style={{ marginTop: 24 }}>
          <Link className="btn" href="/tasks/new?back=/">Add task</Link>
          <Link className="btn btn-ghost" href="/goals/new">Add goal</Link>
          <Link className="btn btn-ghost" href="/milestones/new">Add milestone</Link>
        </div>
      </header>

      {widgets.filter((w) => w.visible).map((w) => (
        <div key={w.id}>{sections[w.id]}</div>
      ))}
      <p className="faint small">
        <Link href="/settings#dashboard">Choose what appears here</Link>
      </p>
    </>
  );
}
