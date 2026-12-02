import { appContext } from "@/lib/context";
import { listAllGoals } from "@/lib/repo/goals";
import { PageHeader } from "@/components/ui";
import { MilestoneForm } from "@/components/MilestoneForm";

export const metadata = { title: "New milestone" };

export default async function NewMilestone() {
  const { conn } = await appContext();
  return (
    <>
      <PageHeader eyebrow="Milestones" title="New milestone" lede="Only mark a date confirmed when it truly is. Countdowns appear for confirmed exact dates only." />
      <MilestoneForm goals={listAllGoals(conn).filter((g) => !g.archived_at)} />
    </>
  );
}
