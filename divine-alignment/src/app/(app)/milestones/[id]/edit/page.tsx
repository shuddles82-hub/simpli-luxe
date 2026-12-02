import Link from "next/link";
import { notFound } from "next/navigation";
import { appContext } from "@/lib/context";
import { getMilestone } from "@/lib/repo/milestones";
import { listAllGoals } from "@/lib/repo/goals";
import { milestoneStateAction } from "@/app/actions";
import { PageHeader, SectionHead } from "@/components/ui";
import { MilestoneForm } from "@/components/MilestoneForm";
import { ConfirmSubmit } from "@/components/form";

export const metadata = { title: "Edit milestone" };

export default async function EditMilestone({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { conn } = await appContext();
  const m = getMilestone(conn, id);
  if (!m) notFound();
  return (
    <>
      <p className="small"><Link href="/milestones">All milestones</Link></p>
      <PageHeader eyebrow="Edit milestone" title={m.title} />
      <MilestoneForm milestone={m} goals={listAllGoals(conn).filter((g) => !g.archived_at || g.id === m.linked_goal_id)} />
      <section className="section" style={{ marginTop: 48 }}>
        <SectionHead title="Keep or remove" />
        <div className="btn-row">
          <form action={milestoneStateAction}>
            <input type="hidden" name="id" value={m.id} />
            <input type="hidden" name="op" value={m.archived_at ? "restore" : "archive"} />
            <input type="hidden" name="back" value="/milestones" />
            <button className="btn btn-ghost" type="submit">{m.archived_at ? "Restore" : "Archive"}</button>
          </form>
          <form action={milestoneStateAction}>
            <input type="hidden" name="id" value={m.id} />
            <input type="hidden" name="op" value="delete" />
            <input type="hidden" name="confirm" value="yes" />
            <input type="hidden" name="back" value="/milestones?notice=deleted" />
            <ConfirmSubmit message="Delete this milestone permanently?">Delete</ConfirmSubmit>
          </form>
        </div>
      </section>
    </>
  );
}
