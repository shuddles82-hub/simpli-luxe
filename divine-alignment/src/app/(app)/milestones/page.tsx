import Link from "next/link";
import { appContext, param, type SearchParams } from "@/lib/context";
import { listMilestones, viewMilestone, type MilestoneView } from "@/lib/repo/milestones";
import { countdownLabel, formatDay, ordinal, rangeOf } from "@/lib/dates";
import { domainById, labelOf, MILESTONE_KINDS, DOMAINS } from "@/lib/constants";
import { milestoneStateAction } from "@/app/actions";
import { Badge, DateText, Empty, PageHeader, SectionHead } from "@/components/ui";
import { Notice } from "@/components/Notice";

export const metadata = { title: "Milestones" };

function Item({ m, back }: { m: MilestoneView; back: string }) {
  const showYears = m.years !== null && m.years > 0 && (m.kind === "anniversary" || m.kind === "birthday");
  return (
    <li id={m.id}>
      <div className="row">
        <div className="row-main">
          <Link className="row-title" href={`/milestones/${m.id}/edit`}>
            {m.title}
            {showYears ? `, ${ordinal(m.years!)}` : ""}
          </Link>
          <div className="row-meta">
            {m.recurs_annually && m.nextDate ? (
              <span>
                Next: {formatDay(m.nextDate)} <span className="faint">(every year since {formatDay(m.date_value!)})</span>
              </span>
            ) : (
              <DateText value={m.date_value} precision={m.date_precision} status={m.date_status} end={m.date_end} />
            )}
            <span>{labelOf(MILESTONE_KINDS, m.kind)}</span>
            <span>{domainById(m.domain_id)?.name}</span>
            {m.completed_at && <Badge tone="solid">Completed</Badge>}
          </div>
          {m.notes && <p className="faint small" style={{ margin: "4px 0 0" }}>{m.notes}</p>}
        </div>
        {m.countdown !== null && m.countdown >= 0 && (
          <div className="countdown" aria-label={countdownLabel(m.countdown)}>
            {m.countdown === 0 ? "Today" : m.countdown}
            <small>{m.countdown === 0 ? "" : m.countdown === 1 ? "day" : "days"}</small>
          </div>
        )}
        <div className="row-actions">
          {!m.recurs_annually && (
            <form action={milestoneStateAction}>
              <input type="hidden" name="id" value={m.id} />
              <input type="hidden" name="op" value={m.completed_at ? "reopen" : "complete"} />
              <input type="hidden" name="back" value={back} />
              <button className="btn btn-ghost btn-small" type="submit">{m.completed_at ? "Reopen" : "Mark reached"}</button>
            </form>
          )}
          <form action={milestoneStateAction}>
            <input type="hidden" name="id" value={m.id} />
            <input type="hidden" name="op" value="archive" />
            <input type="hidden" name="back" value={back} />
            <button className="btn-link" type="submit">Archive</button>
          </form>
        </div>
      </div>
    </li>
  );
}

export default async function MilestonesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { conn, today } = await appContext();
  const domain = param(sp, "domain");
  const all = listMilestones(conn, { domain: domain || undefined }).map((m) => viewMilestone(m, today));
  const isPast = (m: MilestoneView) => {
    if (m.recurs_annually) return false;
    const r = rangeOf(m.date_value, m.date_precision, m.date_end);
    return !!m.completed_at || (r !== null && r.end < today);
  };
  const yearly = all.filter((m) => m.recurs_annually).sort((a, b) => (a.nextDate ?? "").localeCompare(b.nextDate ?? ""));
  const ahead = all.filter((m) => !m.recurs_annually && m.date_value && !isPast(m));
  const undated = all.filter((m) => !m.recurs_annually && !m.date_value && !m.completed_at);
  const past = all.filter((m) => isPast(m)).reverse();
  const back = "/milestones";

  return (
    <>
      <Notice value={param(sp, "notice")} />
      <PageHeader
        eyebrow="Milestone tracking"
        title="Milestones"
        lede="Life moments, held at the certainty they actually have. A target month stays a target month until you confirm an exact date."
        actions={<Link className="btn" href="/milestones/new">New milestone</Link>}
      />
      <nav className="tabs" aria-label="Filter by domain">
        <Link href="/milestones" aria-current={!domain ? "page" : undefined}>All</Link>
        {DOMAINS.map((d) => (
          <Link key={d.id} href={`/milestones?domain=${d.id}`} aria-current={domain === d.id ? "page" : undefined}>{d.name}</Link>
        ))}
      </nav>
      {all.length === 0 && <Empty title="No milestones yet." />}
      {ahead.length > 0 && (
        <section className="section">
          <SectionHead title="Ahead" />
          <ul className="list">{ahead.map((m) => <Item key={m.id} m={m} back={back} />)}</ul>
        </section>
      )}
      {yearly.length > 0 && (
        <section className="section">
          <SectionHead title="Every year" />
          <ul className="list">{yearly.map((m) => <Item key={m.id} m={m} back={back} />)}</ul>
        </section>
      )}
      {undated.length > 0 && (
        <section className="section">
          <SectionHead title="Dates to be decided" />
          <ul className="list">{undated.map((m) => <Item key={m.id} m={m} back={back} />)}</ul>
        </section>
      )}
      {past.length > 0 && (
        <section className="section">
          <SectionHead title="Reached and remembered" />
          <ul className="list">{past.map((m) => <Item key={m.id} m={m} back={back} />)}</ul>
        </section>
      )}
    </>
  );
}
