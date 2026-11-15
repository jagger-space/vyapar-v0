import client from "./client.js";

/**
 * @typedef {Object} CreateBillInput
 * @property {string=} customer_name
 * @property {string=} customer_phone
 * @property {number} discount_percent
 * @property {number} tax_percent
 * @property {"PAID"|"UNPAID"|"PARTIALLY_PAID"} payment_status
 * @property {number=} amount_paid
 * @property {{product_id: string, quantity: number}[]} items
 */

/**
 * @param {CreateBillInput} payload
 * @returns {Promise<Object>}
 */
export const createBill = async (payload) => {
  const response = await client.post("/bills", payload);
  return response.data.data;
};

/** @param {{from?: string, to?: string, associate_id?: string, page?: number, limit?: number}} params */
export const getBills = async (params = {}) => {
  const response = await client.get("/bills", { params });
  return response.data;
};

/** @param {string} id */
export const getBill = async (id) => {
  const response = await client.get(`/bills/${id}`);
  return response.data.data;
};

/** @param {string} id */
export const voidBill = async (id) => {
  const response = await client.post(`/bills/${id}/void`);
  return response.data.data;
};

/** @param {string} id @param {{payment_status: string, amount_paid?: number}} payload */
export const updateBillPayment = async (id, payload) => {
  const response = await client.patch(`/bills/${id}/payment`, payload);
  return response.data.data;
};

/** @param {string} code */
export const verifyBillCode = async (code) => {
  const response = await client.post("/bills/verify", { code });
  return response.data.data;
};

/** @param {{search?: string, from?: string, to?: string, page?: number, limit?: number}} params */
export const getBillVerificationHistory = async (params = {}) => {
  const response = await client.get("/bills/verifications", { params });
  return response.data;
};
