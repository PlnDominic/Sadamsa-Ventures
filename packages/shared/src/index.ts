import { z } from "zod";

// Shared by web now and the Expo app later: one source of truth for domain rules.

export const CONDITIONS = {
  new_genuine_oem: "New · Genuine/OEM",
  new_aftermarket: "New · Aftermarket",
  used: "Used",
  refurbished: "Refurbished",
  core_for_repair: "Core / for repair",
  unknown: "Condition unknown",
} as const;
export type Condition = keyof typeof CONDITIONS;

export const STOCK = {
  in_stock: "In stock",
  limited: "Limited stock",
  out_of_stock: "Out of stock",
  preorder: "Pre-order",
} as const;
export type Stock = keyof typeof STOCK;

export const CONFIDENCE = {
  catalogue_verified: "Catalogue-verified fit",
  seller_confirmed: "Seller-confirmed fit",
  unverified: "Confirm fitment with dealer",
} as const;
export type Confidence = keyof typeof CONFIDENCE;

export const YEAR_MIN = 2000;
export const YEAR_MAX = 2025;
export const YEARS = Array.from({ length: YEAR_MAX - YEAR_MIN + 1 }, (_, i) => YEAR_MAX - i);

/** GHS display, e.g. GH₵ 1,250.50. Amounts are stored as numeric, never formatted strings. */
export function formatGHS(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === "") return "Request quote";
  const n = typeof amount === "string" ? Number(amount) : amount;
  return "GH₵ " + n.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Normalise Ghana numbers to E.164: 024 123 4567 / 233241234567 / +233241234567 → +233241234567 */
export function normalizeGhanaPhone(input: string): string | null {
  const d = input.replace(/[^\d+]/g, "");
  let digits = d.startsWith("+") ? d.slice(1) : d;
  if (digits.startsWith("233")) digits = digits.slice(3);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  return /^[235]\d{8}$/.test(digits) ? "+233" + digits : null;
}

export const fitmentRangeSchema = z
  .object({
    modelId: z.number().int().positive(),
    yearFrom: z.number().int().min(YEAR_MIN).max(YEAR_MAX),
    yearTo: z.number().int().min(YEAR_MIN).max(YEAR_MAX),
    confidence: z.enum(["catalogue_verified", "seller_confirmed", "unverified"]).default("seller_confirmed"),
  })
  .refine((v) => v.yearTo >= v.yearFrom, { message: "End year must not be before start year", path: ["yearTo"] });

export const listingInputSchema = z
  .object({
    title: z.string().min(3).max(140),
    categoryId: z.number().int().positive(),
    partId: z.number().int().positive().optional(),
    condition: z.enum(Object.keys(CONDITIONS) as [Condition, ...Condition[]]),
    priceType: z.enum(["fixed", "negotiable", "quote_required"]),
    priceGhs: z.number().positive().optional(),
    stockStatus: z.enum(Object.keys(STOCK) as [Stock, ...Stock[]]),
    fitments: z.array(fitmentRangeSchema),
    isUniversal: z.boolean().default(false),
  })
  .refine((v) => (v.priceType === "quote_required" ? v.priceGhs == null : v.priceGhs != null), {
    message: "Provide a positive price, or choose 'Request quote'",
    path: ["priceGhs"],
  })
  .refine((v) => v.isUniversal || v.fitments.length > 0, {
    message: "Add at least one compatible vehicle, or mark the part as universal",
    path: ["fitments"],
  });
export type ListingInput = z.infer<typeof listingInputSchema>;
