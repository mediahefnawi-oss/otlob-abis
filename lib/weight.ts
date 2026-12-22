/**
 * Weights as the catalogue writes them ("ربع كيلو"، "نص كيلو"، "كيلو"، "500 جرام").
 *
 * A shop that sells by the kilo lists its unit and its price; the customer may type any
 * weight, and it is turned into a whole number of those units. Nothing is invented: the
 * price always comes from the shop's own unit price.
 */

const KG: { [k: string]: number } = {
  'ربع': 0.25, 'ربع كيلو': 0.25, 'ربع كجم': 0.25,
  'نص': 0.5, 'نصف': 0.5, 'نص كيلو': 0.5, 'نصف كيلو': 0.5, 'نص كجم': 0.5,
  'كيلو': 1, 'كجم': 1, 'كيلو جرام': 1, 'كيلوجرام': 1,
};

/** How many kilos one unit of this label is, or null when the label is not a weight. */
export function kgOfLabel(label: string): number | null {
  const s = String(label || '').trim().replace(/\s+/g, ' ');
  if (!s) return null;
  if (KG[s] != null) return KG[s];
  const grams = s.match(/^(\d{1,4})\s*(جرام|جم|غرام)$/);
  if (grams) return Number(grams[1]) / 1000;
  const kilos = s.match(/^(\d+(?:\.\d+)?)\s*(كيلو|كجم|كيلو جرام)$/);
  if (kilos) return Number(kilos[1]);
  return null;
}

/** Is this product one of the "by the kilo" ones? */
export function isWeightProduct(sizes?: { label: string }[] | null): boolean {
  return !!sizes?.length && sizes.every((z) => kgOfLabel(z.label) != null);
}

/** The smallest unit the shop sells, which is what a typed weight is counted in. */
export function weightUnit(sizes: { label: string; price?: number | null }[]): { label: string; kg: number; price: number | null } | null {
  let best: { label: string; kg: number; price: number | null } | null = null;
  for (const z of sizes) {
    const kg = kgOfLabel(z.label);
    if (kg == null) return null;
    if (!best || kg < best.kg) best = { label: z.label, kg, price: z.price == null ? null : Number(z.price) };
  }
  return best;
}

/** "0.75 كجم" → 3 units of "ربع كيلو". Null when the weight is not a whole number of units. */
export function unitsForWeight(sizes: { label: string; price?: number | null }[], kgRaw: string): { label: string; count: number; kg: number; price: number | null } | null {
  const unit = weightUnit(sizes);
  if (!unit) return null;
  const kg = Number(String(kgRaw).replace(',', '.').trim());
  if (!Number.isFinite(kg) || kg <= 0) return null;
  const count = Math.round((kg / unit.kg) * 1000) / 1000;
  if (Math.abs(count - Math.round(count)) > 0.001) return null;
  const n = Math.round(count);
  if (n < 1 || n > 50) return null;
  return { label: unit.label, count: n, kg: Math.round(n * unit.kg * 1000) / 1000, price: unit.price };
}
