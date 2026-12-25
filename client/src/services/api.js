import axios from 'axios';

const TOKEN_KEY = 'opshandoff_token';
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

const COMPANY_KEY = 'opshandoff_company';
/** Which workspace is selected. Only a preference: the server checks membership on every request. */
export const companyStore = {
  get: () => localStorage.getItem(COMPANY_KEY),
  set: (id) => (id ? localStorage.setItem(COMPANY_KEY, id) : localStorage.removeItem(COMPANY_KEY)),
};

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 15000,
});

http.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const company = companyStore.get();
  if (company) config.headers['X-Company-Id'] = company;
  return config;
});

http.interceptors.response.use(
  (response) => response.data,
  (error) => {
    // An expired session sends the user back to the login page.
    if (error.response?.status === 401 && tokenStore.get()) {
      tokenStore.clear();
      window.location.assign('/login');
    }
    const message = error.response?.data?.message || 'Cannot reach the server. Is the backend running?';
    return Promise.reject(Object.assign(new Error(message), { status: error.response?.status }));
  }
);

export default http;
