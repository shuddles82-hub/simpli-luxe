import { notFound } from "next/navigation";
import Link from "next/link";
import { appContext } from "@/lib/context";
import { getGoal, listAllGoals } from "@/lib/repo/goals";
import { PageHeader } from "@/components/ui";
import { GoalForm } from "@/components/GoalForm";

export const metadata = { title: "Edit goal" };

export default async function EditGoal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { conn, profile } = await appContext();
  const goal = getGoal(conn, id);
  if (!goal) notFound();
  return (
    <>
      <p className="small"><Link href={`/goals/${goal.id}`}>Back to goal</Link></p>
      <PageHeader eyebrow="Edit goal" title={goal.title} />
      <GoalForm goal={goal} parents={listAllGoals(conn).filter((g) => !g.archived_at)} owners={profile.owners} defaults={{}} />
    </>
  );
}
