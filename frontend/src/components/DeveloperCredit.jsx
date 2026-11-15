import juggerLogo from "../assets/LOGO_JS.png";

function DeveloperCredit({ className = "", compact = false }) {
  return (
    <a
      href="https://jugger.space/"
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center justify-center gap-2 text-slate-500 transition-colors hover:text-red-700 ${className}`}
      aria-label="Prepared with Love by Jugger.space — opens jugger.space"
    >
      <img
        src={juggerLogo}
        alt="Jugger.space"
        className={`${compact ? "h-5 w-5" : "h-7 w-7"} rounded-md object-cover`}
      />
      <span className={compact ? "text-[11px] font-medium" : "text-xs font-semibold"}>
        (Prepared with Love by Jugger.space)
      </span>
    </a>
  );
}

export default DeveloperCredit;
