import DeveloperCredit from "./DeveloperCredit.jsx";

function AppFooter() {
  return (
    <footer className="app-footer border-t border-[#ffb584]/70 bg-white/80 px-4 py-4 text-center print:hidden sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 sm:flex-row">
        <p className="text-xs font-medium text-slate-500">SpareOX POS v1.0 · Private LAN system</p>
        <DeveloperCredit compact />
      </div>
    </footer>
  );
}

export default AppFooter;
