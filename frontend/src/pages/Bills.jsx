import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Filter, ReceiptText } from "lucide-react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { getBills } from "../api/bills.js";
import { getUsers } from "../api/users.js";
import DataTable from "../components/DataTable.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Pagination from "../components/Pagination.jsx";
import { useAuthStore } from "../contexts/authStore.js";
import { formatCurrency } from "../utils/currency.js";
import { formatDateTime } from "../utils/date.js";

function StatusBadge({ status }) {
  const isVoid = status === "VOID";
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${isVoid ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>
      {isVoid ? "Void" : "Completed"}
    </span>
  );
}

function PaymentBadge({ status }) {
  const styles = {
    PAID: "bg-emerald-100 text-emerald-700",
    UNPAID: "bg-red-100 text-red-700",
    PARTIALLY_PAID: "bg-orange-100 text-orange-700",
  };
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${styles[status] ?? "bg-slate-100 text-slate-700"}`}>{status?.replaceAll("_", " ")}</span>;
}

function Bills() {
  const navigate = useNavigate();
  const isAdmin = useAuthStore((state) => state.user?.role === "ADMIN");
  const [bills, setBills] = useState([]);
  const [associates, setAssociates] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [associateId, setAssociateId] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!isAdmin) return;
    getUsers()
      .then((data) => setAssociates(data.filter((user) => user.role === "ASSOCIATE")))
      .catch(() => toast.error("Unable to load associates"));
  }, [isAdmin]);

  const loadBills = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getBills({
        from: from || undefined,
        to: to || undefined,
        associate_id: isAdmin && associateId ? associateId : undefined,
        payment_status: paymentStatus || undefined,
        page,
        limit: 20,
      });
      setBills(result.data);
      setMeta(result.meta);
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to load bills");
    } finally {
      setLoading(false);
    }
  }, [associateId, from, isAdmin, page, paymentStatus, to]);

  useEffect(() => {
    void loadBills();
  }, [loadBills]);

  const columns = useMemo(() => {
    const result = [
      { key: "bill_number", header: "Bill #", render: (bill) => <span className="font-semibold text-slate-950">{bill.bill_number}</span> },
      { key: "created_at", header: "Date", render: (bill) => formatDateTime(bill.created_at) },
    ];
    if (isAdmin) result.push({ key: "associate", header: "Associate", render: (bill) => bill.associate_full_name || bill.associate_username || "—" });
    result.push(
      { key: "customer", header: "Customer", render: (bill) => bill.customer_name || "Walk-in customer" },
      { key: "items", header: "Items", render: (bill) => bill.items?.reduce((sum, item) => sum + Number(item.quantity), 0) ?? 0 },
      { key: "total", header: "Total", render: (bill) => <span className="font-bold text-slate-950">{formatCurrency(Number(bill.total_amount))}</span> },
      { key: "payment", header: "Payment", render: (bill) => <PaymentBadge status={bill.payment_status} /> },
      { key: "status", header: "Status", render: (bill) => <StatusBadge status={bill.status} /> },
    );
    return result;
  }, [isAdmin]);

  const resetFilters = () => {
    setFrom("");
    setTo("");
    setAssociateId("");
    setPaymentStatus("");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader title={isAdmin ? "Bills" : "My Bills"} description={isAdmin ? "Review every completed and voided sale." : "Review sales completed under your account."} />
      <section className="card">
        <div className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900"><Filter className="h-4 w-4 text-orange-600" /> Filter sales</div>
        <div className={`grid gap-3 ${isAdmin ? "xl:grid-cols-[1fr_1fr_1.3fr_1fr_auto]" : "sm:grid-cols-[1fr_1fr_1fr_auto]"}`}>
          <label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">From</span><div className="relative"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input pl-9" type="date" value={from} max={to || undefined} onChange={(event) => { setFrom(event.target.value); setPage(1); }} /></div></label>
          <label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">To</span><div className="relative"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input pl-9" type="date" value={to} min={from || undefined} onChange={(event) => { setTo(event.target.value); setPage(1); }} /></div></label>
          {isAdmin && <label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Associate</span><select className="input" value={associateId} onChange={(event) => { setAssociateId(event.target.value); setPage(1); }}><option value="">All associates</option>{associates.map((associate) => <option key={associate.id} value={associate.id}>{associate.full_name} (@{associate.username})</option>)}</select></label>}
          <label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Payment</span><select className="input" value={paymentStatus} onChange={(event) => { setPaymentStatus(event.target.value); setPage(1); }}><option value="">All payment statuses</option><option value="PAID">Paid</option><option value="UNPAID">Unpaid</option><option value="PARTIALLY_PAID">Partially paid</option></select></label>
          <button type="button" className="btn self-end" onClick={resetFilters}>Clear</button>
        </div>
      </section>
      <section className="card overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div className="flex items-center gap-2"><ReceiptText className="h-5 w-5 text-orange-600" /><h3 className="font-bold text-slate-950">Sales history</h3></div><span className="text-sm text-slate-500">{meta.total} bill{meta.total === 1 ? "" : "s"}</span></div>
        <DataTable columns={columns} data={bills} loading={loading} emptyMessage="No bills match these filters." onRowClick={(bill) => navigate(`/bills/${bill.id}`)} />
        <Pagination page={meta.page} limit={meta.limit} total={meta.total} onPageChange={setPage} />
      </section>
    </div>
  );
}

export default Bills;
