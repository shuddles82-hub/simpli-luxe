import Link from "next/link";
import { MODULE_GROUPS } from "@/lib/modules";
import { Badge, PageHeader, SectionHead } from "@/components/ui";
import { appContext } from "@/lib/context";

export const metadata = { title: "Modules" };

export default async function ModulesPage() {
  await appContext();
  return (
    <>
      <PageHeader
        eyebrow="Build roadmap"
        title="Modules"
        lede="What is ready now and what is coming. Each phase is built and tested before the next begins."
      />
      {MODULE_GROUPS.map((g) => (
        <section key={g.id} id={g.id} className="section">
          <SectionHead title={g.title} />
          <ul className="list">
            {g.modules.map((m) => (
              <li key={m.name} className="row">
                <div className="row-main">
                  {m.href ? <Link className="row-title" href={m.href}>{m.name}</Link> : <span className="row-title">{m.name}</span>}
                  {m.note && <div className="row-meta"><span>{m.note}</span></div>}
                </div>
                {m.status === "available" ? <Badge tone="ok">Ready</Badge> : m.status === "partial" ? <Badge tone="gold">{`Partly ready, full in Phase ${m.phase}`}</Badge> : <Badge>{`Phase ${m.phase}`}</Badge>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
