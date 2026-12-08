import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage() {
  if (await getAdminSession()) redirect("/admin/registrants");
  return <main className="login-page"><div className="login-art"><div className="login-art-inner"><div className="login-brand"><span className="brand-mark">H</span><span>HYVESTUDIOS</span></div><div className="login-message"><span className="eyebrow light">EVENT OPERATIONS</span><h1>Every attendee,<br/><em>in good hands.</em></h1><p>One clear view of registrations, event details, and the people showing up.</p><div className="login-stats"><div><strong>01</strong><span>One workspace</span></div><div><strong>∞</strong><span>Events & people</span></div></div></div><span className="login-art-footer">PRIVATE ADMIN ACCESS · HYVESTUDIOS</span></div></div><section className="login-panel"><div className="login-panel-inner"><div className="mobile-brand"><span className="brand-mark">H</span> HYVESTUDIOS</div><span className="eyebrow">ADMINISTRATOR ACCESS</span><h2>Welcome back</h2><p className="login-intro">Sign in to manage your event registrants.</p><LoginForm/><p className="login-help">Need access? Contact your workspace administrator.</p></div></section></main>;
}
