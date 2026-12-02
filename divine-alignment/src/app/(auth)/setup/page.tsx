import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { ownerExists } from "@/lib/repo/users";
import { SetupForm } from "@/components/auth/AuthForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Welcome" };

export default function SetupPage() {
  if (ownerExists(db())) redirect("/login");
  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="wordmark">
          <div className="wordmark-name">Divine Alignment</div>
          <div className="wordmark-edition">First-time setup</div>
        </div>
        <p className="muted small">
          Everything you enter stays in a private database on this computer. Your passphrase protects the app whenever it is open in a browser.
        </p>
        <hr className="rule" />
        <SetupForm />
      </div>
    </div>
  );
}
