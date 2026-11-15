import client from "./client.js";

const unwrap = (response) => response.data?.data ?? response.data;

export const getDashboardInsights = async () => {
  const response = await client.get("/insights/dashboard");
  return unwrap(response);
};

export const getSalesInsights = async (params = {}) => {
  const response = await client.get("/insights/sales", { params });
  return unwrap(response);
};

export const getProfitLossInsights = async (params = {}) => {
  const response = await client.get("/insights/profit-loss", { params });
  return unwrap(response);
};

export const getInventoryInsights = async (params = {}) => {
  const response = await client.get("/insights/inventory", { params });
  return unwrap(response);
};
