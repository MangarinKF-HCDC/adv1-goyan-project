"use client";

import { useSearchParams } from "next/navigation";
import { amount, bookingPaymentDate, dateLabel, isInactiveBooking, todayInManila } from "./booking-model";
import { bookingListing, useDemoData } from "./store";
import { Empty, Modal, Panel } from "./ui";

const pageSize = 5;
const transactionStatuses = ["Paid", "Due at venue", "Awaiting confirmation"] as const;
type CustomerTransaction = {
  id: string; date: string; paymentDateRecorded: boolean; listing: string; service: string;
  subtotal: number; fee: number; method: string; status: typeof transactionStatuses[number];
};
const money = (record: CustomerTransaction) => record.subtotal + record.fee;
const total = (records: CustomerTransaction[]) => amount(records.reduce((sum, record) => sum + money(record), 0));

function Receipt({ record, open = false }: { record: CustomerTransaction; open?: boolean }) {
  return <Modal label="View receipt" title="Payment receipt" dialogClassName="account-booking-dialog account-receipt" initiallyOpen={open}>
    {(close) => <div className="demo-stack">
      <p>{record.listing} · {record.id}</p>
      <dl className="demo-facts"><div><dt>Booking ID</dt><dd>{record.id}</dd></div>
        <div><dt>{record.paymentDateRecorded ? "Payment date" : "Appointment date"}</dt><dd>{dateLabel(record.date)}</dd></div>
        <div><dt>Payment method</dt><dd>{record.method}</dd></div>
        <div><dt>{record.service}</dt><dd>{amount(record.subtotal)}</dd></div>
        <div><dt>Service fee</dt><dd>{amount(record.fee)}</dd></div>
        <div className="booking-total"><dt>Total paid</dt><dd>{amount(money(record))}</dd></div></dl>
      <div className="demo-actions"><button className="secondary-button" type="button" onClick={close}>Close</button>
        <a className="primary-button" href={"/api/receipts/" + encodeURIComponent(record.id)} download={record.id + ".pdf"}>Download PDF</a></div>
    </div>}
  </Modal>;
}

export function CustomerHistory() {
  const params = useSearchParams();
  const data = useDemoData();
  const bookings = data.bookings.filter((item) => item.ownerId === data.user?.id);
  const from = params.get("from") ?? "";
  const through = params.get("through") ?? "";
  const method = params.get("method") ?? "";
  const status = params.get("status") ?? "";
  const query = params.get("q") ?? "";
  const receipt = params.get("receipt");
  const history = bookings.filter((item) => item.payment === "paid" || !isInactiveBooking(item.status)).map((item): CustomerTransaction => ({
    id: item.id, date: item.payment === "paid" ? bookingPaymentDate(item) : item.date, paymentDateRecorded: Boolean(item.paymentRecordedAt),
    listing: item.listingName || bookingListing(data, item.listingId)?.name || "Service",
    service: item.serviceName ?? "Booking", subtotal: item.base, fee: item.fee,
    method: item.method, status: item.payment === "paid" ? "Paid" : item.status === "Booked" ? "Awaiting confirmation" : "Due at venue",
  })).sort((first, second) => second.date.localeCompare(first.date));
  const month = todayInManila().slice(0, 7);
  const monthly = history.filter((record) => record.date.startsWith(month));
  const monthlyBookings = bookings.filter((item) => !isInactiveBooking(item.status) && item.date.startsWith(month));
  const matching = history.filter((record) => (!from || record.date >= from) && (!through || record.date <= through) &&
    (!method || record.method === method) && (!status || record.status === status) &&
    record.id.toLowerCase().includes(query.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(matching.length / pageSize));
  const requested = Number(params.get("page"));
  const page = Number.isInteger(requested) && requested > 0 ? Math.min(requested, pages) : 1;
  const offset = (page - 1) * pageSize;
  const visible = matching.slice(offset, offset + pageSize);
  const deepReceipt = history.find((record) => record.id === receipt && record.status === "Paid" && !visible.includes(record));

  function update(key: string, value: string) {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    next.delete("receipt");
    window.history.replaceState(null, "", "/account/history" + (next.size ? "?" + next : ""));
  }

  return <div className="account-transactions demo-stack">
    <div className="account-transaction-metrics">
      {[
        ["Total spent this month", total(monthly.filter((record) => record.status === "Paid" && record.paymentDateRecorded)), "Based on recorded payment dates"],
        ["Bookings this month", String(monthlyBookings.length), "Reservations scheduled this month"],
        ["Due at venue", total(monthly.filter((record) => record.status === "Due at venue")), "Unpaid bookings this month"],
      ].map(([label, value, note]) => <Panel key={label}><p>{label}</p><strong>{value}</strong><small>{note}</small></Panel>)}
    </div>
    <Panel className="demo-stack account-history-panel">
      <div className="account-transaction-filters">
        <label className="demo-field">From<input type="date" value={from} max={through || undefined} onChange={(event) => update("from", event.target.value)} /></label>
        <label className="demo-field">Through<input type="date" value={through} min={from || undefined} onChange={(event) => update("through", event.target.value)} /></label>
        <label className="demo-field">Method<select value={method} onChange={(event) => update("method", event.target.value)}>
          <option value="">All methods</option>{[...new Set(history.map((record) => record.method))].map((value) => <option key={value}>{value}</option>)}
        </select></label>
        <label className="demo-field">Status<select value={status} onChange={(event) => update("status", event.target.value)}>
          <option value="">All statuses</option>{transactionStatuses.map((value) => <option key={value}>{value}</option>)}
        </select></label>
        <label className="demo-field">Search history<input type="search" value={query} maxLength={64} placeholder="Search by booking ID" onChange={(event) => update("q", event.target.value)} /></label>
      </div>
      {!visible.length ? <Empty title="No matching transactions"><p>Change the date, search, method or status filter.</p></Empty> :
        <div className="demo-table-scroll" tabIndex={0} aria-label="Payment history"><table className="demo-table">
          <thead><tr>{["Date", "Booking ID", "Service", "Method", "Amount", "Status", "Receipt"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{visible.map((record) => <tr key={record.id}>
            <td>{dateLabel(record.date)}<br /><small>{record.paymentDateRecorded ? "Payment" : "Appointment"}</small></td>
            <th scope="row">{record.id}</th><td>{record.listing}</td><td>{record.method}</td><td>{amount(money(record))}</td>
            <td><span className="status-pill" data-status={record.status}>{record.status}</span></td>
            <td>{record.status === "Paid" ? <Receipt record={record} open={receipt === record.id} /> : "—"}</td>
          </tr>)}</tbody>
        </table></div>}
      {deepReceipt && <div className="account-deep-receipt"><Receipt record={deepReceipt} open /></div>}
      <div className="account-history-page">
        <p role="status">{matching.length ? `Showing ${offset + 1}–${offset + visible.length} of ${matching.length} transactions` : "0 transactions"}</p>
        {pages > 1 && <nav className="demo-actions" aria-label="History pages">
          <button className="secondary-button" disabled={page === 1} onClick={() => update("page", String(page - 1))}>Previous</button>
          <button className="secondary-button" disabled={page === pages} onClick={() => update("page", String(page + 1))}>Next</button>
        </nav>}
      </div>
    </Panel>
  </div>;
}
