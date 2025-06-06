export function check(ok, message) {
  if (!ok) throw Object.assign(new Error(message), { status: 400 });
}
export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export const fy = (date) =>
  Number(date.slice(0, 4)) - (date.slice(5, 7) < "04" ? 1 : 0);
export const validDate = (d) =>
  typeof d === "string" &&
  /^20\d\d-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
