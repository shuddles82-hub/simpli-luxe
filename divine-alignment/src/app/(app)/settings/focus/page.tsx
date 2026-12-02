import Link from "next/link";
import { appContext } from "@/lib/context";
import { listPeriods } from "@/lib/repo/periods";
import { formatFuzzy, monthKey } from "@/lib/dates";
import { PageHeader, SectionHead } from "@/components/ui";
import { PeriodForm } from "@/components/settings/PeriodForm";

export const metadata = { title: "Focus periods" };

export default async function FocusPage() {
  const { conn, today } = await appContext();
  const periods = listPeriods(conn);
  const label = (k: string) => (/Q/.test(k) ? formatFuzzy(k, "quarter") : formatFuzzy(k, "month"));
  const thisMonth = monthKey(today);
  return (
    <>
      <PageHeader eyebrow="Settings" title="Focus periods" lede="Quarterly themes and monthly focus. The Command Center shows the current ones." />
      <nav className="tabs" aria-label="Settings sections">
        <Link href="/settings">General</Link>
        <Link href="/settings/focus" aria-current="page">Focus periods</Link>
        <Link href="/settings/data">Data, backup and restore</Link>
      </nav>
      {periods.map((p) => (
        <section key={p.id} className="section">
          <SectionHead title={label(p.period_key)} />
          <PeriodForm periodKey={p.period_key} title={p.title} focus={p.focus} lockKey />
        </section>
      ))}
      <section className="section">
        <SectionHead title="Add a month or quarter" />
        <PeriodForm periodKey={periods.some((p) => p.period_key === thisMonth) ? "" : thisMonth} />
      </section>
    </>
  );
}
