import api from "./api";

const get = (url, params) => api.get(url, { params }).then((r) => r.data);
const post = (url, body) => api.post(url, body).then((r) => r.data);
const put = (url, body) => api.put(url, body).then((r) => r.data);
const del = (url) => api.delete(url).then((r) => r.data);

const crud = (base) => ({
  list: (params) => get(base, params),
  create: (body) => post(base, body),
  update: (id, body) => put(`${base}/${id}`, body),
  remove: (id) => del(`${base}/${id}`),
});

export const dashboardApi = { get: () => get("/dashboard") };
export const propertyApi = crud("/properties");
export const roomApi = crud("/rooms");
export const tenantApi = crud("/tenants");
export const contractApi = {
  ...crud("/contracts"),
  activate: (id) => post(`/contracts/${id}/activate`),
  terminate: (id, body) => post(`/contracts/${id}/terminate`, body),
  cancel: (id) => post(`/contracts/${id}/cancel`),
};
export const serviceApi = crud("/utilities/services");
export const readingApi = {
  ...crud("/utilities/readings"),
  suggest: (params) => get("/utilities/readings/suggest", params),
};
export const invoiceApi = {
  list: (params) => get("/invoices", params),
  get: (id) => get(`/invoices/${id}`),
  preview: (params) => get("/invoices/preview", params),
  create: (body) => post("/invoices", body),
  update: (id, body) => put(`/invoices/${id}`, body),
  addItem: (id, body) => post(`/invoices/${id}/items`, body),
  removeItem: (id, itemId) => del(`/invoices/${id}/items/${itemId}`),
  addPayment: (id, body) => post(`/invoices/${id}/payments`, body),
  cancel: (id) => post(`/invoices/${id}/cancel`),
};
