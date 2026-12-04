import { requireUser } from "@/lib/dealer";
import { getCategories, getModels } from "@/lib/catalog";
import { RequestForm } from "@/components/request/RequestForm";

export const metadata = { title: "Request a part" };

export default async function NewRequest() {
  const { sb } = await requireUser("/request/new");
  const [models, categories, { data: regions }] = await Promise.all([getModels(), getCategories(), sb.from("regions").select("id,name").order("name")]);
  return (
    <div className="container narrow-form">
      <h1 className="page-title">Request a part</h1>
      <p className="lede">Can&apos;t find it? Tell us what you need and verified dealers will reply with prices.</p>
      <ol className="steps-mini"><li>Describe the part</li><li>Dealers send offers</li><li>Call or WhatsApp the one you like</li></ol>
      <RequestForm models={models as never} categories={categories as never} regions={regions ?? []} />
    </div>
  );
}
