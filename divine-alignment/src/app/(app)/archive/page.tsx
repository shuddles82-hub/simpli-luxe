import Link from "next/link";
import { appContext } from "@/lib/context";
import { goalStatusAction, milestoneStateAction, taskArchiveAction } from "@/app/actions";
import type { Goal, Milestone, Task } from "@/lib/repo/types";
import { Empty, PageHeader, SectionHead } from "@/components/ui";
import { formatDay, formatStamp } from "@/lib/dates";

export const metadata = { title: "Archive" };

export default async function ArchivePage() {
  const { conn, profile } = await appContext();
  const goals = conn.prepare("SELECT * FROM goals WHERE archived_at IS NOT NULL ORDER BY archived_at DESC").all() as Goal[];
  const tasks = conn.prepare("SELECT * FROM tasks WHERE archived_at IS NOT NULL ORDER BY archived_at DESC").all() as Task[];
  const ms = conn.prepare("SELECT * FROM milestones WHERE archived_at IS NOT NULL ORDER BY archived_at DESC").all() as Milestone[];
  const Restore = ({ action, id, extra }: { action: (fd: FormData) => Promise<void>; id: string; extra: Record<string, string> }) => (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      {Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <input type="hidden" name="back" value="/archive" />
      <button className="btn btn-ghost btn-small" type="submit">Restore</button>
    </form>
  );
  return (
    <>
      <PageHeader eyebrow="Keep" title="Archive" lede="Archived items are out of the way but never lost. Restore anything at any time." />
      <section className="section">
        <SectionHead title="Goals" />
        {goals.length ? (
          <ul className="list">
            {goals.map((g) => (
              <li key={g.id} className="row">
                <span><Link href={`/goals/${g.id}`}>{g.title}</Link> <span className="faint small">archived {formatStamp(g.archived_at!, profile.timezone)}</span></span>
                <Restore action={goalStatusAction} id={g.id} extra={{ restore: "1" }} />
              </li>
            ))}
          </ul>
        ) : <Empty title="No archived goals." />}
      </section>
      <section className="section">
        <SectionHead title="Tasks" />
        {tasks.length ? (
          <ul className="list">
            {tasks.map((t) => (
              <li key={t.id} className="row">
                <span><Link href={`/tasks/${t.id}`}>{t.title}</Link></span>
                <Restore action={taskArchiveAction} id={t.id} extra={{ op: "restore" }} />
              </li>
            ))}
          </ul>
        ) : <Empty title="No archived tasks." />}
      </section>
      <section className="section">
        <SectionHead title="Milestones" />
        {ms.length ? (
          <ul className="list">
            {ms.map((m) => (
              <li key={m.id} className="row">
                <span>{m.title}</span>
                <Restore action={milestoneStateAction} id={m.id} extra={{ op: "restore" }} />
              </li>
            ))}
          </ul>
        ) : <Empty title="No archived milestones." />}
      </section>
    </>
  );
}
