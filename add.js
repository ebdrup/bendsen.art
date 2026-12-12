// Add artworks to the top of the page: npm run add -- picture.png animation.gif
import { execFileSync } from "node:child_process";
import { copyFile, stat, writeFile } from "node:fs/promises";
import { parse } from "node:path";
import sharp from "sharp";
import { readArtworks, versions } from "./site.js";

const MAX_WIDTH = 2400;
const open = (file) =>
  sharp(file, { animated: true, limitInputPixels: false }).autoOrient();

/** Average color along the edges, shown behind and around the picture. */
export const edgeColor = async (file) => {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const edge = [];
  for (let x = 0; x < width; x += 5) edge.push([x, 0], [x, height - 1]);
  for (let y = 0; y < height; y += 5) edge.push([0, y], [width - 1, y]);
  const hex = [0, 1, 2].map((channel) => {
    const values = edge.map(([x, y]) => {
      const pixel = (y * width + x) * 4;
      return data[pixel + 3] && data[pixel + channel]; // transparent is black
    });
    const average = values.reduce((a, b) => a + b) / values.length;
    return Math.round(average).toString(16).padStart(2, "0");
  });
  return `#${hex.join("")}`;
};

/** Make the smaller versions of a picture. */
export const resize = (source, artwork) =>
  Promise.all(
    versions(artwork)
      .slice(0, -1)
      .map(({ file, width }) =>
        open(source)
          .resize({ width })
          .webp({ quality: 70, effort: 6 })
          .toFile(`img/min/${file}`),
      ),
  );

/** "8.sep._2026" is from 2026, otherwise use the title or date of the file. */
const findYear = async (file, name, xmp) => {
  const title = /DocumentName>([^<]+)</.exec(xmp?.toString())?.[1];
  const year = /20\d\d/.exec(name) ?? /20\d\d/.exec(title);
  return Number(year?.[0] ?? (await stat(file)).birthtime.getFullYear());
};

const add = async (file, name) => {
  const { ext } = parse(file);
  let original = `img/${name}${ext.toLowerCase()}`;
  let source = file;
  if (/^\.hei[cf]$/i.test(ext)) {
    source = original = `img/${name}.png`;
    execFileSync("sips", ["-s", "format", "png", file, "--out", original]);
  }

  // Reading the picture first means a broken file is never added
  const full = `img/min/${name}.webp`;
  const { xmp } = await sharp(source).metadata();
  const { width, pageHeight, height } = await open(source)
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: 50, effort: 6 })
    .toFile(full);
  const artwork = {
    name,
    year: await findYear(file, name, xmp),
    width,
    height: pageHeight ?? height,
    color: await edgeColor(full),
  };
  await resize(source, artwork);

  if (/^\.gif$/i.test(ext)) {
    original = `img/${name}.webp`; // GIFs can be too large for GitHub
    await open(file).webp({ quality: 85, loop: 0 }).toFile(original);
  } else if (source !== original) {
    await copyFile(file, original);
  }
  return artwork;
};

/** One artwork per line keeps the file easy to read and reorder. */
export const save = (artworks) =>
  writeFile(
    "artworks.json",
    `[\n${artworks.map((artwork) => `  ${JSON.stringify(artwork)}`).join(",\n")}\n]\n`,
  );

if (import.meta.main) {
  const files = process.argv.slice(2);
  if (!files.length) console.log("Usage: npm run add -- picture.png ...");
  for (const file of files) {
    const name = parse(file).name.normalize("NFC").replaceAll(" ", "_");
    try {
      const artworks = await readArtworks();
      if (artworks.some((artwork) => artwork.name === name))
        throw new Error(`${name} is already used, rename the new file`);
      const artwork = await add(file, name);
      await save([artwork, ...artworks]);
      console.log(`Added ${name} from ${artwork.year}`);
    } catch (error) {
      console.error(`Skipped ${file}: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
