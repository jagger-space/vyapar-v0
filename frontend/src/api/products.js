import client from "./client.js";

/**
 * @typedef {Object} Product
 * @property {string} id
 * @property {string} category_id
 * @property {string} category_name
 * @property {string} sku
 * @property {string} name
 * @property {string|number} unit_price
 * @property {number} stock_qty
 * @property {number} reorder_level
 */

/**
 * @typedef {Object} Category
 * @property {string} id
 * @property {string} name
 * @property {number} product_count
 */

/**
 * @param {{search?: string, category_id?: string, low_stock?: boolean, page?: number, limit?: number}} params
 * @returns {Promise<{data: Product[], meta: {total: number, page: number, limit: number}}>} 
 */
export const getProducts = async (params = {}) => {
  const response = await client.get("/products", {
    params: {
      ...params,
      low_stock: params.low_stock === undefined ? undefined : String(params.low_stock),
    },
  });
  return response.data;
};

/** @returns {Promise<Category[]>} */
export const getCategories = async () => {
  const response = await client.get("/categories");
  return response.data.data;
};

/** @param {Object} payload @returns {Promise<Product>} */
export const createProduct = async (payload) => {
  const response = await client.post("/products", payload);
  return response.data.data;
};

/** @param {string} id @param {Object} payload @returns {Promise<Product>} */
export const updateProduct = async (id, payload) => {
  const response = await client.put(`/products/${id}`, payload);
  return response.data.data;
};

/** @param {string} id @param {{delta: number, note?: string}} payload @returns {Promise<Product>} */
export const adjustProductStock = async (id, payload) => {
  const response = await client.patch(`/products/${id}/stock`, payload);
  return response.data.data;
};

/** @param {string} id @returns {Promise<Product>} */
export const deactivateProduct = async (id) => {
  const response = await client.delete(`/products/${id}`);
  return response.data.data;
};
