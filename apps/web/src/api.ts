import type { Problem } from "@itadakimath/contracts";

export class ApiError extends Error {
  constructor(public status: number, public code: string, public problem?: Problem) {
    super(code);
  }
}

/** Same-origin JSON client. Mutations carry the client header the API's CSRF guard expects. */
export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/v1${path}`, {
      method,
      credentials: "same-origin",
      headers: {
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...(method !== "GET" ? { "x-itadakimath-client": "web" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new ApiError(0, "network");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, (data as Problem | null)?.code ?? "generic", data as Problem);
  return data as T;
}

export const get = <T,>(path: string) => api<T>("GET", path);
