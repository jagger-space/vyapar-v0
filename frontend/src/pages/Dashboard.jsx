import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  IndianRupee,
  PackageSearch,
  ReceiptText,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getDashboardInsights,
  getInventoryInsights,
  getSalesInsights,
} from "../api/insights.js";
import EmptyState from "../components/EmptyState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import useCurrency from "../hooks/useCurrency.js";

const number = (value) => Number(value) || 0;
const compactNumber = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

const dateKey = (date) => date.toISOString().slice(0, 10);

function getLast30Days() {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 29);
  return { from: dateKey(from), to: dateKey(to) };
}

function normalizeSeries(payload) {
  const rows = payload?.data ?? payload?.series ?? payload?.buckets ?? payload?.sales ?? (Array.isArray(payload) ? payload : []);
  return rows.map((row) => ({
    label: row.label ?? row.bucket ?? row.date ?? row.period ?? row.day,
    revenue: number(row.revenue ?? row.total_revenue ?? row.sales),
  }));
}

function normalizeProducts(payload) {
  const rows = payload?.top_products ?? payload?.topProducts ?? [];
  return rows.slice(0, 5).map((row) => ({
    name: row.name ?? row.product_name ?? row.product_name_snapshot ?? "Product",
    quantity: number(row.quantity_sold ?? row.units_sold ?? row.quantity ?? row.total_quantity),
    revenue: number(row.revenue ?? row.total_revenue),
  }));
}

function normalizeLowStock(payload) {
  const rows = payload?.low_stock ?? payload?.low_stock_products ?? payload?.products ?? [];
  return rows.map((row) => ({
    id: row.id ?? row.product_id ?? row.sku,
    sku: row.sku ?? "—",
    name: row.name ?? row.product_name ?? "Product",
    category: row.category_name ?? row.category ?? "Uncategorized",
    stock: number(row.stock_qty ?? row.stock),
    reorder: number(row.reorder_level),
  }));
}

function Skeleton({ className = "h-24" }) {
  return <div className={`animate-pulse rounded-2xl bg-slate-200 ${className}`} />;
}

function KpiCard({ label, value, icon: Icon, tone, loading }) {
  if (loading) return <Skeleton className="h-32" />;
  return (
    <article className="card relative min-w-0 overflow-hidden">
      <div className={`absolute -right-5 -top-5 h-24 w-24 rounded-full ${tone} opacity-50`} />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0"><p className="text-sm font-semibold text-slate-500">{label}</p><p className="mt-3 truncate text-2xl font-black tracking-tight text-slate-950 xl:text-3xl">{value}</p></div>
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${tone}`}><Icon className="h-5 w-5" /></span>
      </div>
    </article>
  );
}

function Dashboard() {
  const currency = useCurrency();
  const [dashboard, setDashboard] = useState(null);
  const [sales, setSales] = useState(null);
  const [inventory, setInventory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let active = true;
    const range = getLast30Days();
    Promise.allSettled([
      getDashboardInsights(),
      getSalesInsights({ granularity: "daily", ...range }),
      getInventoryInsights(),
    ]).then(([dashboardResult, salesResult, inventoryResult]) => {
      if (!active) return;
      const nextErrors = {};
      if (dashboardResult.status === "fulfilled") setDashboard(dashboardResult.value);
      else nextErrors.dashboard = dashboardResult.reason?.response?.data?.error?.message ?? "Dashboard metrics are unavailable.";
      if (salesResult.status === "fulfilled") setSales(salesResult.value);
      else nextErrors.sales = salesResult.reason?.response?.data?.error?.message ?? "Revenue history is unavailable.";
      if (inventoryResult.status === "fulfilled") setInventory(inventoryResult.value);
      else nextErrors.inventory = inventoryResult.reason?.response?.data?.error?.message ?? "Inventory insights are unavailable.";
      setErrors(nextErrors);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const kpis = dashboard?.kpis ?? dashboard ?? {};
  const revenueSeries = useMemo(() => normalizeSeries(sales), [sales]);
  const topProducts = useMemo(() => normalizeProducts(dashboard), [dashboard]);
  const lowStock = useMemo(() => normalizeLowStock(inventory), [inventory]);
  const lowStockCount = number(kpis.low_stock_count ?? inventory?.low_stock_count ?? lowStock.length);

  const cards = [
    { label: "Today Revenue", value: currency(kpis.today_revenue), icon: IndianRupee, tone: "bg-emerald-100 text-emerald-700" },
    { label: "Today Bills", value: new Intl.NumberFormat("en-IN").format(number(kpis.today_bills ?? kpis.today_bill_count)), icon: ReceiptText, tone: "bg-sky-100 text-sky-700" },
    { label: "Month Revenue", value: currency(kpis.month_revenue), icon: TrendingUp, tone: "bg-orange-100 text-orange-700" },
    { label: "Month Profit", value: currency(kpis.month_profit), icon: IndianRupee, tone: "bg-violet-100 text-violet-700" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Store performance, product demand, and stock risk at a glance." />

      {errors.dashboard && !loading && <div className="flex items-center gap-3 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800"><AlertTriangle className="h-5 w-5 shrink-0" />{errors.dashboard}</div>}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => <KpiCard key={card.label} {...card} loading={loading} />)}
      </section>

      <section className="card min-w-0 p-0">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h3 className="font-bold text-slate-950">Revenue — last 30 days</h3><p className="mt-1 text-xs text-slate-500">Daily completed sales</p></div><TrendingUp className="h-5 w-5 text-emerald-600" /></header>
        <div className="h-[330px] p-4 sm:p-5">
          {loading ? <Skeleton className="h-full" /> : errors.sales ? <EmptyState icon={AlertTriangle} title="Revenue chart unavailable" description={errors.sales} /> : revenueSeries.length === 0 ? <EmptyState title="No sales yet" description="Revenue will appear here as bills are completed." /> : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }} accessibilityLayer>
                <defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ff8c1a" stopOpacity={0.3} /><stop offset="95%" stopColor="#ff8c1a" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis tickFormatter={(value) => compactNumber.format(value)} tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} width={48} />
                <Tooltip formatter={(value) => [currency(value), "Revenue"]} contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0" }} />
                <Area type="monotone" dataKey="revenue" stroke="#ff8c1a" strokeWidth={3} fill="url(#revenueFill)" activeDot={{ r: 5, fill: "#1017b8" }} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="card min-w-0 p-0">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h3 className="font-bold text-slate-950">Top 5 products (30d)</h3><p className="mt-1 text-xs text-slate-500">Ranked by units sold</p></div><PackageSearch className="h-5 w-5 text-violet-600" /></header>
        <div className="h-[330px] p-4 sm:p-5">
          {loading ? <Skeleton className="h-full" /> : errors.dashboard ? <EmptyState icon={AlertTriangle} title="Product ranking unavailable" description={errors.dashboard} /> : topProducts.length === 0 ? <EmptyState title="No product sales yet" description="Top products will appear after completed bills." /> : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProducts} layout="vertical" margin={{ top: 4, right: 24, left: 12, bottom: 4 }} accessibilityLayer>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" width={150} tick={{ fill: "#334155", fontSize: 12 }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(value, name) => [name === "quantity" ? `${value} units` : currency(value), name === "quantity" ? "Sold" : "Revenue"]} contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0" }} />
                <Bar dataKey="quantity" fill="#1017b8" radius={[0, 8, 8, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="card overflow-hidden p-0">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h3 className="font-bold text-slate-950">Low stock</h3><p className="mt-1 text-xs text-slate-500">Products at or below their reorder level</p></div><span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">{lowStockCount} items</span></header>
        {loading ? <div className="space-y-3 p-5">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-12" />)}</div> : errors.inventory ? <EmptyState icon={AlertTriangle} title="Stock alerts unavailable" description={errors.inventory} /> : lowStock.length === 0 ? <EmptyState title="Stock levels look healthy" description="No products are currently at or below their reorder level." /> : (
          <div className="min-h-[300px] overflow-x-auto"><table className="table min-w-full"><thead><tr><th>SKU</th><th>Product</th><th>Category</th><th className="text-right">In stock</th><th className="text-right">Reorder at</th><th>Status</th></tr></thead><tbody>{lowStock.map((product) => <tr key={product.id}><td className="font-mono text-xs font-semibold">{product.sku}</td><td className="font-semibold text-slate-950">{product.name}</td><td>{product.category}</td><td className="text-right font-bold">{product.stock}</td><td className="text-right">{product.reorder}</td><td><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${product.stock === 0 ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"}`}>{product.stock === 0 ? "Out of stock" : "Low stock"}</span></td></tr>)}</tbody></table></div>
        )}
      </section>
    </div>
  );
}

export default Dashboard;
