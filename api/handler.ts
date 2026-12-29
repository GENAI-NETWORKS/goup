import type { IncomingMessage, ServerResponse } from "node:http";
import app from "../apps/api/src/app.js";

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? "/", "http://localhost");
  const path = url.searchParams.get("__goup_path");
  url.searchParams.delete("__goup_path");
  if (path !== null) {
    const query = url.searchParams.toString();
    req.url = `/api/${path}${query ? "?" + query : ""}`;
  }
  app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1], () => {
    res.statusCode = 404;
    res.end();
  });
}
