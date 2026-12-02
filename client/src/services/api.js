import axios from "axios";
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: { "Content-Type": "application/json" },
});
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("stayhub_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
// Token hết hạn/không hợp lệ → quay về trang đăng nhập (trừ chính các API đăng nhập/đăng ký)
api.interceptors.response.use(
  (r) => r,
  (error) => {
    const url = error.config?.url || "";
    if (error.response?.status === 401 && !url.startsWith("/auth/login") && !url.startsWith("/auth/register")) {
      localStorage.removeItem("stayhub_token");
      localStorage.removeItem("stayhub_user");
      if (window.location.pathname !== "/login") window.location.assign("/login");
    }
    return Promise.reject(error);
  },
);
export default api;
