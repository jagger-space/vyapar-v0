import spareOxLogo from "../assets/LOGO.png";
import spareOxBanner from "../assets/LOGO_BANNER.png";

function BrandLogo({ variant = "mark", className = "", alt = "SpareOX" }) {
  const source = variant === "banner" ? spareOxBanner : spareOxLogo;

  return (
    <img
      src={source}
      alt={alt}
      className={`block object-contain ${className}`}
    />
  );
}

export default BrandLogo;
