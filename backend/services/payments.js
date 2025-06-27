import { money, check } from "../../shared/math.js";
export function allocate(values, kind, party, amount, history, due) {
  const applied = {};
  for (const [key, value] of Object.entries(values || {})) {
    const part = money(value);
    if (!part) continue;
    check(
      history.some(
        (v) => v.number === key && v.kind === kind && v.party === party,
      ) &&
        part <= due[key] &&
        part <= amount,
      "Allocation exceeds balance or invoice is invalid",
    );
    amount -= part;
    applied[key] = part;
  }
  return applied;
}
