import axios from "axios";
import { store } from "./redux/store";
import { logout } from "./redux/userSlice";

// One HTTP client for the whole app. Requests go to /api, which Vite proxies
// to the Express server (see vite.config.js), so the auth cookie is first-party.
const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
});

// If the server says the session is missing or expired, drop the stale
// logged-in state that redux-persist kept in localStorage.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && store.getState().user.currentUser) {
      store.dispatch(logout());
    }
    return Promise.reject(error);
  }
);

// Best human-readable message from a failed request.
export const getErrorMessage = (error, fallback = "Something went wrong") =>
  error?.response?.data?.message || fallback;

export default api;
