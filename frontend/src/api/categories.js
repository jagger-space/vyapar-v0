import client from "./client.js";

export const getCategories = async () => {
  const response = await client.get("/categories");
  return response.data.data;
};

export const createCategory = async (payload) => {
  const response = await client.post("/categories", payload);
  return response.data.data;
};

export const updateCategory = async (id, payload) => {
  const response = await client.put(`/categories/${id}`, payload);
  return response.data.data;
};

export const deleteCategory = async (id) => {
  const response = await client.delete(`/categories/${id}`);
  return response.data.data;
};
