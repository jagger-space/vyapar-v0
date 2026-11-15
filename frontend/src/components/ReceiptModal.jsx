import { useEffect, useState } from "react";
import { LoaderCircle, Printer, ReceiptText, X } from "lucide-react";
import toast from "react-hot-toast";
import { formatCurrency } from "../utils/currency.js";
import { openTemplatedBillPdf } from "../utils/billPdf.js";
import BillVerificationQr from "./BillVerificationQr.jsx";
import BrandLogo from "./BrandLogo.jsx";
import DeveloperCredit from "./DeveloperCredit.jsx";

const formatTimestamp = (value) =>
  new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

function ReceiptModal({ bill, onClose }) {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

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

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm print:block print:bg-white print:p-0">
      <section
        className="receipt my-6 w-full max-w-lg rounded-3xl bg-white shadow-2xl print:my-0 print:max-w-none print:rounded-none print:shadow-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-title"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5 print:hidden">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-100 text-orange-700">
              <ReceiptText className="h-5 w-5" />
            </span>
            <div>
              <h2 id="receipt-title" className="font-bold text-slate-950">Bill created</h2>
              <p className="text-xs text-slate-500">Ready to print or close</p>
            </div>
          </div>
          <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={onClose} aria-label="Close receipt">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8 print:p-8">
          <div className="text-center">
            <BrandLogo variant="banner" className="mx-auto mb-3 h-14 w-auto max-w-[190px] rounded-xl" />
            <p className="text-xs font-bold uppercase tracking-[0.28em] text-[#1017b8]">SpareOX POS</p>
            <h3 className="mt-2 text-2xl font-black text-slate-950">Tax Invoice</h3>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-600">{bill.bill_number}</p>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-2 border-y border-dashed border-slate-300 py-4 text-sm">
            <dt className="text-slate-500">Date</dt>
            <dd className="text-right font-medium text-slate-800">{formatTimestamp(bill.created_at)}</dd>
            <dt className="text-slate-500">Associate</dt>
            <dd className="text-right font-medium text-slate-800">{bill.associate_full_name || bill.associate_username || "Deleted user"}</dd>
            {bill.customer_name && <><dt className="text-slate-500">Customer</dt><dd className="text-right font-medium text-slate-800">{bill.customer_name}</dd></>}
            {bill.customer_phone && <><dt className="text-slate-500">Phone</dt><dd className="text-right font-medium text-slate-800">{bill.customer_phone}</dd></>}
          </dl>

          <div className="mt-5 space-y-4">
            {bill.items.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{item.product_name_snapshot}</p>
                  <p className="text-xs text-slate-500">{item.quantity} × {formatCurrency(Number(item.unit_price))}</p>
                </div>
                <p className="shrink-0 font-semibold text-slate-900">{formatCurrency(Number(item.line_total))}</p>
              </div>
            ))}
          </div>

          <dl className="mt-6 space-y-2 border-t border-dashed border-slate-300 pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd className="font-medium">{formatCurrency(Number(bill.subtotal))}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Discount ({Number(bill.discount_percent).toLocaleString("en-IN", { maximumFractionDigits: 2 })}%)</dt><dd className="font-medium">− {formatCurrency(Number(bill.discount_amount))}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Tax</dt><dd className="font-medium">{formatCurrency(Number(bill.tax_amount))}</dd></div>
            <div className="mt-3 flex justify-between border-t border-slate-200 pt-3 text-lg font-black text-slate-950"><dt>Total</dt><dd>{formatCurrency(Number(bill.total_amount))}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Payment status</dt><dd className="font-bold">{bill.payment_status?.replaceAll("_", " ")}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Paid</dt><dd className="font-medium">{formatCurrency(Number(bill.amount_paid))}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Balance</dt><dd className="font-medium">{formatCurrency(Number(bill.total_amount) - Number(bill.amount_paid))}</dd></div>
          </dl>

          <div className="mt-6 rounded-2xl border border-blue-100 bg-blue-50/50 p-4 text-center">
            <BillVerificationQr code={bill.verification_code} size={132} />
            <p className="mt-2 text-[10px] leading-4 text-slate-500">Only signed-in SpareOX staff can validate this secret code. Repeated scans are recorded as possible duplicates.</p>
          </div>

          <div className="mt-7 space-y-2 text-center text-xs text-slate-500"><p>Thank you for your purchase.</p><DeveloperCredit compact /></div>
        </div>

        <div className="flex gap-3 border-t border-slate-200 p-5 print:hidden">
          <button type="button" className="btn flex-1" onClick={onClose}>Close</button>
          <button type="button" className="btn btn-primary flex-1" onClick={handlePrint} disabled={printing}>
            {printing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} {printing ? "Preparing…" : "Print receipt"}
          </button>
        </div>
      </section>
    </div>
  );
}

export default ReceiptModal;
