import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import sharp from "sharp";

// Runs in a copy of the project with no artworks
let dir;

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "bendsen-add-"));
  await mkdir(join(dir, "img/min"), { recursive: true });
  for (const file of ["add.js", "site.js", "package.json"])
    await cp(file, join(dir, file));
  await symlink(join(process.cwd(), "node_modules"), join(dir, "node_modules"));
  await writeFile(join(dir, "artworks.json"), "[]");
});

after(() => rm(dir, { recursive: true }));

const add = (...files) =>
  spawnSync(process.execPath, ["add.js", ...files], {
    cwd: dir,
    encoding: "utf8",
  });
const artworks = async () =>
  JSON.parse(await readFile(join(dir, "artworks.json"), "utf8"));
const picture = (width, height) =>
  sharp({ create: { width, height, channels: 3, background: "#ff0000" } });

test("adds a rotated photo the right way up", async () => {
  const file = join(dir, "Juli 2024.JPG");
  await picture(1000, 500).jpeg().withMetadata({ orientation: 6 }).toFile(file);
  assert.equal(add(file).status, 0);
  const [{ color, ...artwork }] = await artworks();
  assert.deepEqual(artwork, {
    name: "Juli_2024",
    year: 2024,
    alt: "",
    width: 500,
    height: 1000,
  });
  assert.match(color, /^#f[c-f]0[0-3]0[0-3]$/);
  assert.deepEqual(await readdir(join(dir, "img")), ["Juli_2024.jpg", "min"]);
  const made = await readdir(join(dir, "img/min"));
  assert.deepEqual(made.sort(), ["Juli_2024.avif", "Juli_2024.webp"]);
});

test("keeps a GIF moving in every size", async () => {
  const file = join(dir, "Dans_2025.gif");
  const frames = [picture(900, 300), picture(900, 300).negate()];
  const images = await Promise.all(frames.map((f) => f.png().toBuffer()));
  await sharp(images, { join: { animated: true } })
    .gif({ loop: 1 })
    .toFile(file);
  assert.equal(add(file).status, 0);
  const [{ height, animated }] = await artworks();
  assert.deepEqual([height, animated], [300, true]);
  for (const name of ["Dans_2025", "min/Dans_2025", "min/Dans_2025-800"]) {
    const meta = await sharp(join(dir, `img/${name}.webp`)).metadata();
    assert.deepEqual([meta.pages, meta.loop], [2, 0], name);
  }
});

test("does not take the year from a camera number", async () => {
  const file = join(dir, "IMG_2019.png");
  await picture(10, 10).png().toFile(file);
  assert.equal(add(file).status, 0);
  assert.equal((await artworks())[0].year, new Date().getFullYear());
});

test("never replaces a picture or adds a broken file", async () => {
  const before = await readFile(join(dir, "artworks.json"), "utf8");
  await picture(20, 20).png().toFile(join(dir, "juli_2024.png"));
  await writeFile(join(dir, "broken.png"), "not a picture");
  const { status, stderr } = add(
    join(dir, "juli_2024.png"),
    join(dir, "broken.png"),
  );
  assert.equal(status, 1);
  assert.match(
    stderr,
    /Skipped .*juli_2024\.png: rename it[^]*Skipped .*broken\.png/,
  );
  assert.equal(await readFile(join(dir, "artworks.json"), "utf8"), before);
  assert.ok(!(await readdir(join(dir, "img"))).includes("broken.png"));
});
