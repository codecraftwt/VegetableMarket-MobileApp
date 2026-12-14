// Unit / price helpers for products from GET /vegetables.
//
// A product is priced per unit (`price_per_kg` = MRP per unit, `discount_price` = selling price per unit)
// and sold in steps (`unit.step` / `sell_step`, e.g. 0.5 dozen). The API's `unit` object carries the
// display bits: label, step_label ("½ dozen (6 pcs)"), step_price, note ("1 dozen = 12 pcs").

const FRACTIONS = { 0.25: '¼', 0.5: '½', 0.75: '¾' };

const toNumber = value => {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
};

// ₹60, ₹62.50
export const formatMoney = value => {
  const n = toNumber(value);
  return `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;
};

// 0.5 → "½", 1.5 → "1½", 2 → "2", 0.3 → "0.3"
export const formatAmount = qty => {
  const n = Math.round(toNumber(qty) * 100) / 100;
  const whole = Math.floor(n);
  const frac = Math.round((n - whole) * 100) / 100;
  if (frac === 0) return String(whole);
  if (FRACTIONS[frac]) return `${whole || ''}${FRACTIONS[frac]}`;
  return String(n);
};

export const getUnitInfo = item => {
  const unit = item?.unit || {};
  const step = toNumber(unit.step ?? item?.sell_step) || 1;
  const min = toNumber(unit.min) || step;
  const label = unit.label || item?.unit_type || 'kg';

  // Sub-unit, e.g. 1 dozen = 12 pcs: from unit_note_value / unit_note_unit,
  // else read from the unit.note text ("1 dozen = 12 pcs") when only the unit object is sent (cart items)
  const noteMatch = typeof unit.note === 'string' ? unit.note.match(/[=≈~]\s*([\d.]+)\s*([^\s)]+)/) : null;
  const subValue = toNumber(item?.unit_note_value) || (noteMatch ? toNumber(noteMatch[1]) : 0);
  const subUnit = item?.unit_note_unit || (noteMatch ? noteMatch[2] : '');
  const approx = !!item?.unit_note_approx;
  const note = unit.note || (subValue && subUnit ? `1 ${label} ${approx ? '≈' : '='} ${subValue} ${subUnit}` : null);

  const mrp = toNumber(item?.price_per_kg);
  const discount = toNumber(item?.discount_price);
  const hasDiscount = discount > 0 && discount < mrp;
  const price = hasDiscount ? discount : mrp; // selling price per unit

  return {
    label,
    step,
    min,
    note,
    subValue,
    subUnit,
    approx,
    price,
    mrp: hasDiscount ? mrp : null,
    savePerUnit: hasDiscount ? mrp - discount : 0,
    stepPrice: toNumber(unit.step_price) || price * step,
    stepMrp: hasDiscount ? mrp * step : null,
    stepLabel: unit.step_label || formatQuantity(step, { label, subValue, subUnit, approx }),
    available: toNumber(item?.quantity_available),
  };
};

// "½ dozen (6 pcs)", "1½ dozen (18 pcs)", "2 kg"
export function formatQuantity(qty, info) {
  const base = `${formatAmount(qty)} ${info.label}`;
  if (!info.subValue || !info.subUnit) return base;
  const sub = Math.round(toNumber(qty) * info.subValue * 100) / 100;
  return `${base} (${info.approx ? '~' : ''}${sub} ${info.subUnit})`;
}

// Keep a quantity on the step grid and within [min, available]
export const clampQuantity = (qty, info) => {
  const stepped = Math.round(toNumber(qty) / info.step) * info.step;
  const rounded = Math.round(stepped * 100) / 100;
  const max = info.available > 0 ? info.available : Infinity;
  return Math.min(Math.max(rounded, info.min), max);
};

// Cart / order items don't carry the unit details (unit.step, sell_step, unit.note, discount_price…).
// Fill them from the product in GET /vegetables (matched by vegetable_id) so steps, "(18 pcs)" and MRP show.
const PRODUCT_FIELDS = [
  'price_per_kg',
  'discount_price',
  'unit',
  'unit_type',
  'sell_step',
  'unit_note_value',
  'unit_note_unit',
  'unit_note_approx',
  'quantity_available',
  'images',
];
export const withProductInfo = (item, vegetables = []) => {
  const base = { ...(item?.vegetable || {}), ...item };
  const id = item?.vegetable_id ?? item?.vegetable?.id;
  const product = id != null ? vegetables.find(v => v.id === id) : null;
  if (!product) return base;
  const extra = {};
  PRODUCT_FIELDS.forEach(key => {
    if (product[key] !== undefined && product[key] !== null) extra[key] = product[key];
  });
  return { ...base, ...extra };
};
