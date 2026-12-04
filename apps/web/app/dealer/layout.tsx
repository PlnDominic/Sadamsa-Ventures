export default function DealerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container">
      <nav className="subnav" aria-label="Dealer"><a href="/dealer">Dashboard</a><a href="/dealer/listings">My listings</a><a href="/dealer/profile">Shop profile</a><a href="/dealer/billing">Billing</a></nav>
      {children}
    </div>
  );
}
