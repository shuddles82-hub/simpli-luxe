import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { ownerExists } from "@/lib/repo/users";
import { currentUser } from "@/lib/auth";
import { LoginForm } from "@/components/auth/AuthForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (!ownerExists(db())) redirect("/setup");
  if (await currentUser()) redirect("/");
  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="wordmark">
          <div className="wordmark-name">Divine Alignment</div>
          <div className="wordmark-edition">A life intentionally built</div>
        </div>
        <hr className="rule" />
        <LoginForm />
      </div>
    </div>
  );
}
