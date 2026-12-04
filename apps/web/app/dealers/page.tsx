export const metadata = { title: "Sell on Sadamsa Parts" };
export default function DealersLanding() {
  const steps = [["Create your shop", "Phone sign-in, shop details and location. Takes a few minutes on your phone."], ["List your parts", "Add price, condition, photos and exactly which vehicles each part fits."], ["Get enquiries", "Buyers call or WhatsApp you directly. You deal with them your way."]];
  return (
    <div className="container">
      <section className="landing-hero"><small>For parts dealers</small><h1>Put your shop in front of buyers who know exactly what they need</h1>
        <p>List your inventory by vehicle fitment. Buyers search by make, model and year, so the enquiries you get are the right ones.</p>
        <a className="btn flat" href="/dealer/register">Register your shop</a> <a className="btn flat secondary" href="/login?next=/dealer">Sign in</a></section>
      <section className="steps3">{steps.map(([t, d], i) => <div key={t}><b>{i + 1}</b><h3>{t}</h3><p>{d}</p></div>)}</section>
    </div>
  );
}
