import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { server } from "../serve.js";
import { build, readArtworks, versions } from "../site.js";

const artworks = await readArtworks();
let origin, out;

before(async () => {
  out = await mkdtemp(join(tmpdir(), "bendsen-"));
  await build(pathToFileURL(`${out}/`));
  await new Promise((done) => server.listen(0, "localhost", done));
  origin = `http://localhost:${server.address().port}`;
});

after(async () => {
  server.close();
  await rm(out, { recursive: true });
});

test("every artwork is complete and listed once", () => {
  assert.equal(new Set(artworks.map((a) => a.name)).size, artworks.length);
  for (const { name, year, width, height, color } of artworks) {
    assert.ok(year >= 2015 && year <= new Date().getFullYear(), name);
    assert.ok(width > 0 && height > 0, name);
    assert.match(color, /^#[0-9a-f]{6}$/, name);
  }
});

test("image files have the size the page says", async () => {
  for (const artwork of artworks)
    for (const { file, width } of versions(artwork)) {
      const meta = await sharp(`img/min/${file}`).metadata();
      assert.equal(meta.width, width, file);
      const height = (width * artwork.height) / artwork.width;
      assert.ok(Math.abs((meta.pageHeight ?? meta.height) - height) < 1, file);
    }
});

test("the build has exactly the images the page uses", async () => {
  const expected = artworks.flatMap(versions).map(({ file }) => file);
  const built = await readdir(join(out, "img/min"));
  assert.deepEqual(built.sort(), expected.sort());
  assert.ok((await stat(join(out, "index.html"))).size > 0);
});

test("everything the page links to can be loaded", async () => {
  const html = await (await fetch(origin)).text();
  const links = new Set(html.match(/\/(img|favicon)\/[^" ]+/g));
  assert.ok(links.size > artworks.length);
  for (const link of links) {
    const response = await fetch(origin + link, { method: "HEAD" });
    assert.equal(response.status, 200, link);
  }
});

test("the preview only serves public files", async () => {
  for (const path of ["/package.json", "/img/", "/img/min/..%2f..%2fsite.js"])
    assert.equal((await fetch(origin + path)).status, 404, path);
});
