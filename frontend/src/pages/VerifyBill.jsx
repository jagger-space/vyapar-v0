import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader } from "@zxing/browser";
import { Camera, CheckCircle2, ImageUp, Keyboard, LoaderCircle, ScanLine, ShieldCheck, TriangleAlert, XCircle } from "lucide-react";
import toast from "react-hot-toast";
import { verifyBillCode } from "../api/bills.js";
import EmptyState from "../components/EmptyState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { formatCurrency } from "../utils/currency.js";
import { formatDateTime } from "../utils/date.js";

function VerifyBill() {
  const videoRef = useRef(null);
  const controlsRef = useRef(null);
  const handlingScanRef = useRef(false);
  const [manualCode, setManualCode] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const stopCamera = useCallback(() => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setCameraActive(false);
  }, []);

  useEffect(() => () => controlsRef.current?.stop(), []);

  const verify = useCallback(async (rawCode) => {
    const code = rawCode.trim();
    if (!code) return;

    stopCamera();
    setBusy(true);
    setResult(null);
    try {
      const verification = await verifyBillCode(code);
      setResult(verification);
      setManualCode(code);
      if (verification.possible_duplicate) toast("Previously verified QR detected", { icon: "⚠️" });
      else toast.success("Authentic SpareOX bill verified");
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to verify this QR code");
    } finally {
      handlingScanRef.current = false;
      setBusy(false);
    }
  }, [stopCamera]);

  const startCamera = async () => {
    stopCamera();
    setResult(null);
    handlingScanRef.current = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("Live camera access is unavailable here. Use Take/upload photo instead.");
      return;
    }

    try {
      setCameraActive(true);
      const reader = new BrowserQRCodeReader();
      controlsRef.current = await reader.decodeFromVideoDevice(undefined, videoRef.current, (scanResult) => {
        if (!scanResult || handlingScanRef.current) return;
        handlingScanRef.current = true;
        void verify(scanResult.getText());
      });
    } catch (error) {
      setCameraActive(false);
      toast.error(error?.message || "Camera could not be started. Try uploading a QR photo.");
    }
  };

  const scanImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    stopCamera();
    setBusy(true);
    setResult(null);
    const url = URL.createObjectURL(file);
    try {
      const reader = new BrowserQRCodeReader();
      const scanResult = await reader.decodeFromImageUrl(url);
      await verify(scanResult.getText());
    } catch (error) {
      toast.error("No readable SpareOX QR code was found in that image");
      setBusy(false);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const state = result?.bill?.status === "VOID"
    ? "void"
    : result?.possible_duplicate
      ? "duplicate"
      : result
        ? "valid"
        : null;

  return (
    <div className="space-y-6">
      <PageHeader title="Verify Bill" description="Scan the signed QR printed on a SpareOX bill. Verification is available only to signed-in store staff." />

      <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
        <div className="card overflow-hidden p-0">
          <div className="border-b border-orange-100 bg-orange-50 px-5 py-4">
            <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-400 text-[#11145f]"><ScanLine className="h-5 w-5" /></span><div><h2 className="font-black text-slate-950">Scan signed QR</h2><p className="text-sm text-slate-600">Use a camera, a saved photo, or a hardware scanner.</p></div></div>
          </div>

          <div className="space-y-5 p-5">
            <div className={`relative aspect-video overflow-hidden rounded-2xl border-2 border-dashed ${cameraActive ? "border-orange-400 bg-slate-950" : "border-slate-300 bg-slate-100"}`}>
              <video ref={videoRef} className={`h-full w-full object-cover ${cameraActive ? "block" : "hidden"}`} muted playsInline />
              {!cameraActive && <div className="absolute inset-0 grid place-items-center p-6 text-center"><div><Camera className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-3 font-semibold text-slate-700">Camera preview</p><p className="mt-1 text-xs leading-5 text-slate-500">On an HTTP LAN address, your browser may require the photo-upload option instead.</p></div></div>}
              {cameraActive && <div className="pointer-events-none absolute inset-[14%] rounded-2xl border-2 border-white/80 shadow-[0_0_0_999px_rgba(9,13,115,0.28)]" />}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button className="btn btn-primary" type="button" onClick={cameraActive ? stopCamera : startCamera} disabled={busy}><Camera className="h-4 w-4" /> {cameraActive ? "Stop camera" : "Start camera"}</button>
              <label className="btn cursor-pointer"><ImageUp className="h-4 w-4" /> Take/upload photo<input className="sr-only" type="file" accept="image/*" capture="environment" onChange={scanImage} disabled={busy} /></label>
            </div>

            <div className="relative py-1"><div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200" /></div><div className="relative flex justify-center"><span className="bg-white px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">or scanner input</span></div></div>

            <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void verify(manualCode); }}>
              <label className="block"><span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700"><Keyboard className="h-4 w-4" /> Signed code</span><textarea className="input min-h-24 resize-y font-mono text-xs" value={manualCode} onChange={(event) => setManualCode(event.target.value)} placeholder="Scan or paste the SPX1 signed code" autoComplete="off" /></label>
              <button className="btn w-full" type="submit" disabled={busy || !manualCode.trim()}>{busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}{busy ? "Verifying signature…" : "Verify signed bill"}</button>
            </form>
          </div>
        </div>

        <div className="space-y-4">
          {!result && <div className="card min-h-80"><EmptyState icon={ShieldCheck} title="Awaiting a signed bill" description="A successful verification checks the secret signature against the server and records this scan." /></div>}

          {result && <section className={`overflow-hidden rounded-3xl border-2 bg-white shadow-sm ${state === "valid" ? "border-emerald-400" : state === "duplicate" ? "border-orange-400" : "border-red-500"}`}>
            <div className={`p-5 ${state === "valid" ? "bg-emerald-50" : state === "duplicate" ? "bg-orange-50" : "bg-red-50"}`}>
              <div className="flex gap-3">
                <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${state === "valid" ? "bg-emerald-500 text-white" : state === "duplicate" ? "bg-orange-400 text-[#11145f]" : "bg-red-600 text-white"}`}>{state === "valid" ? <CheckCircle2 className="h-6 w-6" /> : state === "duplicate" ? <TriangleAlert className="h-6 w-6" /> : <XCircle className="h-6 w-6" />}</span>
                <div><p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">Cryptographic signature valid</p><h2 className="mt-1 text-xl font-black text-slate-950">{state === "valid" ? "Authentic · first verification" : state === "duplicate" ? "Authentic · previously verified" : "Authentic signature · bill is VOID"}</h2><p className="mt-1 text-sm leading-6 text-slate-600">{state === "valid" ? "This is the first recorded scan of this signed QR." : state === "duplicate" ? "Treat this as a possible duplicate or reprint and compare the previous verification details." : "The signature is genuine, but this sale has been voided and must not be accepted."}</p></div>
              </div>
            </div>

            <div className="space-y-5 p-5">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm"><dt className="text-slate-500">Bill number</dt><dd className="text-right font-mono font-bold text-slate-950">{result.bill.bill_number}</dd><dt className="text-slate-500">Issued</dt><dd className="text-right font-semibold">{formatDateTime(result.bill.created_at)}</dd><dt className="text-slate-500">Associate</dt><dd className="text-right font-semibold">{result.bill.associate_full_name || result.bill.associate_username || "Deleted user"}</dd><dt className="text-slate-500">Customer</dt><dd className="text-right font-semibold">{result.bill.customer_name || "Walk-in customer"}</dd><dt className="text-slate-500">Payment</dt><dd className="text-right font-bold">{result.bill.payment_status.replaceAll("_", " ")}</dd><dt className="text-slate-500">Total</dt><dd className="text-right text-lg font-black text-slate-950">{formatCurrency(Number(result.bill.total_amount))}</dd></dl>

              <div className="border-t border-slate-200 pt-4"><p className="text-xs font-black uppercase tracking-wider text-slate-400">Items</p><div className="mt-3 space-y-2">{result.bill.items.map((item, index) => <div key={`${item.product_name_snapshot}-${index}`} className="flex justify-between gap-4 text-sm"><span className="text-slate-700">{item.quantity} × {item.product_name_snapshot}</span><span className="shrink-0 font-semibold">{formatCurrency(Number(item.line_total))}</span></div>)}</div></div>

              <div className={`rounded-2xl p-4 text-sm ${result.possible_duplicate ? "bg-orange-50 text-orange-950" : "bg-emerald-50 text-emerald-900"}`}><p className="font-black">Verification #{result.verification_count}</p><p className="mt-1 text-xs leading-5">Recorded {formatDateTime(result.verified_at)} by @{result.verified_by.username} ({result.verified_by.role}).</p>{result.previous_verification && <p className="mt-2 text-xs leading-5">Previous scan: {formatDateTime(result.previous_verification.last_verified_at)} by {result.previous_verification.last_verified_by}.</p>}</div>

              <button className="btn w-full" type="button" onClick={() => { setResult(null); setManualCode(""); }}>Scan another bill</button>
            </div>
          </section>}
        </div>
      </section>
    </div>
  );
}

export default VerifyBill;
