import { useEffect, useState } from "react";
import axios from "axios";
import { CheckCircle2, CircleX, LoaderCircle, Store } from "lucide-react";

function App() {
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    const controller = new AbortController();

    axios
      .get("/api/health", { signal: controller.signal })
      .then(({ data }) => setStatus(data?.ok ? "online" : "offline"))
      .catch((error) => {
        if (error.code !== "ERR_CANCELED") {
          setStatus("offline");
        }
      });

    return () => controller.abort();
  }, []);

  const statusView = {
    loading: {
      icon: <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />,
      label: "Checking API",
      classes: "bg-slate-100 text-slate-700",
    },
    online: {
      icon: <CheckCircle2 className="h-5 w-5" aria-hidden="true" />,
      label: "API online",
      classes: "bg-emerald-100 text-emerald-800",
    },
    offline: {
      icon: <CircleX className="h-5 w-5" aria-hidden="true" />,
      label: "API unavailable",
      classes: "bg-red-100 text-red-800",
    },
  }[status];

  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-6 py-12 text-slate-100">
      <section className="w-full max-w-xl rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl shadow-black/30 sm:p-12">
        <div className="mb-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400 text-slate-950">
          <Store className="h-8 w-8" aria-hidden="true" />
        </div>
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.24em] text-amber-400">
          Local commerce
        </p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Shop POS</h1>
        <p className="mt-5 max-w-md text-lg leading-8 text-slate-300">
          Your LAN-ready point-of-sale workspace is running. Add features in the prepared backend and frontend modules.
        </p>
        <div
          className={`mt-8 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${statusView.classes}`}
          role="status"
          aria-live="polite"
        >
          {statusView.icon}
          {statusView.label}
        </div>
      </section>
    </main>
  );
}

export default App;
