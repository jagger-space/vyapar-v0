import { AlertTriangle, PackageOpen } from "lucide-react";

function EmptyState({
  title = "Nothing here yet",
  description = "There is no data to display.",
  icon: Icon,
  action,
  error,
  className = "",
  compact = false,
}) {
  const StateIcon = Icon ?? (error ? AlertTriangle : PackageOpen);

  return (
    <div className={`flex flex-col items-center justify-center px-5 text-center ${compact ? "min-h-40 py-6" : "min-h-56 py-10"} ${className}`}>
      <span className={`grid h-12 w-12 place-items-center rounded-2xl ${error ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-400"}`}>
        <StateIcon className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mt-4 font-bold text-slate-800">{error ? "Unable to load this section" : title}</p>
      <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">{error || description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export default EmptyState;
