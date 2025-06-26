import { check, sum } from "../../shared/math.js";
export function entry() {
  const journal = [];
  function post(account, amount, party = "") {
    check(Number.isSafeInteger(amount), "Invalid journal amount");
    if (amount)
      journal.push({
        account,
        party,
        debit: Math.max(amount, 0),
        credit: Math.max(-amount, 0),
      });
  }
  function finish() {
    check(
      sum(journal, "debit") === sum(journal, "credit") &&
        Number.isSafeInteger(sum(journal, "debit")),
      "Unbalanced entry",
    );
    return journal;
  }
  return { journal, post, finish };
}
