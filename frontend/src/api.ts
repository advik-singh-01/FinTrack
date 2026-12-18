import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 15000,
});
export type Session = {
  user: { name: string; email: string; role: "customer" | "admin" };
  token: string;
};
export type Account = { number: string; label: string; balance: number };
export type Entry = {
  id: number;
  sender: string;
  name: string;
  number: string;
  note: string;
  amount: number;
  created_at: string;
};
export function errorText(e: unknown) {
  return axios.isAxiosError(e)
    ? e.response?.data?.error ||
        "Connection interrupted. Check your history before retrying a transfer."
    : "Something went wrong. Please retry.";
}
export const money = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    n / 100,
  );
export const date = (s: string) =>
  new Date(s).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
