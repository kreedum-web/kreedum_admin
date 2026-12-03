import axios from "axios";

export const TOKEN_KEY = "kreedum_admin_token";
export const SIGNED_OUT_EVENT = "kreedum-admin:signed-out";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const isLogin = /\/auth\/login/.test(error.config?.url || "");
    if ((status === 401 || status === 403) && !isLogin) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
    }
    return Promise.reject(error);
  }
);

/** The message the API sent, or a plain fallback. */
export const errorMessage = (error) =>
  error?.response?.data?.message || (error?.code === "ECONNABORTED" ? "The server took too long. Try again." : "Couldn't reach the server.");

const data = (res) => res.data.data;

export const adminApi = {
  me: () => api.get("/admin/me").then(data),
  overview: () => api.get("/admin/overview").then(data),
  // period: { days: 1 | 7 | 30 | 90 } or { month: "2026-11" }
  traffic: (period) => api.get("/admin/traffic", { params: typeof period === "object" ? period : { days: period } }).then(data),

  orders: (params) => api.get("/admin/orders", { params }).then(data),
  orderFeed: () => api.get("/admin/orders/feed").then(data),
  markAllSeen: () => api.post("/admin/orders/seen").then(data),
  order: (id) => api.get(`/admin/orders/${id}`).then(data),
  setOrderStatus: (id, body) => api.patch(`/admin/orders/${id}/status`, body).then(data),
  emailOrderCustomer: (id, body) => api.post(`/admin/orders/${id}/email`, body).then(data),
  couriers: () => api.get("/admin/couriers").then(data),
  createCourier: (body) => api.post("/admin/couriers", body).then(data),
  updateCourier: (id, body) => api.patch(`/admin/couriers/${id}`, body).then(data),
  deleteCourier: (id) => api.delete(`/admin/couriers/${id}`).then(data),

  products: (params) => api.get("/admin/products", { params }).then(data),
  product: (id) => api.get(`/admin/products/${id}`).then(data),
  createProduct: (body) => api.post("/admin/products", body).then(data),
  updateProduct: (id, body) => api.patch(`/admin/products/${id}`, body).then(data),
  deleteProduct: (id) => api.delete(`/admin/products/${id}`).then(data),
  /** Show / hide every product matching the filters; dryRun only counts. */
  bulkProductsLive: (body) => api.post("/admin/products/bulk-live", body).then(data),
  bulkProductsCategory: (body) => api.post("/admin/products/bulk-category", body).then(data),
  duplicateProduct: (id) => api.post(`/admin/products/${id}/duplicate`).then(data),
  /** Mark / unmark every product matching the filters as ready stock; dryRun only counts. */
  bulkReadyStock: (body) => api.post("/admin/products/bulk-ready-stock", body).then(data),

  // Search: what customers search, same-meaning words, popular searches
  searchStats: (days) => api.get("/admin/search/stats", { params: { days } }).then(data),
  searchTest: (q) => api.get("/admin/search/test", { params: { q } }).then(data),
  searchSynonyms: () => api.get("/admin/search/synonyms").then(data),
  createSearchSynonym: (phrases) => api.post("/admin/search/synonyms", { phrases }).then(data),
  updateSearchSynonym: (id, phrases) => api.put(`/admin/search/synonyms/${id}`, { phrases }).then(data),
  deleteSearchSynonym: (id) => api.delete(`/admin/search/synonyms/${id}`).then(data),
  searchPopular: () => api.get("/admin/search/popular").then(data),
  updateSearchPopular: (body) => api.put("/admin/search/popular", body).then(data),

  // Home page product rows
  homeSections: () => api.get("/admin/home-sections").then(data),
  createHomeSection: (body) => api.post("/admin/home-sections", body).then(data),
  updateHomeSection: (id, body) => api.patch(`/admin/home-sections/${id}`, body).then(data),
  deleteHomeSection: (id) => api.delete(`/admin/home-sections/${id}`).then(data),
  reorderHomeSections: (ids) => api.post("/admin/home-sections/reorder", { ids }).then(data),
  homeSectionPicks: (id) => api.get(`/admin/home-sections/${id}/picks`).then(data),
  setHomeSectionPicks: (id, productIds) => api.put(`/admin/home-sections/${id}/picks`, { productIds }).then(data),
  homeSectionPreview: (id) => api.get(`/admin/home-sections/${id}/preview`).then(data),
  addProductImage: (id, body) => api.post(`/admin/products/${id}/images`, body).then(data),
  resetProduct: (id) => api.post(`/admin/products/${id}/reset`).then(data),
  brands: () => api.get("/admin/brands").then(data),
  updateBrand: (slug, body) => api.patch(`/admin/brands/${slug}`, body).then(data),

  // Only brand / department are sent: react-query calls queryFn with its own
  // context object, which must not end up in the address.
  categories: ({ brand, department } = {}) =>
    api.get("/admin/categories", { params: { brand: brand || undefined, department: department || undefined } }).then(data),
  createCategory: (body) => api.post("/admin/categories", body).then(data),
  updateCategory: (slug, body) => api.patch(`/admin/categories/${slug}`, body).then(data),
  deleteCategory: (slug) => api.delete(`/admin/categories/${slug}`).then(data),
  resetCategory: (slug) => api.post(`/admin/categories/${slug}/reset`).then(data),
  optionSuggestions: (category) => api.get("/admin/products/option-suggestions", { params: { category } }).then(data),
  moveCategory: (slug, parentSlug) => api.post(`/admin/categories/${slug}/move`, { parentSlug: parentSlug || null }).then(data),

  contactSettings: () => api.get("/admin/settings/contact").then(data),
  saveContactSettings: (body) => api.put("/admin/settings/contact", body).then(data),
  content: (kind) => api.get(`/admin/content/${kind}`).then(data),
  addContent: (kind, body) => api.post(`/admin/content/${kind}`, body).then(data),
  updateContent: (kind, id, body) => api.patch(`/admin/content/${kind}/${id}`, body).then(data),
  deleteContent: (kind, id) => api.delete(`/admin/content/${kind}/${id}`).then(data),
  reorderContent: (kind, ids) => api.put(`/admin/content/${kind}/order`, { ids }).then(data),

  customers: (params) => api.get("/admin/customers", { params }).then(data),
  customer: (id) => api.get(`/admin/customers/${id}`).then(data),
  setCustomerActive: (id, isActive) => api.patch(`/admin/customers/${id}`, { isActive }).then(data),
  notifications: () => api.get("/admin/notifications").then(data),
  markNotificationsRead: (id) => api.post("/admin/notifications/read", id ? { id } : {}).then(data),
  clearNotifications: () => api.delete("/admin/notifications").then(data),

  carts: (params) => api.get("/admin/carts", { params }).then(data),
  cartDetail: (userId) => api.get(`/admin/carts/${userId}`).then(data),
  addFollowUp: (userId, body) => api.post(`/admin/carts/${userId}/follow-ups`, body).then(data),

  enquiries: (params) => api.get("/admin/enquiries", { params }).then(data),
  setEnquiryStatus: (id, status) => api.patch(`/admin/enquiries/${id}`, { status }).then(data),
};

export default api;
