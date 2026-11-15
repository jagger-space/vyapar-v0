import { useEffect, useMemo, useState } from "react";
import { CalendarDays, PackageSearch } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getInventoryInsights,
  getProfitLossInsights,
  getSalesInsights,
} from "../api/insights.js";
import EmptyState from "../components/EmptyState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import useCurrency from "../hooks/useCurrency.js";

const COLORS = ["#ff8c1a", "#1017b8", "#ff9c70", "#10b981", "#f43f5e", "#64748b", "#090d73"];
const number = (value) => Number(value) || 0;
const compactNumber = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

const dateKey = (date) => date.toISOString().slice(0, 10);

function defaultRange() {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 29);
  return { from: dateKey(from), to: dateKey(to) };
}

function rowsFrom(payload, keys) {
  if (Array.isArray(payload)) return payload;
  for (const key of keys) if (Array.isArray(payload?.[key])) return payload[key];
  return Array.isArray(payload?.data) ? payload.data : [];
}

function normalizeSales(payload) {
  return rowsFrom(payload, ["series", "buckets", "sales"]).map((row) => {
    const revenue = number(row.revenue ?? row.total_revenue ?? row.sales);
    const bills = number(row.bills ?? row.bill_count ?? row.total_bills);
    return {
      label: row.label ?? row.bucket ?? row.date ?? row.period ?? row.month ?? row.year,
      revenue,
      bills,
      average: number(row.average_bill ?? row.avg_bill_value) || (bills ? revenue / bills : 0),
    };
  });
}

function normalizeProfitLoss(payload) {
  return rowsFrom(payload, ["series", "buckets", "profit_loss", "profitLoss"]).map((row) => {
    const revenue = number(row.revenue ?? row.total_revenue);
    const cost = number(row.cost ?? row.total_cost ?? row.cogs);
    const profit = number(row.profit ?? row.gross_profit) || revenue - cost;
    return {
      label: row.label ?? row.bucket ?? row.date ?? row.period ?? row.month ?? row.year,
      revenue,
      cost,
      profit,
      margin: number(row.margin ?? row.margin_percent ?? row.profit_margin) || (revenue ? (profit / revenue) * 100 : 0),
    };
  });
}

function normalizeInventory(payload) {
  const values = rowsFrom(payload, ["stock_value_by_category", "category_values", "categories"]).map((row) => ({
    name: row.name ?? row.category_name ?? row.category ?? "Uncategorized",
    value: number(row.value ?? row.stock_value ?? row.inventory_value),
  }));
  const lowStock = rowsFrom(payload?.low_stock ?? payload?.low_stock_products ?? [], []).map((row) => ({
    id: row.id ?? row.product_id ?? row.sku,
    sku: row.sku ?? "—",
    name: row.name ?? row.product_name ?? "Product",
    category: row.category_name ?? row.category ?? "Uncategorized",
    stock: number(row.stock_qty ?? row.stock),
    reorder: number(row.reorder_level),
  }));
  return { values, lowStock };
}

function Skeleton({ className = "h-20" }) {
  return <div className={`animate-pulse rounded-2xl bg-slate-200 ${className}`} />;
}

function ChartCard({ title, subtitle, children }) {
  return <section className="card min-w-0 p-0"><header className="border-b border-slate-200 px-5 py-4"><h3 className="font-bold text-slate-950">{title}</h3>{subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}</header>{children}</section>;
}

function Insights() {
  const currency = useCurrency();
  const initialRange = useMemo(defaultRange, []);
  const [tab, setTab] = useState("sales");
  const [granularity, setGranularity] = useState("daily");
  const [from, setFrom] = useState(initialRange.from);
  const [to, setTo] = useState(initialRange.to);
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setPayload(null);
    const params = { granularity, from, to };
    const request = tab === "sales" ? getSalesInsights(params) : tab === "profit" ? getProfitLossInsights(params) : getInventoryInsights({ from, to });
    request
      .then((result) => { if (active) setPayload(result); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.error?.message ?? "This report could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [from, granularity, tab, to]);

  const sales = useMemo(() => normalizeSales(payload), [payload]);
  const profitLoss = useMemo(() => normalizeProfitLoss(payload), [payload]);
  const inventory = useMemo(() => normalizeInventory(payload), [payload]);

  const salesTotals = useMemo(() => sales.reduce((totals, row) => ({ revenue: totals.revenue + row.revenue, bills: totals.bills + row.bills }), { revenue: 0, bills: 0 }), [sales]);
  const profitTotals = useMemo(() => profitLoss.reduce((totals, row) => ({ revenue: totals.revenue + row.revenue, cost: totals.cost + row.cost, profit: totals.profit + row.profit }), { revenue: 0, cost: 0, profit: 0 }), [profitLoss]);
  const margin = profitTotals.revenue ? (profitTotals.profit / profitTotals.revenue) * 100 : 0;
  const inventoryTotal = inventory.values.reduce((sum, row) => sum + row.value, 0);

  const granularityOptions = [
    { value: "daily", label: "Daily" },
    { value: "monthly", label: "Monthly" },
    { value: "yearly", label: "Yearly" },
  ];
  const tabs = [
    { value: "sales", label: "Sales" },
    { value: "profit", label: "Profit & Loss" },
    { value: "inventory", label: "Inventory" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Insights" description="Explore sales, profitability, and inventory health." />

      <section className="card space-y-4">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Granularity</span>
            <div className="inline-flex rounded-xl bg-slate-100 p-1" role="group" aria-label="Report granularity">
              {granularityOptions.map((option) => <button key={option.value} type="button" className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${granularity === option.value ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-800"}`} onClick={() => setGranularity(option.value)}>{option.label}</button>)}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label><span className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">From</span><div className="relative"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input min-w-52 pl-9" type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} /></div></label>
            <label><span className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">To</span><div className="relative"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input min-w-52 pl-9" type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} /></div></label>
          </div>
        </div>
      </section>

      <div className="border-b border-slate-200">
        <nav className="flex gap-6 overflow-x-auto" aria-label="Insight reports">
          {tabs.map((item) => <button key={item.value} type="button" className={`whitespace-nowrap border-b-2 px-1 pb-3 text-sm font-bold transition ${tab === item.value ? "border-orange-500 text-[#1017b8]" : "border-transparent text-slate-500 hover:text-slate-800"}`} onClick={() => setTab(item.value)}>{item.label}</button>)}
        </nav>
      </div>

      {tab === "sales" && (
        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-2">
            <article className="card"><p className="text-sm font-semibold text-slate-500">Revenue in range</p><p className="mt-3 text-3xl font-black text-slate-950">{loading ? "—" : currency(salesTotals.revenue)}</p></article>
            <article className="card"><p className="text-sm font-semibold text-slate-500">Bills in range</p><p className="mt-3 text-3xl font-black text-slate-950">{loading ? "—" : salesTotals.bills.toLocaleString("en-IN")}</p></article>
          </section>
          <ChartCard title="Sales revenue" subtitle={`${granularityOptions.find((item) => item.value === granularity)?.label} revenue buckets`}>
            <div className="h-[380px] p-4 sm:p-5">{loading ? <Skeleton className="h-full" /> : error || sales.length === 0 ? <EmptyState error={error} /> : <ResponsiveContainer width="100%" height="100%"><BarChart data={sales} margin={{ top: 10, right: 12, left: 0, bottom: 0 }} accessibilityLayer><CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} /><XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={20} /><YAxis tickFormatter={(value) => compactNumber.format(value)} tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} width={50} /><Tooltip formatter={(value) => [currency(value), "Revenue"]} contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0" }} /><Bar dataKey="revenue" fill="#ff8c1a" radius={[8, 8, 0, 0]} maxBarSize={48} /></BarChart></ResponsiveContainer>}</div>
          </ChartCard>
          <section className="card overflow-hidden p-0"><header className="border-b border-slate-200 px-5 py-4"><h3 className="font-bold text-slate-950">Sales breakdown</h3></header>{loading ? <div className="space-y-3 p-5">{Array.from({ length: 5 }, (_, index) => <Skeleton className="h-10" key={index} />)}</div> : error || sales.length === 0 ? <EmptyState error={error} /> : <div className="overflow-x-auto"><table className="table"><thead><tr><th>Period</th><th className="text-right">Bills</th><th className="text-right">Average bill</th><th className="text-right">Revenue</th></tr></thead><tbody>{sales.map((row) => <tr key={row.label}><td className="font-semibold text-slate-950">{row.label}</td><td className="text-right">{row.bills}</td><td className="text-right">{currency(row.average)}</td><td className="text-right font-bold">{currency(row.revenue)}</td></tr>)}</tbody></table></div>}</section>
        </div>
      )}

      {tab === "profit" && (
        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[{ label: "Revenue", value: currency(profitTotals.revenue), tone: "text-emerald-700" }, { label: "Cost", value: currency(profitTotals.cost), tone: "text-rose-700" }, { label: "Gross profit", value: currency(profitTotals.profit), tone: "text-[#1017b8]" }, { label: "Margin", value: `${margin.toFixed(1)}%`, tone: "text-orange-700" }].map((item) => <article key={item.label} className="card"><p className="text-sm font-semibold text-slate-500">{item.label}</p><p className={`mt-3 text-2xl font-black ${item.tone}`}>{loading ? "—" : item.value}</p></article>)}
          </section>
          <ChartCard title="Profit & Loss" subtitle="Revenue, cost, gross profit, and margin by period">
            <div className="h-[440px] p-4 sm:p-5">{loading ? <Skeleton className="h-full" /> : error || profitLoss.length === 0 ? <EmptyState error={error} /> : <ResponsiveContainer width="100%" height="100%"><ComposedChart data={profitLoss} margin={{ top: 16, right: 8, left: 0, bottom: 0 }} accessibilityLayer><CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} /><XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={20} /><YAxis yAxisId="money" tickFormatter={(value) => compactNumber.format(value)} tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} width={50} /><YAxis yAxisId="margin" orientation="right" tickFormatter={(value) => `${value}%`} tick={{ fill: "#ff8c1a", fontSize: 11 }} tickLine={false} axisLine={false} width={44} /><Tooltip formatter={(value, name) => [name === "margin" ? `${number(value).toFixed(1)}%` : currency(value), name === "margin" ? "Margin" : name.charAt(0).toUpperCase() + name.slice(1)]} contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0" }} /><Legend /><Bar yAxisId="money" dataKey="revenue" fill="#10b981" radius={[5, 5, 0, 0]} maxBarSize={28} /><Bar yAxisId="money" dataKey="cost" fill="#f43f5e" radius={[5, 5, 0, 0]} maxBarSize={28} /><Bar yAxisId="money" dataKey="profit" fill="#1017b8" radius={[5, 5, 0, 0]} maxBarSize={28} /><Line yAxisId="margin" type="monotone" dataKey="margin" stroke="#ff8c1a" strokeWidth={3} dot={{ r: 3 }} /></ComposedChart></ResponsiveContainer>}</div>
          </ChartCard>
        </div>
      )}

      {tab === "inventory" && (
        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
          <ChartCard title="Stock value by category" subtitle={`Total inventory value: ${currency(inventoryTotal)}`}>
            <div className="h-[430px] p-4 sm:p-5">{loading ? <Skeleton className="h-full" /> : error || inventory.values.length === 0 ? <EmptyState error={error} /> : <ResponsiveContainer width="100%" height="100%"><PieChart accessibilityLayer><Pie data={inventory.values} dataKey="value" nameKey="name" innerRadius="48%" outerRadius="74%" paddingAngle={2}>{inventory.values.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />)}</Pie><Tooltip formatter={(value) => [currency(value), "Stock value"]} contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0" }} /><Legend verticalAlign="bottom" iconType="circle" /></PieChart></ResponsiveContainer>}</div>
          </ChartCard>
          <section className="card min-w-0 overflow-hidden p-0"><header className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h3 className="font-bold text-slate-950">Low stock products</h3><p className="mt-1 text-xs text-slate-500">Items requiring replenishment</p></div><PackageSearch className="h-5 w-5 text-red-600" /></header>{loading ? <div className="space-y-3 p-5">{Array.from({ length: 5 }, (_, index) => <Skeleton className="h-11" key={index} />)}</div> : error || inventory.lowStock.length === 0 ? <EmptyState error={error} title="No low-stock products" /> : <div className="max-h-[430px] overflow-auto"><table className="table min-w-[620px]"><thead><tr><th>SKU</th><th>Product</th><th>Category</th><th className="text-right">Stock</th><th className="text-right">Reorder</th></tr></thead><tbody>{inventory.lowStock.map((row) => <tr key={row.id}><td className="font-mono text-xs font-semibold">{row.sku}</td><td className="font-semibold text-slate-950">{row.name}</td><td>{row.category}</td><td className="text-right"><span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">{row.stock}</span></td><td className="text-right">{row.reorder}</td></tr>)}</tbody></table></div>}</section>
        </div>
      )}
    </div>
  );
}

export default Insights;
