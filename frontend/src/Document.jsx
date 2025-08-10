import React from "react";
import { Printer } from "lucide-react";
import { rupee, Table, Field } from "./ui";
import {
  payment,
  invoice,
  note,
  customerSide,
  today,
  sum,
  fy,
} from "../../shared/math";
const small =
  "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen".split(
    " ",
  );
function words(n) {
  if (n < 20) return small[n];
  for (const [factor, name] of [
    [10000000, "Crore"],
    [100000, "Lakh"],
    [1000, "Thousand"],
    [100, "Hundred"],
    [10, ""],
  ]) {
    if (n >= factor)
      return (
        (factor === 10
          ? "  Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety".split(
              " ",
            )[Math.floor(n / 10)]
          : words(Math.floor(n / factor)) + " " + name) +
        (n % factor ? " " + words(n % factor) : "")
      );
  }
}
export function Document({ voucher: v, db, book, edit, save }) {
  const d = v.data,
    p = d.business || db.profile,
    c = d.contact,
    closed = book.cancelled.has(v.number);
  const due = book.due[v.number];
  const [allocations, assign] = React.useState({});
  const linked = db.vouchers.filter(
    (x) =>
      x.kind === "Allocation" &&
      x.data.source === v.number &&
      !book.cancelled.has(x.number),
  );
  const available =
    !closed && (payment(v.kind) || note(v.kind))
      ? v.total -
        [v, ...linked]
          .flatMap((x) => Object.values(x.data.applied || {}))
          .reduce((a, b) => a + b, 0)
      : 0;
  const postingDate =
    +db.profile.year === fy(today())
      ? today()
      : +db.profile.year + 1 + "-03-31";
  const draft = v.kind === "Draft",
    convert = draft && !db.vouchers.some((x) => x.data.fromDraft === v.number);
  const title =
    {
      Sales: p.gst === "Registered" ? "Tax invoice" : "Sales invoice",
      Purchases: "Purchase record",
      Receipts: "Payment receipt",
      Payments: "Payment voucher",
      "Credit Notes": "Credit note",
      "Debit Notes": "Debit note",
    }[v.kind] || v.kind;
  return (
    <>
      <div className="document">
        <header>
          {p.logo && <img src={p.logo} />}
          <div>
            <h2>{p.legal || p.name}</h2>
            {p.address}
            <br />
            {[p.phone, p.email].filter(Boolean).join(" · ")}
            <br />
            {p.gstin && "GSTIN " + p.gstin}
          </div>
          <i />
          <div>
            <h2>
              {closed ? "Cancelled · " : ""}
              {title}
            </h2>
            {v.number} · {v.date}
            <br />
            {d.due && "Due " + d.due}
          </div>
        </header>
        <p>
          {c && (
            <>
              <b>{c.business || c.name}</b> {c.phone && " · " + c.phone} ·{" "}
              {c.gstin || "Unregistered"}
              <br />
              {d.billing || c.billing}{" "}
              {d.shipping && " / Ship to " + d.shipping}
            </>
          )}
          {d.vendor} {d.place && " · Place of supply " + d.place}
        </p>
        <p>
          {d.supplierInvoice} {d.reference} {d.source}
        </p>
        {d.items && (
          <table>
            <thead>
              <tr>
                {[
                  "Item",
                  "HSN",
                  "Qty",
                  "Rate",
                  "Discount",
                  "Base",
                  "GST",
                  "Tax",
                  "Total",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.items.map((r, i) => (
                <tr key={i}>
                  <td>
                    {r.name}
                    <br />
                    {r.description}
                  </td>
                  <td>{r.hsn}</td>
                  <td>
                    {r.qty} {r.unit}
                  </td>
                  <td>{rupee(Math.round(+r.price * 100))}</td>
                  <td>{rupee(r.discountValue)}</td>
                  <td>{rupee(r.base)}</td>
                  <td>{r.exempt ? "Exempt" : (r.tax || 0) + "%"}</td>
                  <td>{rupee(r.taxValue)}</td>
                  <td>{rupee(r.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="summary">
          {Object.entries({
            base: "Base",
            cgst: "CGST",
            sgst: "SGST",
            igst: "IGST",
            rounding: "Round off",
            total: "Total",
            paid: "At entry",
            due: "Now due",
          }).map(([k, l]) => {
            const value = k === "total" ? v.total : k === "due" ? due : d[k];
            return (
              value != null && (
                <span key={k}>
                  {l}
                  <b>{rupee(value)}</b>
                </span>
              )
            );
          })}
        </div>
        <b>
          Rupees {words(Math.floor(v.total / 100))}
          {v.total % 100 ? " and " + words(v.total % 100) + " Paise" : ""} Only
        </b>
        <p>
          {(payment(v.kind) || d.paid > 0 || v.kind === "Expenses") &&
            [...new Set([d.method, d.account])].join(" · ")}{" "}
          {Object.entries(d.applied || {})
            .map(([k, x]) => k + " " + rupee(x))
            .join(", ")}
        </p>
        <p>{d.notes}</p>
        <p>{d.terms}</p>
        <div className="sign">Authorised signatory</div>
      </div>
      {available > 0 && (
        <section className="allocation">
          <h3>Available on account · {rupee(available)}</h3>
          <div className="fields">
            {db.vouchers
              .filter((x) => x.party === v.party && book.due[x.number] > 0)
              .map((x) => (
                <Field
                  key={x.number}
                  label={x.number + " · " + rupee(book.due[x.number])}
                  value={allocations[x.number]}
                  set={(amount) =>
                    assign({ ...allocations, [x.number]: amount })
                  }
                />
              ))}
          </div>
          {Object.values(allocations).some(Number) && (
            <button
              onClick={() =>
                save("Allocation", {
                  date: postingDate,
                  source: v.number,
                  allocations,
                })
              }
            >
              Apply credit
            </button>
          )}
        </section>
      )}
      {linked.map((x) => (
        <button
          key={x.number}
          onClick={() => {
            const notes = prompt("Reverse allocation? Enter reason");
            if (notes)
              save("Reversal", { source: x.number, date: postingDate, notes });
          }}
        >
          Undo {x.number} · {rupee(x.total)}
        </button>
      ))}
      <footer>
        <button onClick={() => window.print()}>
          <Printer />
          Print / Save PDF
        </button>
        {(invoice(v.kind) || convert) && (
          <button onClick={() => edit(draft ? "Sales" : v.kind, v)}>
            {draft ? "Finalise draft" : "Duplicate"}
          </button>
        )}
        {due > 0 && (
          <button
            className="primary"
            onClick={() =>
              edit(customerSide(v.kind) ? "Receipts" : "Payments", null, {
                party: v.party,
                amount: (due / 100).toFixed(2),
                allocations: { [v.number]: (due / 100).toFixed(2) },
              })
            }
          >
            Record payment
          </button>
        )}
        {!closed && !["Draft", "Opening", "Reversal"].includes(v.kind) && (
          <button
            className="danger"
            onClick={() => {
              const notes = prompt(
                "Reverse " + v.number + "? Enter a reason to confirm",
              );
              if (notes)
                save("Reversal", {
                  source: v.number,
                  date: postingDate,
                  notes,
                });
            }}
          >
            Reverse
          </button>
        )}
      </footer>
      <Table
        compact
        title="Journal"
        rows={v.journal.map((j) => ({
          Account: j.account,
          Debit: j.debit,
          Credit: j.credit,
        }))}
      />
    </>
  );
}
