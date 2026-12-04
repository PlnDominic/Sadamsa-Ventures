export const imageUrl = (key?: string | null) => key ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listing-images/${key}` : null;
