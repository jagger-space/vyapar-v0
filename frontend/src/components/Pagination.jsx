import { ChevronLeft, ChevronRight } from "lucide-react";

function Pagination({ page, limit, total, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const first = total === 0 ? 0 : (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);

  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-slate-500">Showing <span className="font-semibold text-slate-700">{first}–{last}</span> of <span className="font-semibold text-slate-700">{total}</span></p>
      <div className="flex items-center gap-2">
        <button className="btn h-9 min-h-9 px-3" type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
          <ChevronLeft className="h-4 w-4" /> Previous
        </button>
        <span className="min-w-20 text-center text-sm font-semibold text-slate-700">{page} / {totalPages}</span>
        <button className="btn h-9 min-h-9 px-3" type="button" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages}>
          Next <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default Pagination;
