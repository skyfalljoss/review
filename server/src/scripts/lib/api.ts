export interface PaginatedResponse<T> {
  data: T[];
  links: { next?: string };
}

function baseUrl(): string {
  const raw = process.env.API_BASE_URL?.trim();
  return raw && raw.length > 0 ? raw.replace(/\/+$/, "") : "http://localhost:3000";
}

function toUrl(pathOrUrl: string): string {
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }
  const path = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${baseUrl()}${path}`;
}

export async function fetchJson<T>(pathOrUrl: string): Promise<T> {
  const res = await fetch(toUrl(pathOrUrl), {
    headers: { accept: "application/json" },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Request failed: ${res.status} ${res.statusText}${body ? ` - ${body}` : ""}`);
  }

  return (await res.json()) as T;
}

export async function fetchAllPages<T>(path: string): Promise<T[]> {
  let next: string | undefined = path;
  const out: T[] = [];

  while (next) {
    const page: PaginatedResponse<T> = await fetchJson<PaginatedResponse<T>>(next);
    if (!page || !Array.isArray(page.data)) {
      throw new Error("Unexpected paginated response shape.");
    }
    out.push(...page.data);
    next = page.links?.next;
  }

  return out;
}

