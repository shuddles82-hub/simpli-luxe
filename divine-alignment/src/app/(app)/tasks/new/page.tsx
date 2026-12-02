import { appContext, param, type SearchParams } from "@/lib/context";
import { listAllGoals } from "@/lib/repo/goals";
import { PageHeader } from "@/components/ui";
import { TaskForm } from "@/components/TaskForm";

export const metadata = { title: "New task" };

export default async function NewTask({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { conn, profile } = await appContext();
  const goals = listAllGoals(conn).filter((g) => !g.archived_at && g.status !== "Completed");
  const goal = goals.find((g) => g.id === param(sp, "goal"));
  const backRaw = param(sp, "back");
  const back = backRaw.startsWith("/") && !backRaw.startsWith("//") ? backRaw : "/tasks";
  return (
    <>
      <PageHeader eyebrow="Master Task Manager" title="New task" />
      <TaskForm
        goals={goals}
        owners={profile.owners}
        back={back}
        defaults={{
          owner: profile.ownerName || profile.owners[0],
          goal_id: goal?.id ?? null,
          domain_id: goal?.domain_id ?? "my_life",
          category: goal?.category ?? "",
        }}
      />
    </>
  );
}
