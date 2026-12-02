import Link from "next/link";
import { taskStatusAction, toggleFocusAction } from "@/app/actions";
import { daysBetween, formatDay, weekKey } from "@/lib/dates";
import { domainById, labelOf, TASK_STATUSES } from "@/lib/constants";
import type { TaskWithGoal } from "@/lib/repo/types";
import { Badge } from "./ui";

function dueLabel(due: string | null, today: string) {
  if (!due) return null;
  const d = daysBetween(today, due);
  if (d < 0) return <Badge tone="alert">{`Overdue, ${formatDay(due, "short")}`}</Badge>;
  if (d === 0) return <Badge tone="gold">Due today</Badge>;
  if (d === 1) return <span>Due tomorrow</span>;
  return <span>Due {formatDay(due, "short")}</span>;
}

/** One task line with a completion button and focus toggles. Completion is always a deliberate click. */
export function TaskRow({ task, today, back, showFocus = true }: { task: TaskWithGoal; today: string; back: string; showFocus?: boolean }) {
  const done = task.status === "done";
  const inToday = task.today_focus === today;
  const inWeek = task.week_priority === weekKey(today);
  return (
    <li className={done ? "done" : undefined}>
      <div className="row">
        <form action={taskStatusAction} style={{ alignSelf: "center" }}>
          <input type="hidden" name="id" value={task.id} />
          <input type="hidden" name="status" value={done ? "todo" : "done"} />
          <input type="hidden" name="back" value={back} />
          <button className="check-btn" type="submit" aria-pressed={done} aria-label={done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}>
            {done && (
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2 6.5 5 9l5-6" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            )}
          </button>
        </form>
        <div className="row-main">
          <Link className="row-title" href={`/tasks/${task.id}`}>
            {task.title}
          </Link>
          <div className="row-meta">
            {dueLabel(task.due_date, today)}
            {task.status !== "todo" && task.status !== "done" && <span>{labelOf(TASK_STATUSES, task.status)}</span>}
            {task.priority === "High" && <span>High priority</span>}
            {task.goal_title && <span>Goal: {task.goal_title}</span>}
            <span>{domainById(task.domain_id)?.name}</span>
            {task.owner && <span>{task.owner}</span>}
            {task.recurrence !== "none" && <span>Repeats {task.recurrence}</span>}
            {task.blocked_by > 0 && <Badge tone="alert">Waiting on {task.blocked_by} other task{task.blocked_by > 1 ? "s" : ""}</Badge>}
          </div>
        </div>
        {showFocus && !done && (
          <div className="row-actions">
            <form action={toggleFocusAction}>
              <input type="hidden" name="id" value={task.id} />
              <input type="hidden" name="kind" value="today" />
              <input type="hidden" name="back" value={back} />
              <button className={`btn btn-small ${inToday ? "btn-gold" : "btn-ghost"}`} type="submit" aria-pressed={inToday}>
                {inToday ? "In today's three" : "Today's three"}
              </button>
            </form>
            <form action={toggleFocusAction}>
              <input type="hidden" name="id" value={task.id} />
              <input type="hidden" name="kind" value="week" />
              <input type="hidden" name="back" value={back} />
              <button className={`btn btn-small ${inWeek ? "btn-gold" : "btn-ghost"}`} type="submit" aria-pressed={inWeek}>
                {inWeek ? "Week priority" : "Week's three"}
              </button>
            </form>
          </div>
        )}
      </div>
    </li>
  );
}
