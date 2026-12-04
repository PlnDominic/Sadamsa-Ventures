import { requireDealer } from "@/lib/dealer";
import { getCategories, getModels } from "@/lib/catalog";
import { ListingForm } from "@/components/dealer/ListingForm";

export const metadata = { title: "Add listing" };
export default async function NewListing() {
  const { sb, dealer } = await requireDealer();
  const [models, categories, { data: parts }] = await Promise.all([getModels(), getCategories(), sb.from("parts").select("id,canonical_name,category_id").eq("status", "active").order("canonical_name")]);
  return <div className="narrow-form"><h1 className="page-title">Add a listing</h1><p className="lede">Be specific about fitment. Buyers only see your part for the vehicles you list.</p>
    <ListingForm dealerId={dealer.id} models={models} categories={categories} parts={parts ?? []} /></div>;
}
