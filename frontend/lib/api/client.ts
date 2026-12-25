export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, string[]>;
}

export class ApiError extends Error {
  status: number;
  data?: unknown;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, data?: unknown, errors?: Record<string, string[]>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    this.errors = errors;
  }
}

export function getCSRFCookie(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

export function unwrapList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object" && "data" in data) {
    const inner = (data as { data?: unknown }).data;
    if (Array.isArray(inner)) return inner as T[];
  }
  return [];
}

export async function apiFetch<T = unknown>(
  url: string,
  init: RequestInit = {}
): Promise<ApiResponse<T>> {
  const method = (init.method || "GET").toUpperCase();
  const headers = new Headers(init.headers);

  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const csrf = getCSRFCookie();
    if (csrf && !headers.has("X-CSRF-Token")) {
      headers.set("X-CSRF-Token", csrf);
    }
  }

  const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;
  if (!isFormData && init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, {
    ...init,
    method,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (res.status === 429) {
    const retryAfter = res.headers.get("Retry-After");
    const msg = retryAfter
      ? `Too many requests. Please wait ${retryAfter} seconds and try again.`
      : "Too many requests. Please wait a moment and try again.";
    throw new ApiError(msg, 429);
  }

  let json: ApiResponse<T> | null = null;
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    try {
      json = (await res.json()) as ApiResponse<T>;
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    const firstValidationErr = json?.errors
      ? Object.values(json.errors).flat()[0]
      : undefined;
    const message = firstValidationErr || json?.message || `Request failed (${res.status})`;
    throw new ApiError(message, res.status, json?.data, json?.errors);
  }

  if (json) return json;
  return {
    success: true,
    message: "OK",
    data: undefined as T,
  };
}
