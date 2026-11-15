import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, LoaderCircle, Printer, RotateCcw } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { getBill, updateBillPayment, voidBill } from "../api/bills.js";
import BillVerificationQr from "../components/BillVerificationQr.jsx";
import BrandLogo from "../components/BrandLogo.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import DeveloperCredit from "../components/DeveloperCredit.jsx";
import { useAuthStore } from "../contexts/authStore.js";
import { formatCurrency } from "../utils/currency.js";
import { formatDateTime } from "../utils/date.js";
import { openTemplatedBillPdf } from "../utils/billPdf.js";

function BillDetail() {
  const { id } = useParams();
  const isAdmin = useAuthStore((state) => state.user?.role === "ADMIN");
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [voidOpen, setVoidOpen] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState("PAID");
  const [amountPaid, setAmountPaid] = useState("");

  const loadBill = useCallback(async () => {
    setLoading(true);
    try {
      const loadedBill = await getBill(id);
      setBill(loadedBill);
      setPaymentStatus(loadedBill.payment_status);
      setAmountPaid(String(loadedBill.amount_paid));
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to load bill");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void loadBill(); }, [loadBill]);

  const confirmVoid = async () => {
    setVoiding(true);
    try {
      setBill(await voidBill(id));
      setVoidOpen(false);
      toast.success("Bill voided and stock restored");
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to void bill");
    } finally {
      setVoiding(false);
    }
  };

  const handlePrint = async () => {
    setPrinting(true);
    try {
      if (!(await openTemplatedBillPdf(bill))) window.print();
    } catch (error) {
      toast.error(error.message || "Unable to generate the templated bill");
    } finally {
      setPrinting(false);
    }
  };

  const savePayment = async () => {
    setSavingPayment(true);
    try {
      const updated = await updateBillPayment(id, {
        payment_status: paymentStatus,
        ...(paymentStatus === "PARTIALLY_PAID" ? { amount_paid: Number(amountPaid) } : {}),
      });
      setBill(updated);
      setAmountPaid(String(updated.amount_paid));
      toast.success("Payment status updated");
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to update payment");
    } finally {
      setSavingPayment(false);
    }
  };

  if (loading) return <div className="card flex min-h-72 items-center justify-center gap-2 text-slate-500"><LoaderCircle className="h-5 w-5 animate-spin" /> Loading receipt…</div>;
  if (!bill) return <div className="card text-center"><h2 className="text-xl font-bold">Bill not found</h2><Link className="btn mt-5" to="/bills">Return to bills</Link></div>;

  const canVoid = isAdmin && ["COMPLETED", "PAID"].includes(bill.status);
  const paymentInvalid = paymentStatus === "PARTIALLY_PAID" && (Number(amountPaid) <= 0 || Number(amountPaid) >= Number(bill.total_amount));
  const paymentTone = bill.payment_status === "PAID" ? "bg-emerald-100 text-emerald-700" : bill.payment_status === "UNPAID" ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700";

  return (
    <div className="mx-auto max-w-5xl space-y-5 print:max-w-none print:space-y-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link className="btn" to="/bills"><ArrowLeft className="h-4 w-4" /> Back to bills</Link>
        <div className="flex gap-2">
          {canVoid && <button type="button" className="btn border-red-200 text-red-700 hover:bg-red-50" onClick={() => setVoidOpen(true)}><RotateCcw className="h-4 w-4" /> Void Bill</button>}
          <button type="button" className="btn btn-primary" onClick={handlePrint} disabled={printing}>{printing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} {printing ? "Preparing…" : "Print"}</button>
        </div>
      </div>

      <article className="receipt rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col justify-between gap-6 border-b-2 border-slate-900 pb-7 sm:flex-row sm:items-start">
          <div className="flex gap-3"><BrandLogo className="h-12 w-12 rounded-2xl" /><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#1017b8]">SpareOX POS</p><h1 className="text-2xl font-black tracking-tight text-slate-950">Sales Receipt</h1></div></div>
          <div className="sm:text-right"><p className="font-mono text-xl font-black text-slate-950">{bill.bill_number}</p><p className="mt-1 text-sm text-slate-500">{formatDateTime(bill.created_at)}</p><span className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold ${bill.status === "VOID" ? "bg-slate-200 text-slate-700" : paymentTone}`}>{bill.status === "VOID" ? "VOID" : bill.payment_status.replaceAll("_", " ")}</span></div>
        </header>

        <section className="grid gap-6 border-b border-slate-200 py-7 sm:grid-cols-2">
          <div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Customer</p><p className="mt-2 font-bold text-slate-950">{bill.customer_name || "Walk-in customer"}</p>{bill.customer_phone && <p className="mt-1 text-sm text-slate-600">{bill.customer_phone}</p>}</div>
          <div className="sm:text-right"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Served by</p><p className="mt-2 font-bold text-slate-950">{bill.associate_full_name || bill.associate_username || "Store associate"}</p></div>
        </section>

        <div className="overflow-x-auto py-5">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500"><th className="py-3">Item</th><th className="py-3 text-center">Qty</th><th className="py-3 text-right">Rate</th><th className="py-3 text-right">Amount</th></tr></thead>
            <tbody>{bill.items?.map((item) => <tr key={item.id} className="border-b border-slate-100"><td className="py-4 font-semibold text-slate-950">{item.product_name_snapshot}</td><td className="py-4 text-center">{item.quantity}</td><td className="py-4 text-right">{formatCurrency(Number(item.unit_price))}</td><td className="py-4 text-right font-semibold">{formatCurrency(Number(item.line_total))}</td></tr>)}</tbody>
          </table>
        </div>

        <section className="ml-auto mt-5 max-w-sm space-y-3 border-t border-slate-200 pt-5 text-sm">
          <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{formatCurrency(Number(bill.subtotal))}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Discount ({Number(bill.discount_percent).toLocaleString("en-IN", { maximumFractionDigits: 2 })}%)</span><span>- {formatCurrency(Number(bill.discount_amount))}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Tax</span><span>{formatCurrency(Number(bill.tax_amount))}</span></div>
          <div className="flex justify-between border-t-2 border-slate-900 pt-4 text-xl font-black text-slate-950"><span>Total</span><span>{formatCurrency(Number(bill.total_amount))}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Paid</span><span>{formatCurrency(Number(bill.amount_paid))}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Balance</span><span>{formatCurrency(Number(bill.total_amount) - Number(bill.amount_paid))}</span></div>
        </section>
        <section className="mt-8 flex flex-col items-center gap-4 rounded-2xl border border-blue-100 bg-blue-50/50 p-4 sm:flex-row sm:text-left">
          <BillVerificationQr code={bill.verification_code} size={132} />
          <div><p className="font-black text-[#1017b8]">Digitally signed invoice</p><p className="mt-1 text-xs leading-5 text-slate-600">The QR contains an opaque, tamper-evident secret code. Only a signed-in SpareOX administrator or associate can verify it and view previous scan warnings.</p></div>
        </section>
        <footer className="mt-10 space-y-2 border-t border-dashed border-slate-300 pt-6 text-center text-xs text-slate-500"><p>Thank you for your business. This receipt was generated by SpareOX POS.</p><DeveloperCredit compact /></footer>
      </article>

      {bill.status !== "VOID" && (
        <section className="card print:hidden">
          <h2 className="font-bold text-slate-950">Payment status</h2>
          <p className="mt-1 text-sm text-slate-500">Both administrators and the associate who created this bill can update its collection status.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <select className="input" value={paymentStatus} onChange={(event) => { const nextStatus = event.target.value; setPaymentStatus(nextStatus); if (nextStatus === "PARTIALLY_PAID" && bill.payment_status !== "PARTIALLY_PAID") setAmountPaid(""); }}>
              <option value="PAID">Paid</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIALLY_PAID">Partially paid</option>
            </select>
            <input className="input" type="number" min="0.01" max={Number(bill.total_amount) - 0.01} step="0.01" value={paymentStatus === "PARTIALLY_PAID" ? amountPaid : paymentStatus === "PAID" ? bill.total_amount : "0"} onChange={(event) => setAmountPaid(event.target.value)} disabled={paymentStatus !== "PARTIALLY_PAID"} aria-label="Amount paid" />
            <button type="button" className="btn btn-primary" onClick={savePayment} disabled={savingPayment || paymentInvalid}>{savingPayment && <LoaderCircle className="h-4 w-4 animate-spin" />}{savingPayment ? "Saving…" : "Save payment"}</button>
          </div>
        </section>
      )}

      <ConfirmDialog open={voidOpen} onClose={() => setVoidOpen(false)} onConfirm={confirmVoid} title="Void this bill?" message="This cannot be undone. Every sold item will be returned to inventory and the bill will be marked void." confirmLabel="Void bill" busy={voiding} />
    </div>
  );
}

export default BillDetail;
