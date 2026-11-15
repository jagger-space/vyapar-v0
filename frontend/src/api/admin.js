import client from "./client.js";

export const eraseInventory = async () => {
  const response = await client.delete("/admin/inventory", {
    data: { confirmation: "ERASE INVENTORY" },
  });
  return response.data;
};

export const hardResetSystem = async (bootstrapPassword) => {
  const response = await client.delete("/admin/system/reset", {
    data: {
      confirmation: "HARD RESET SHOP POS",
      bootstrap_password: bootstrapPassword,
    },
  });
  return response.data;
};
