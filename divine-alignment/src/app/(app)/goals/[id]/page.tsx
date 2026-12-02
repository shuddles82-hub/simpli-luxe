import Link from "next/link";
import { notFound } from "next/navigation";
import { appContext, param, type SearchParams } from "@/lib/context";
import { goalDependencies, goalsWithProgress } from "@/lib/repo/goals";
import { tasksForGoal } from "@/lib/repo/tasks";
import { listMilestones } from "@/lib/repo/milestones";
import { COMMITMENT, GOAL_LEVELS, GOAL_STATUSES, GOAL_TYPES, PROGRESS_METHODS, domainById, labelOf } from "@/lib/constants";
import { formatDay, formatStamp } from "@/lib/dates";
import { approveTargetAction, deleteGoalAction, goalDependencyAction, goalStatusAction, recordActualAction } from "@/app/actions";
import { ApprovalBadge, Badge, DateText, Empty, GoalStatus, PageHeader, ProgressLine, SectionHead, money } from "@/components/ui";
import { TaskRow } from "@/components/TaskRow";
import { Notice } from "@/components/Notice";
import { ConfirmSubmit, Submit } from "@/components/form";

export default async function GoalDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const { id } = await params;
  const sp = await searchParams;
  const { conn, today, profile } = await appContext();
  const all = goalsWithProgress(conn);
  const g = all.find((x) => x.id === id);
  if (!g) notFound();
  const parent = g.parent_id ? all.find((x) => x.id === g.parent_id) : undefined;
  const children = all.filter((x) => x.parent_id === g.id && !x.archived_at);
  const tasks = tasksForGoal(conn, g.id);
  const deps = goalDependencies(conn, g.id);
  const milestones = listMilestones(conn).filter((m) => m.linked_goal_id === g.id);
  const back = `/goals/${g.id}`;
  const depOptions = all.filter((x) => x.id !== g.id && !x.archived_at && !deps.dependsOn.some((d) => d.id === x.id));
  const showNumbers = g.progress_method === "numeric" || g.target_value !== null || g.baseline !== null;

  return (
    <>
      <Notice value={param(sp, "notice")} />
      <p className="small"><Link href="/goals">All goals</Link>{parent && <> · Part of <Link href={`/goals/${parent.id}`}>{parent.title}</Link></>}</p>
      <PageHeader
        eyebrow={`${domainById(g.domain_id)?.name}${g.category ? ` · ${g.category}` : ""}`}
        title={g.title}
        lede={g.description || undefined}
        actions={<Link className="btn btn-ghost" href={`/goals/${g.id}/edit`}>Edit</Link>}
      />
      <div className="btn-row" style={{ marginTop: -16, marginBottom: 32 }}>
        <GoalStatus status={g.status} />
        <ApprovalBadge approval={g.target_approval} />
        {g.priority === "High" && <Badge>High priority</Badge>}
        <Badge>{g.visibility === "private" ? "Private" : "Shared"}</Badge>
        {g.progress.isManual && <Badge tone="gold">Manual progress</Badge>}
      </div>

      <div className="grid grid-2">
        <section className="section">
          <SectionHead title="Progress" />
          <ProgressLine progress={g.progress} />
          <p className="faint small" style={{ marginTop: 8 }}>Method: {labelOf(PROGRESS_METHODS, g.progress_method)}.</p>
          {showNumbers && (
            <dl className="kv" style={{ marginTop: 16 }}>
              <dt>Baseline</dt>
              <dd>{g.baseline === null ? <span className="faint">Not recorded</span> : money(g.baseline, g.unit)}</dd>
              <dt>Target</dt>
              <dd>
                {g.target_value === null ? <span className="faint">Not set</span> : money(g.target_value, g.unit)}{" "}
                <ApprovalBadge approval={g.target_approval} />
              </dd>
              <dt>Actual</dt>
              <dd>{g.actual_value === null ? <span className="faint">Not recorded</span> : money(g.actual_value, g.unit)}</dd>
            </dl>
          )}
          {g.target_approval === "proposed" && g.target_value !== null && (
            <form action={approveTargetAction} style={{ marginTop: 16 }}>
              <input type="hidden" name="id" value={g.id} />
              <p className="small muted">This is a proposed target. Approve it when you are confident in this number. Changing it later returns it to proposed.</p>
              <Submit className="btn btn-gold">Approve {money(g.target_value, g.unit)}</Submit>
            </form>
          )}
          {showNumbers && (
            <form action={recordActualAction} className="filters" style={{ marginTop: 16 }}>
              <input type="hidden" name="id" value={g.id} />
              <div className="field">
                <label htmlFor="actual">Record actual value</label>
                <input id="actual" name="actual" type="text" inputMode="decimal" defaultValue={g.actual_value ?? ""} placeholder="Leave blank to clear" />
              </div>
              <Submit className="btn btn-ghost">Record</Submit>
            </form>
          )}
        </section>

        <section className="section">
          <SectionHead title="Details" />
          <dl className="kv">
            <dt>Level</dt>
            <dd>{labelOf(GOAL_LEVELS, g.level)}{g.period_key ? `, ${g.period_key}` : ""} ({g.year})</dd>
            <dt>Type</dt>
            <dd>{labelOf(GOAL_TYPES, g.goal_type)}</dd>
            <dt>Target date</dt>
            <dd><DateText value={g.target_date} precision={g.target_precision} showStatus={false} /></dd>
            <dt>Owner</dt>
            <dd>{g.owner}</dd>
            <dt>Commitment</dt>
            <dd>{labelOf(COMMITMENT, g.commitment)}</dd>
            <dt>Goal ID</dt>
            <dd className="faint">{g.id}</dd>
            <dt>Created</dt>
            <dd>{formatStamp(g.created_at, profile.timezone)}</dd>
            <dt>Updated</dt>
            <dd>{formatStamp(g.updated_at, profile.timezone)}</dd>
            {g.completed_at && (
              <>
                <dt>Completed</dt>
                <dd>{formatStamp(g.completed_at, profile.timezone)}</dd>
              </>
            )}
          </dl>
        </section>
      </div>

      <section className="section">
        <SectionHead title="Supporting tasks" href={`/tasks/new?goal=${g.id}&back=${encodeURIComponent(back)}`} linkLabel="Add task" />
        {tasks.length ? (
          <ul className="list">{tasks.map((t) => <TaskRow key={t.id} task={t} today={today} back={back} />)}</ul>
        ) : (
          <Empty title="No tasks linked yet." />
        )}
      </section>

      <section className="section">
        <SectionHead title="Sub-goals" href={`/goals/new?parent=${g.id}`} linkLabel="Add sub-goal" />
        {children.length ? (
          <ul className="list">
            {children.map((c) => (
              <li key={c.id}>
                <div className="row">
                  <Link href={`/goals/${c.id}`} className="row-title">{c.title}</Link>
                  <div className="btn-row"><ApprovalBadge approval={c.target_approval} /><GoalStatus status={c.status} /></div>
                </div>
                <div style={{ maxWidth: 480, marginTop: 6 }}><ProgressLine progress={c.progress} compact /></div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No sub-goals." />
        )}
      </section>

      <section className="section">
        <SectionHead title="Dependencies" />
        <div className="grid grid-2">
          <div>
            <div className="eyebrow">This goal depends on</div>
            {deps.dependsOn.length ? (
              <ul className="list">
                {deps.dependsOn.map((d) => (
                  <li key={d.id} className="row">
                    <span><Link href={`/goals/${d.id}`}>{d.title}</Link> <GoalStatus status={d.status} /></span>
                    <form action={goalDependencyAction}>
                      <input type="hidden" name="id" value={g.id} />
                      <input type="hidden" name="other" value={d.id} />
                      <input type="hidden" name="op" value="remove" />
                      <button className="btn-link" type="submit">Remove</button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="faint small">Nothing.</p>
            )}
            {depOptions.length > 0 && (
              <form action={goalDependencyAction} className="filters" style={{ marginTop: 12 }}>
                <input type="hidden" name="id" value={g.id} />
                <div className="field">
                  <label htmlFor="dep">Add a dependency</label>
                  <select id="dep" name="other" required>
                    {depOptions.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
                  </select>
                </div>
                <Submit className="btn btn-ghost">Add</Submit>
              </form>
            )}
          </div>
          <div>
            <div className="eyebrow">Goals waiting on this one</div>
            {deps.blocking.length ? (
              <ul className="list">{deps.blocking.map((d) => <li key={d.id}><Link href={`/goals/${d.id}`}>{d.title}</Link></li>)}</ul>
            ) : (
              <p className="faint small">None.</p>
            )}
          </div>
        </div>
      </section>

      {milestones.length > 0 && (
        <section className="section">
          <SectionHead title="Linked milestones" href="/milestones" />
          <ul className="list">
            {milestones.map((m) => (
              <li key={m.id}>
                <span className="row-title">{m.title}</span>
                <div className="row-meta"><DateText value={m.date_value} precision={m.date_precision} status={m.date_status} end={m.date_end} /></div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {g.notes && (
        <section className="section">
          <SectionHead title="Notes" />
          <p style={{ whiteSpace: "pre-wrap" }}>{g.notes}</p>
        </section>
      )}

      <section className="section">
        <SectionHead title="Status" />
        <div className="btn-row">
          <form action={goalStatusAction} className="filters" style={{ margin: 0 }}>
            <input type="hidden" name="id" value={g.id} />
            <input type="hidden" name="back" value={back} />
            <div className="field">
              <label htmlFor="st">Change status</label>
              <select id="st" name="status" defaultValue={g.status}>
                {GOAL_STATUSES.filter((s) => s !== "Archived").map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <Submit className="btn btn-ghost">Update</Submit>
          </form>
        </div>
        <div className="btn-row" style={{ marginTop: 16 }}>
          {g.status !== "Completed" && (
            <form action={goalStatusAction}>
              <input type="hidden" name="id" value={g.id} />
              <input type="hidden" name="status" value="Completed" />
              <input type="hidden" name="back" value={back} />
              <Submit className="btn">Mark completed</Submit>
            </form>
          )}
          {g.status === "Archived" ? (
            <form action={goalStatusAction}>
              <input type="hidden" name="id" value={g.id} />
              <input type="hidden" name="restore" value="1" />
              <input type="hidden" name="back" value={back} />
              <Submit className="btn btn-ghost">Restore from archive</Submit>
            </form>
          ) : (
            <form action={goalStatusAction}>
              <input type="hidden" name="id" value={g.id} />
              <input type="hidden" name="status" value="Archived" />
              <input type="hidden" name="back" value="/goals?notice=Archived.%20Find%20it%20in%20the%20Archive." />
              <Submit className="btn btn-ghost">Archive</Submit>
            </form>
          )}
          <form action={deleteGoalAction}>
            <input type="hidden" name="id" value={g.id} />
            <input type="hidden" name="confirm" value="yes" />
            <ConfirmSubmit message="Delete this goal permanently? Linked tasks stay, but lose their link. Archiving is usually better.">Delete</ConfirmSubmit>
          </form>
        </div>
      </section>
    </>
  );
}
