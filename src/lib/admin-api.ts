export function getApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api")
    .trim()
    .replace(/\/+$/, "");
  return raw.endsWith("/api") ? raw : `${raw}/api`;
}

export function extractApiError(payload: any, fallback = "Something went wrong. Please try again."): string {
  if (!payload) return fallback;
  if (payload.errors && typeof payload.errors === "object") {
    const messages = Object.values(payload.errors)
      .flat()
      .filter((m): m is string => typeof m === "string" && m.trim().length > 0);
    if (messages.length > 0) {
      return messages.slice(0, 3).join(" ");
    }
  }
  if (typeof payload.message === "string" && payload.message.trim().length > 0) {
    return payload.message;
  }
  return fallback;
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

export function handleSessionExpired() {
  localStorage.removeItem("auth_token");
  localStorage.removeItem("auth_user");
  if (typeof window !== "undefined" && window.location.pathname !== "/admin/login") {
    window.location.href = "/admin/login?expired=1";
  }
}

export async function adminFetch(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<Response> {
  const { token, headers, ...rest } = options;
  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  const mergedHeaders = new Headers(headers);
  if (!mergedHeaders.has("Accept")) {
    mergedHeaders.set("Accept", "application/json");
  }
  if (token) {
    mergedHeaders.set("Authorization", `Bearer ${token}`);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20_000);

  let res: Response;
  try {
    res = await fetch(`${baseUrl}${normalizedPath}`, {
      ...rest,
      headers: mergedHeaders,
      signal: rest.signal ?? controller.signal,
    });
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new ApiError("Request timed out on slow connection. Please tap Retry.", 408);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  if (res.status === 401) {
    handleSessionExpired();
    throw new ApiError("Your session has expired. Please sign in again.", 401);
  }

  return res;
}

export async function adminJson<T = any>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const res = await adminFetch(path, options);
  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      extractApiError(data, `Request failed (${res.status})`),
      res.status,
      data?.errors,
    );
  }

  return data as T;
}

export function isValidHttpUrl(value: string): boolean {
  if (!value || !value.trim()) return true;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function slugifyText(value: string): string {
  return (value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
