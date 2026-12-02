import Link from "next/link";
import { appContext, param, type SearchParams } from "@/lib/context";
import { getWidgets } from "@/lib/repo/settings";
import { PageHeader, SectionHead } from "@/components/ui";
import { Notice } from "@/components/Notice";
import { ProfileForm } from "@/components/settings/ProfileForm";
import { WidgetsForm } from "@/components/settings/WidgetsForm";
import { PassphraseForm } from "@/components/settings/PassphraseForm";

export const metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { conn, profile } = await appContext();
  return (
    <>
      <Notice value={param(sp, "notice")} />
      <PageHeader eyebrow="Settings" title="Settings" />
      <nav className="tabs" aria-label="Settings sections">
        <Link href="/settings" aria-current="page">General</Link>
        <Link href="/settings/focus">Focus periods</Link>
        <Link href="/settings/data">Data, backup and restore</Link>
      </nav>
      <section className="section">
        <SectionHead title="Identity and preferences" />
        <ProfileForm profile={profile} />
      </section>
      <section className="section" id="dashboard">
        <SectionHead title="Command Center" />
        <p className="muted small">Choose what appears on your Command Center and in what order.</p>
        <WidgetsForm initial={getWidgets(conn)} />
      </section>
      <section className="section">
        <SectionHead title="Passphrase" />
        <PassphraseForm />
      </section>
    </>
  );
}
