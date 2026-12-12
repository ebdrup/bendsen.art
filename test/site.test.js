import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { server } from "../serve.js";
import {
  altText,
  build,
  files,
  readArtworks,
  render,
  versions,
} from "../site.js";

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
  for (const artwork of artworks) {
    const fallback = { file: `${artwork.name}.webp`, width: artwork.width };
    for (const { file, width } of [...versions(artwork), fallback]) {
      const meta = await sharp(`img/min/${file}`).metadata();
      assert.equal(meta.width, width, file);
      const height = (width * artwork.height) / artwork.width;
      assert.ok(Math.abs((meta.pageHeight ?? meta.height) - height) < 1, file);
      assert.equal(meta.pages > 1, artwork.animated ?? false, file);
    }
  }
});

test("img/min and the build have exactly the images the page uses", async () => {
  // Also finds names with the wrong case, which only work on a Mac
  const expected = artworks.flatMap(files).sort();
  assert.deepEqual((await readdir("img/min")).sort(), expected);
  assert.deepEqual((await readdir(join(out, "img/min"))).sort(), expected);
});

test("the page shows every artwork in order with its description and year", async () => {
  const html = await readFile(join(out, "index.html"), "utf8");
  assert.equal(html, await render());
  assert.ok(html.includes(await readFile("style.css", "utf8")));
  const shown = [
    ...html.matchAll(/srcset="([^"]+)".*? alt="([^"]+)".*?<span>(\d+)</g),
  ];
  assert.deepEqual(
    shown.map(([, srcset, alt, year]) => [
      srcset
        .split(", ")
        .map((s) => decodeURIComponent(basename(s).split(" ")[0])),
      alt.replaceAll("&quot;", '"').replaceAll("&amp;", "&"),
      Number(year),
    ]),
    artworks.map((a) => [versions(a).map((v) => v.file), altText(a), a.year]),
  );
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
