import client from "./client.js";

export const getUsers = async () => {
  const response = await client.get("/users");
  return response.data.users;
};

export const createUser = async (payload) => {
  const response = await client.post("/users", payload);
  return response.data.user;
};

export const updateUser = async (id, payload) => {
  const response = await client.put(`/users/${id}`, payload);
  return response.data.user;
};

export const deleteUser = async (id) => {
  const response = await client.delete(`/users/${id}`);
  return response.data.user;
};
