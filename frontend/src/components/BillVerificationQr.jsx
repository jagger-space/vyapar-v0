import { useEffect, useState } from "react";
import QRCode from "qrcode";

function BillVerificationQr({ code, size = 150, className = "" }) {
  const [source, setSource] = useState("");

  useEffect(() => {
    let active = true;
    if (!code) {
      setSource("");
      return undefined;
    }

    QRCode.toDataURL(code, {
      width: size,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#1017B8FF", light: "#FFFFFFFF" },
    }).then((url) => {
      if (active) setSource(url);
    });

    return () => {
      active = false;
    };
  }, [code, size]);

  if (!source) return null;

  return (
    <figure className={`inline-flex flex-col items-center ${className}`}>
      <img
        src={source}
        width={size}
        height={size}
        alt="Digitally signed bill verification QR code"
        className="rounded-xl border border-slate-200 bg-white p-1"
      />
      <figcaption className="mt-2 max-w-44 text-center text-[10px] font-semibold leading-4 text-slate-500">
        Signed by SpareOX POS · Verify in the staff app
      </figcaption>
    </figure>
  );
}

export default BillVerificationQr;
