import Link from "next/link";
import { appContext } from "@/lib/context";
import { MobileNav, NavGroups } from "@/components/Nav";
import { logoutAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, user } = await appContext();
  const edition = [profile.editionYear, profile.editionTitle].filter(Boolean).join(" | ");
  const wordmark = (
    <Link href="/" className="wordmark" aria-label={`${profile.appName}, Command Center`}>
      <div className="wordmark-name">{profile.appName}</div>
      {edition && <div className="wordmark-edition">{edition}</div>}
    </Link>
  );
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <div className="shell">
        <aside className="sidebar">
          {wordmark}
          <NavGroups />
          <hr className="rule" />
          <p className="faint small" style={{ marginBottom: 8 }}>Signed in as {user.display_name}</p>
          <form action={logoutAction}>
            <button className="btn-link" type="submit">Sign out</button>
          </form>
        </aside>
        <div className="main">
          <MobileNav wordmark={wordmark} />
          <main id="content" className="main-inner">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
