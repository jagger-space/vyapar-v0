import client from "./client.js";

export const getBillTemplateMeta = async () => {
  const response = await client.get("/settings/bill-template/meta");
  return response.data.data;
};

export const getBillTemplatePdf = async () => {
  const response = await client.get("/settings/bill-template", {
    responseType: "arraybuffer",
  });
  return response.data;
};

export const uploadBillTemplate = async (file) => {
  const formData = new FormData();
  formData.append("template", file);
  const response = await client.post("/settings/bill-template", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data.data;
};

export const deleteBillTemplate = async () => {
  await client.delete("/settings/bill-template");
};
