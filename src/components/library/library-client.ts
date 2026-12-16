export interface LibrarySession {
  configured: boolean;
  owner: boolean;
}

export async function jsonFetcher<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error("تعذّر التحميل");
  return res.json() as Promise<T>;
}

export async function libraryRequest<T = unknown>(url: string, method: string, body: unknown = {}): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error ?? "تعذّر تنفيذ الطلب");
  return data as T;
}
