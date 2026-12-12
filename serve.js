// Local preview: the page is rendered again on every reload
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import { render } from "./site.js";

const types = {
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".png": "image/png",
  ".webp": "image/webp",
};

export const server = createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, "http://localhost");
    if (pathname === "/") {
      const html = await render();
      return res.setHeader("content-type", "text/html").end(html);
    }
    if (!/^\/(img\/min|favicon)\/[^/]+$/.test(pathname)) throw new Error();
    const file = await readFile(new URL(`.${pathname}`, import.meta.url));
    res.setHeader("content-type", types[extname(pathname)]).end(file);
  } catch {
    res.writeHead(404).end("Not found");
  }
});

if (import.meta.main) {
  const port = process.env.PORT ?? 8080;
  server.listen(port, "localhost", () =>
    console.log(`http://localhost:${port}`),
  );
}
