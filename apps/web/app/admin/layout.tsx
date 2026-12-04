import { requireStaff } from "@/lib/admin";

export const metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { sb, role } = await requireStaff();
  const [{ count: pending }, { count: reports }] = await Promise.all([
    sb.from("dealers").select("id", { count: "exact", head: true }).in("verification_status", ["pending", "needs_info"]),
    sb.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
  ]);
  return (
    <div className="container">
      <nav className="subnav" aria-label="Admin">
        <a href="/admin">Overview</a>
        {role === "admin" && <a href="/admin/dealers">Dealers{!!pending && <span className="count">{pending}</span>}</a>}
        <a href="/admin/reports">Reports{!!reports && <span className="count">{reports}</span>}</a>
        {role === "admin" && <><a href="/admin/plans">Plans</a><a href="/admin/settings">Settings</a><a href="/admin/users">Team</a></>}
        <a href="/admin/audit">Audit log</a>
      </nav>
      {children}
    </div>
  );
}
