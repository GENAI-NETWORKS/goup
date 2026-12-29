export async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method, headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.error || `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}
export async function upload(path: string, file: File) {
  const format = file.name.split(".").pop()?.toLowerCase();
  const sep = path.includes("?") ? "&" : "?";
  const response = await fetch(`/api${path}${sep}format=${format}`, {
    method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: file
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Import failed.");
  return result;
}
export const errorText = (e: unknown) => e instanceof Error ? e.message : "Something went wrong.";
