import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./lib/auth";
import App from "./App";
import "./index.css";

// Pages that show things that change on their own (new orders, enquiries,
// carts…) reload in the background while they're open, every so many
// seconds. Only while the admin tab is in view: a tab in the background
// asks nothing (except the new-order check, see NotificationWatcher).
// Settings pages don't: they change only when edited here. A new order or
// enquiry also refreshes these lists at once, via the notifications check.
const SECONDS = 1000;
const LIVE_EVERY = {
  orders: 30 * SECONDS,
  order: 30 * SECONDS,
  overview: 60 * SECONDS,
  enquiries: 60 * SECONDS,
  cart: 60 * SECONDS,
  carts: 120 * SECONDS,
  customers: 120 * SECONDS,
  customer: 120 * SECONDS,
  products: 120 * SECONDS,
  "search-stats": 300 * SECONDS,
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Opening a page again within 30 seconds uses what's already loaded.
      staleTime: 30 * SECONDS,
      retry: 1,
      refetchOnWindowFocus: true, // and when coming back to the tab
      refetchOnReconnect: true,
      refetchInterval: (query) => LIVE_EVERY[query.queryKey[0]] ?? false,
      refetchIntervalInBackground: false,
    },
  },
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
          <Toaster position="top-right" toastOptions={{ style: { fontSize: 14 } }} />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
);
