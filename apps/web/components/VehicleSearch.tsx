import { YEARS } from "@parts/shared";
import type { Model } from "@/lib/catalog";

/** Plain GET form → /search. Works without JS; fitment is always explicit (make · model · year). */
export function VehicleSearch({ models, model, year, q }: { models: Model[]; model?: string; year?: string; q?: string }) {
  const byMake = new Map<string, Model[]>();
  for (const m of models) {
    const k = m.vehicle_makes?.canonical_name ?? "Other";
    byMake.set(k, [...(byMake.get(k) ?? []), m]);
  }
  return (
    <form action="/search" method="get" className="panel" aria-label="Find a part">
      <div className="fields">
        <label className="field"><span>Vehicle</span>
          <select name="model" className="control" defaultValue={model ?? ""}>
            <option value="">Choose make &amp; model</option>
            {[...byMake].map(([make, ms]) => (
              <optgroup key={make} label={make}>
                {ms.map((m) => <option key={m.id} value={m.id}>{make} {m.canonical_name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="field"><span>Year</span>
          <select name="year" className="control" defaultValue={year ?? ""}>
            <option value="">Any year</option>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>
      <div className="search-row">
        <input name="q" className="control" placeholder="Part name or OEM number" defaultValue={q ?? ""} aria-label="Part name or OEM number" />
        <button className="btn" type="submit">Search</button>
      </div>
      <p className="hint">Not sure of your vehicle? Search by OEM part number. Always confirm fitment with the dealer before you buy.</p>
    </form>
  );
}
