import { useEffect, useState } from "react";
export type Shop = {
  id: string;
  name: string;
  cuisine: string;
  description: string;
  address: string;
  isOpen: boolean;
};
export type Item = {
  id: string;
  name: string;
  description: string;
  priceInPaise: number;
  isAvailable: boolean;
  category: string;
};
export type Line = { itemName: string; quantity: number; priceInPaise: number };
export type Ticket = {
  id: string;
  orderId: string;
  items: Line[];
  status: string;
};
export type Order = {
  id: string;
  restaurantId: string;
  deliveryAddress: string;
  status: string;
  items: Line[];
  createdAt: string;
  totalAmountInPaise: number;
  paymentStarted: boolean;
  deliveryId?: string;
};
export type Rider = { id: string; name: string; isAvailable: boolean };
export type Delivery = {
  id: string;
  orderId: string;
  riderId: string;
  status: string;
  pickupAddress: string;
  deliveryAddress: string;
};
export const money = (amount: number) =>
  "₹" + (amount / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export async function api<T>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
): Promise<T> {
  const response = await fetch("http://localhost:8080/api" + path, {
    method,
    body: JSON.stringify(body),
    headers: body ? { "Content-Type": "application/json" } : {},
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new Error(
      (await response.json().catch(() => ({ error: "Gateway unavailable" })))
        .error,
    );
  return response.json();
}
export function useData<T>(path: string) {
  const [result, set] = useState<{ path: string; data?: T; error?: string }>({
    path,
  });
  const [version, update] = useState(0);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const data = await api<T>(path);
        if (active) set({ path, data });
      } catch (e) {
        if (active) set({ path, error: String(e) });
      } finally {
        if (active) timer = setTimeout(load, 5000);
      }
    }
    load();

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [path, version]);
  return {
    ...(result.path === path ? result : {}),
    refresh: () => update((n) => n + 1),
  };
}
export function useAction(refresh: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      refresh();
    }
  }
  return { run, busy, error };
}
