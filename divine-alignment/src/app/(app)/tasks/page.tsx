import Link from "next/link";
import { appContext, param, type SearchParams } from "@/lib/context";
import { listTasks, openTasksForPlanning, type TaskView } from "@/lib/repo/tasks";
import { DOMAINS, TASK_STATUSES } from "@/lib/constants";
import { workloadNotes } from "@/lib/planning";
import { formatDay, startOfWeek, endOfWeek } from "@/lib/dates";
import { taskStatusAction } from "@/app/actions";
import { Empty, PageHeader } from "@/components/ui";
import { TaskRow } from "@/components/TaskRow";
import { Notice } from "@/components/Notice";

export const metadata = { title: "Tasks" };

const VIEWS: { id: TaskView; label: string; lede: string }[] = [
  { id: "today", label: "Today", lede: "Due today, past due, or chosen as one of today's three." },
  { id: "week", label: "This week", lede: "Due this week (Monday to Sunday) or chosen as a weekly priority." },
  { id: "upcoming", label: "Upcoming", lede: "Due in the next 60 days." },
  { id: "overdue", label: "Overdue", lede: "Past due. Reschedule, release or finish, without guilt." },
  { id: "board", label: "Board", lede: "Open work by status, with anything finished in the last two weeks." },
  { id: "completed", label: "Completed", lede: "Everything you have finished." },
  { id: "all", label: "All", lede: "Every task that is not archived." },
];

export default async function TasksPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { conn, today, profile } = await appContext();
  const viewParam = param(sp, "view") as TaskView;
  const view = VIEWS.find((v) => v.id === viewParam) ? viewParam : "today";
  const owner = param(sp, "owner");
  const domain = param(sp, "domain");
  const q = param(sp, "q");
  const tasks = listTasks(conn, { view, owner, domain, q }, today);
  const qs = new URLSearchParams({ ...(owner && { owner }), ...(domain && { domain }), ...(q && { q }) });
  const back = `/tasks?${new URLSearchParams({ view, ...Object.fromEntries(qs) }).toString()}`;
  const notes = view === "week" || view === "today" ? workloadNotes(openTasksForPlanning(conn), today, profile.weeklyTaskLimit) : [];
  const meta = VIEWS.find((v) => v.id === view)!;
  const owners = Array.from(new Set(profile.owners));

  return (
    <>
      <Notice value={param(sp, "notice")} />
      <PageHeader
        eyebrow="Master Task Manager"
        title="Tasks"
        actions={<Link className="btn" href={`/tasks/new?back=${encodeURIComponent(back)}`}>New task</Link>}
      />
      <nav className="tabs" aria-label="Task views">
        {VIEWS.map((v) => {
          const p = new URLSearchParams(qs);
          p.set("view", v.id);
          return (
            <Link key={v.id} href={`/tasks?${p.toString()}`} aria-current={v.id === view ? "page" : undefined}>
              {v.label}
            </Link>
          );
        })}
      </nav>
      <p className="muted small">
        {meta.lede}
        {view === "week" && ` ${formatDay(startOfWeek(today), "short")} to ${formatDay(endOfWeek(today), "short")}.`}
      </p>
      <form className="filters" method="get" role="search">
        <input type="hidden" name="view" value={view} />
        <div className="field field-search">
          <label htmlFor="q">Search</label>
          <input id="q" name="q" type="search" defaultValue={q} />
        </div>
        <div className="field">
          <label htmlFor="owner">Owner</label>
          <select id="owner" name="owner" defaultValue={owner}>
            <option value="">Everyone</option>
            {owners.map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="domain">Domain</label>
          <select id="domain" name="domain" defaultValue={domain}>
            <option value="">All</option>
            {DOMAINS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <button className="btn btn-ghost" type="submit">Apply</button>
      </form>

      {notes.map((n, i) => <div key={i} className="note">{n.message}</div>)}

      {view === "board" ? (
        <div className="board">
          {TASK_STATUSES.filter((s) => s.id !== "cancelled").map((s) => {
            const col = tasks.filter((t) => t.status === s.id);
            return (
              <section key={s.id} className="board-col" aria-label={s.label}>
                <h3><span>{s.label}</span><span>{col.length}</span></h3>
                {col.map((t) => (
                  <div key={t.id} className="board-card">
                    <Link href={`/tasks/${t.id}`} className="row-title">{t.title}</Link>
                    <div className="row-meta">
                      {t.due_date && <span>{formatDay(t.due_date, "short")}</span>}
                      {t.owner && <span>{t.owner}</span>}
                    </div>
                    <form action={taskStatusAction}>
                      <input type="hidden" name="id" value={t.id} />
                      <input type="hidden" name="back" value={back} />
                      <label className="sr-only" htmlFor={`mv-${t.id}`}>Move {t.title}</label>
                      <select id={`mv-${t.id}`} name="status" defaultValue={t.status}>
                        {TASK_STATUSES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                      <button className="btn-link" type="submit" style={{ marginLeft: 8 }}>Move</button>
                    </form>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      ) : tasks.length ? (
        <ul className="list">{tasks.map((t) => <TaskRow key={t.id} task={t} today={today} back={back} />)}</ul>
      ) : (
        <Empty title={view === "overdue" ? "Nothing overdue." : view === "today" ? "A clear day." : "No tasks here."}>
          <p className="small">
            <Link href={`/tasks/new?back=${encodeURIComponent(back)}`}>Add a task</Link>
          </p>
        </Empty>
      )}
    </>
  );
}
