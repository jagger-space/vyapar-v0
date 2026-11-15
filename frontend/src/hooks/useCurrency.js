import { useCallback } from "react";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function useCurrency() {
  return useCallback((value) => currencyFormatter.format(Number(value) || 0), []);
}

export default useCurrency;
