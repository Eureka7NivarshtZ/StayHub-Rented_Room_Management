const p = (n) => String(n).padStart(2, "0");
const fmt = (d) => `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
const parse = (s) => new Date(`${s}T00:00:00Z`);

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function addDays(s, n) {
  const d = parse(s);
  d.setUTCDate(d.getUTCDate() + n);
  return fmt(d);
}
export const round2 = (x) => Math.round((Number(x) + Number.EPSILON) * 100) / 100;
