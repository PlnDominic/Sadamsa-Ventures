import { getSupabase } from "./supabase";

export type Model = { id: number; canonical_name: string; slug: string; launch_priority: number; vehicle_makes: { canonical_name: string } | null };
export type Category = { id: number; name: string; slug: string };

export async function getModels(): Promise<Model[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb.from("vehicle_models").select("id,canonical_name,slug,launch_priority,vehicle_makes(canonical_name)")
    .eq("status", "active").order("launch_priority").order("canonical_name");
  return ((data ?? []) as unknown as Model[]).sort((a, b) =>
    (a.vehicle_makes?.canonical_name ?? "").localeCompare(b.vehicle_makes?.canonical_name ?? "") || a.canonical_name.localeCompare(b.canonical_name));
}
export async function getCategories(): Promise<Category[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb.from("part_categories").select("id,name,slug").eq("status", "active").order("sort_order");
  return (data ?? []) as Category[];
}
