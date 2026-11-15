export const formatCurrency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}).format;

export const roundCurrency = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
