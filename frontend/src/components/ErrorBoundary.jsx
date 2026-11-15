import { Component } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import BrandLogo from "./BrandLogo.jsx";
import DeveloperCredit from "./DeveloperCredit.jsx";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Unhandled application error", error, errorInfo);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top_left,_#ffc09a_0,_#ff9c70_35%,_#1017b8_100%)] px-4 py-10">
        <section className="w-full max-w-lg rounded-3xl bg-white p-8 text-center shadow-2xl">
          <BrandLogo variant="banner" className="mx-auto mb-6 h-20 w-auto max-w-full rounded-2xl" />
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-100 text-red-600">
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-2xl font-black text-slate-950">Something went wrong</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">The application encountered an unexpected error. Your saved session and cart have not been removed.</p>
          <button type="button" className="btn btn-primary mt-6" onClick={() => window.location.reload()}>
            <RefreshCw className="h-4 w-4" /> Reload SpareOX POS
          </button>
          <div className="mt-7 border-t border-[#ffc09a] pt-5"><DeveloperCredit /></div>
        </section>
      </main>
    );
  }
}

export default ErrorBoundary;
