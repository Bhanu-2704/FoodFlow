import axios from "axios";
import { QueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
export const client = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, e) =>
        count < 1 && (!e.response || e.response.status >= 500),
    },
    mutations: { retry: false },
  },
});
export const R = "/restaurant/restaurants",
  O = "/order/orders",
  P = "/payment/payments";
const http = axios.create({ baseURL: "/api", timeout: 15000 });
export async function request(url, method = "GET", data, timeout) {
  const res = await http.request({ url, method, data, timeout });
  if (!res.headers["content-type"]?.includes("application/json"))
    throw Error("Unexpected service response");
  return res.data;
}
export function message(e) {
  return (
    e.response?.data?.message ||
    (axios.isAxiosError(e)
      ? e.code === "ECONNABORTED"
        ? "Request timed out. Check the latest status."
        : (e.config?.url?.split("/")[1] || "Backend") +
          " service unavailable. Check the local services."
      : e.message)
  );
}
export function useRead(url, interval = false, version = "") {
  return useQuery({
    queryKey: [url, version],
    queryFn: () => request(url),
    enabled: !!url,
    refetchInterval: interval,
  });
}
export function useAction(fn, success) {
  return useMutation({
    mutationFn: fn,
    onSuccess: success,
    onError: (e) => toast.error(message(e)),
    onSettled: () => {
      client.invalidateQueries();
    },
  });
}
export async function byOrder(id) {
  try {
    return await request(P + "/order/" + id);
  } catch (e) {
    if (e.response?.status === 404) return null;
    throw e;
  }
}
