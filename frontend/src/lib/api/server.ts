/**
 * Signed-in API calls from Server Components and server actions (FE-09).
 *
 *   import { serverApi } from "@/lib/api/server";
 *   const orders = await serverApi.paginated<ApiOrderSummary>("/orders");
 *
 * Reads the token from the httpOnly cookie of the path's audience (`/admin/*` staff, the rest customer), so a page
 * that uses it becomes dynamic: use it only on signed-in pages. Public, cached pages keep using `api` with
 * `next: { revalidate }` and read no cookies. Not exported from "@/lib/api": it imports next/headers.
 * Server Components cannot set cookies, so a 401 here throws ApiError and the stale cookie is cleared by the next
 * browser call through the proxy.
 */

import { cookies } from "next/headers";
import { sendWithBearer, type Paginated, type PaginationMeta, type RequestOptions } from "./client";
import { TOKEN_COOKIE, audienceForPath } from "../session/core";

async function tokenFor(path: string): Promise<string | null> {
  const store = await cookies();
  return store.get(TOKEN_COOKIE[audienceForPath(path.replace(/^\/+/, ""))])?.value || null;
}

async function send(method: string, path: string, options: RequestOptions) {
  return sendWithBearer(method, path, { ...options, next: undefined }, await tokenFor(path));
}

export const serverApi = {
  get: async <T>(path: string, options: RequestOptions = {}): Promise<T> => (await send("GET", path, options)).data as T,
  post: async <T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> => (await send("POST", path, { ...options, body })).data as T,
  paginated: async <T>(path: string, options: RequestOptions = {}): Promise<Paginated<T>> => {
    const { data, meta } = await send("GET", path, options);
    return { items: data as T[], meta: meta as PaginationMeta };
  },
  /** Whether the request carries a sign-in cookie for the audience (no API call). */
  hasSession: async (audience: "customer" | "staff"): Promise<boolean> => (await cookies()).has(TOKEN_COOKIE[audience]),
};
