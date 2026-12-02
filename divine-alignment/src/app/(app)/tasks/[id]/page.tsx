import Link from "next/link";
import { notFound } from "next/navigation";
import { appContext, param, type SearchParams } from "@/lib/context";
import { getTask, listTasks, taskDependencies } from "@/lib/repo/tasks";
import { listAllGoals } from "@/lib/repo/goals";
import { labelOf, TASK_STATUSES } from "@/lib/constants";
import { formatDay, formatStamp } from "@/lib/dates";
import { taskArchiveAction, taskDependencyAction } from "@/app/actions";
import { Badge, PageHeader, SectionHead } from "@/components/ui";
import { TaskForm } from "@/components/TaskForm";
import { Notice } from "@/components/Notice";
import { ConfirmSubmit, Submit } from "@/components/form";

export const metadata = { title: "Task" };

export default async function TaskDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const { id } = await params;
  const sp = await searchParams;
  const { conn, profile, today } = await appContext();
  const task = getTask(conn, id);
  if (!task) notFound();
  const deps = taskDependencies(conn, id);
  const candidates = listTasks(conn, { view: "all" }, today).filter((t) => t.id !== id && !deps.some((d) => d.id === t.id) && t.status !== "done");
  const goals = listAllGoals(conn).filter((g) => !g.archived_at || g.id === task.goal_id);
  return (
    <>
      <Notice value={param(sp, "notice")} />
      <p className="small"><Link href="/tasks">All tasks</Link></p>
      <PageHeader eyebrow="Task" title={task.title} />
      <div className="btn-row" style={{ marginTop: -16, marginBottom: 24 }}>
        <Badge tone={task.status === "done" ? "solid" : undefined}>{labelOf(TASK_STATUSES, task.status)}</Badge>
        {task.archived_at && <Badge tone="alert">Archived</Badge>}
        {task.completed_at && <span className="faint small">Completed {formatStamp(task.completed_at, profile.timezone)}</span>}
      </div>

      <TaskForm task={task} goals={goals} owners={profile.owners} defaults={{}} back={`/tasks/${task.id}`} />

      <section className="section" style={{ marginTop: 48 }}>
        <SectionHead title="Waiting on" />
        {deps.length ? (
          <ul className="list">
            {deps.map((d) => (
              <li key={d.id} className="row">
                <span>
                  <Link href={`/tasks/${d.id}`}>{d.title}</Link> <Badge>{labelOf(TASK_STATUSES, d.status)}</Badge>
                </span>
                <form action={taskDependencyAction}>
                  <input type="hidden" name="id" value={task.id} />
                  <input type="hidden" name="other" value={d.id} />
                  <input type="hidden" name="op" value="remove" />
                  <button className="btn-link" type="submit">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="faint small">Not waiting on any other task.</p>
        )}
        {candidates.length > 0 && (
          <form action={taskDependencyAction} className="filters" style={{ marginTop: 12 }}>
            <input type="hidden" name="id" value={task.id} />
            <div className="field">
              <label htmlFor="dep">This task waits on</label>
              <select id="dep" name="other">
                {candidates.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </div>
            <Submit className="btn btn-ghost">Add</Submit>
          </form>
        )}
      </section>

      <section className="section">
        <SectionHead title="Keep or remove" />
        <div className="btn-row">
          <form action={taskArchiveAction}>
            <input type="hidden" name="id" value={task.id} />
            <input type="hidden" name="op" value={task.archived_at ? "restore" : "archive"} />
            <input type="hidden" name="back" value={task.archived_at ? `/tasks/${task.id}` : "/tasks?notice=Archived"} />
            <Submit className="btn btn-ghost">{task.archived_at ? "Restore" : "Archive"}</Submit>
          </form>
          <form action={taskArchiveAction}>
            <input type="hidden" name="id" value={task.id} />
            <input type="hidden" name="op" value="delete" />
            <input type="hidden" name="confirm" value="yes" />
            <input type="hidden" name="back" value="/tasks?notice=deleted" />
            <ConfirmSubmit message="Delete this task permanently?">Delete</ConfirmSubmit>
          </form>
        </div>
      </section>
    </>
  );
}
