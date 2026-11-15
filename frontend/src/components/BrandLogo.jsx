import { Store } from "lucide-react";

function BrandLogo({ variant = "mark", className = "" }) {
  if (variant === "banner") {
    return (
      <div
        className={`inline-flex items-center gap-3 ${className}`}
        role="img"
        aria-label="Shop POS placeholder logo"
      >
        <span className="grid aspect-square h-full shrink-0 place-items-center rounded-2xl bg-[#b22222] text-white shadow-sm">
          <Store className="h-1/2 w-1/2" aria-hidden="true" />
        </span>
        <span className="text-left">
          <span className="block text-lg font-extrabold tracking-tight text-[#1a1a2e]">Shop POS</span>
          <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-[#b22222]">Store operations</span>
        </span>
      </div>
    );
  }

  return (
    <span
      className={`grid place-items-center bg-[#b22222] text-white ${className}`}
      role="img"
      aria-label="Shop POS placeholder logo"
    >
      <Store className="h-1/2 w-1/2" aria-hidden="true" />
    </span>
  );
}

export default BrandLogo;
