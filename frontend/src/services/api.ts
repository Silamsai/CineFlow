import axios, { AxiosError } from 'axios';

// API base URL. In Vercel, set VITE_API_URL to your Cloudflare Worker URL,
// e.g. https://cineflow-api.<your-subdomain>.workers.dev/api
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8787/api';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: false,
});

api.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem('cineflow_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch {
    // localStorage unavailable (private mode etc.)
  }
  return config;
});

// Response interceptor — auto-logout on 401, normalise error messages
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string }>) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('cineflow_token');
      localStorage.removeItem('cineflow_user');
    }
    const message = error.response?.data?.message || error.message || 'Something went wrong';
    return Promise.reject(new Error(message));
  },
);

export default api;
