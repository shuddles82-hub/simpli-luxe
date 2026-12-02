import { appContext, param, type SearchParams } from "@/lib/context";
import { listAllGoals } from "@/lib/repo/goals";
import { PageHeader } from "@/components/ui";
import { GoalForm } from "@/components/GoalForm";
import { DOMAIN_IDS, type DomainId } from "@/lib/constants";

export const metadata = { title: "New goal" };

export default async function NewGoal({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { conn, profile } = await appContext();
  const parents = listAllGoals(conn).filter((g) => !g.archived_at);
  const domain = param(sp, "domain");
  const parent = parents.find((g) => g.id === param(sp, "parent"));
  return (
    <>
      <PageHeader eyebrow="Goal Manager" title="New goal" />
      <GoalForm
        parents={parents}
        owners={profile.owners}
        defaults={{
          year: parent?.year ?? profile.editionYear,
          owner: profile.ownerName || profile.owners[0],
          domain_id: (DOMAIN_IDS as string[]).includes(domain) ? (domain as DomainId) : parent?.domain_id ?? "my_life",
          parent_id: parent?.id ?? null,
          level: parent ? (parent.level === "annual" ? "quarterly" : parent.level === "quarterly" ? "monthly" : "weekly") : "annual",
          category: parent?.category ?? "",
          target_value: null,
        }}
      />
    </>
  );
}
