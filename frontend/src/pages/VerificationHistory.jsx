import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, History, Search, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { getBillVerificationHistory } from "../api/bills.js";
import DataTable from "../components/DataTable.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Pagination from "../components/Pagination.jsx";
import { formatCurrency } from "../utils/currency.js";
import { formatDetailedDateTime } from "../utils/date.js";

function VerificationHistory() {
  const navigate = useNavigate();
  const [history, setHistory] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getBillVerificationHistory({
        search: search || undefined,
        from: from || undefined,
        to: to || undefined,
        page,
        limit: 20,
      });
      setHistory(result.data);
      setMeta(result.meta);
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to load verification history");
    } finally {
      setLoading(false);
    }
  }, [from, page, search, to]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const columns = useMemo(() => [
    {
      key: "verified_at",
      header: "Verified date and time",
      render: (entry) => <span className="whitespace-nowrap font-semibold text-slate-900">{formatDetailedDateTime(entry.verified_at)}</span>,
    },
    {
      key: "bill_number",
      header: "Bill #",
      render: (entry) => <span className="font-mono font-bold text-[#1017b8]">{entry.bill_number}</span>,
    },
    {
      key: "scan_number",
      header: "Verification",
      render: (entry) => <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-black ${entry.scan_number === 1 ? "bg-emerald-100 text-emerald-700" : "bg-orange-100 text-orange-800"}`}>{entry.scan_number === 1 ? "First scan" : `Repeat #${entry.scan_number}`}</span>,
    },
    {
      key: "verifier",
      header: "Verified by",
      render: (entry) => <div><p className="font-bold text-slate-900">{entry.verifier_full_name}</p><p className="mt-0.5 text-xs text-slate-500">{entry.verifier_username ? `@${entry.verifier_username}` : "Account deleted"} · {entry.verifier_role}</p></div>,
    },
    {
      key: "total",
      header: "Bill total",
      render: (entry) => <span className="font-bold text-slate-900">{formatCurrency(Number(entry.total_amount))}</span>,
    },
    {
      key: "status",
      header: "Bill status",
      render: (entry) => <div className="space-y-1"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${entry.bill_status === "VOID" ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>{entry.bill_status}</span><p className="text-[11px] font-semibold text-slate-500">{entry.payment_status.replaceAll("_", " ")}</p></div>,
    },
  ], []);

  const applyFilters = (event) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setFrom("");
    setTo("");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Verification History" description="Administrator audit trail of every successful signed-bill verification, including repeat scans." />

      <section className="grid gap-4 sm:grid-cols-2">
        <article className="card flex items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-100 text-[#1017b8]"><ShieldCheck className="h-6 w-6" /></span><div><p className="text-sm font-semibold text-slate-500">Matching verification events</p><p className="mt-1 text-2xl font-black text-slate-950">{meta.total}</p></div></article>
        <article className="card flex items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-100 text-orange-700"><History className="h-6 w-6" /></span><div><p className="text-sm font-semibold text-slate-500">Audit detail</p><p className="mt-1 text-sm font-bold text-slate-900">Timestamp includes seconds and timezone</p></div></article>
      </section>

      <section className="card">
        <form className="grid gap-3 lg:grid-cols-[minmax(260px,1.5fr)_1fr_1fr_auto_auto]" onSubmit={applyFilters}>
          <label className="block"><span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">Bill or verifier</span><div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input pl-9" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Bill #, name, or username" /></div></label>
          <label className="block"><span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">From</span><div className="relative"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input pl-9" type="date" value={from} max={to || undefined} onChange={(event) => { setFrom(event.target.value); setPage(1); }} /></div></label>
          <label className="block"><span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">To</span><div className="relative"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input pl-9" type="date" value={to} min={from || undefined} onChange={(event) => { setTo(event.target.value); setPage(1); }} /></div></label>
          <button className="btn btn-primary self-end" type="submit">Search</button>
          <button className="btn self-end" type="button" onClick={clearFilters}>Clear</button>
        </form>
      </section>

      <section className="card overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-orange-100 px-5 py-4"><div className="flex items-center gap-2"><History className="h-5 w-5 text-orange-600" /><h2 className="font-black text-slate-950">Signed bill verification log</h2></div><span className="text-sm text-slate-500">Newest first</span></div>
        <DataTable columns={columns} data={history} loading={loading} emptyMessage="No bill verifications match these filters." onRowClick={(entry) => navigate(`/bills/${entry.bill_id}`)} />
        <Pagination page={meta.page} limit={meta.limit} total={meta.total} onPageChange={setPage} />
      </section>
    </div>
  );
}

export default VerificationHistory;
