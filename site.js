import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";

const root = new URL("./", import.meta.url);

/** Smaller versions of every picture, next to the full size one in img/min. */
export const WIDTHS = [800, 1200, 1600];

export const readArtworks = async () =>
  JSON.parse(await readFile(new URL("artworks.json", root), "utf8"));

/** AVIF keeps the most detail, but sharp can only animate WebP. */
const format = ({ animated }) => (animated ? "webp" : "avif");

/** Sizes to choose from, smallest first: [{ file, width }]. */
export const versions = (artwork) => {
  const { name, width } = artwork;
  return [
    ...WIDTHS.filter((w) => w < width * 0.9).map((w) => ({
      file: `${name}-${w}.${format(artwork)}`,
      width: w,
    })),
    { file: `${name}.${format(artwork)}`, width },
  ];
};

/** All files of an artwork. Browsers without AVIF get the WebP. */
export const files = (artwork) => [
  ...new Set([...versions(artwork).map((v) => v.file), `${artwork.name}.webp`]),
];

/** The description people hear when they cannot see the picture. */
export const altText = ({ alt }) => alt || "Kunstværk af Hedvig Bendsen";

const escape = (text) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

const url = (file) => `/img/min/${encodeURIComponent(file)}`;

const picture = (artwork, index) => {
  const { name, year, width, height, color } = artwork;
  const srcset = versions(artwork)
    .map((v) => `${url(v.file)} ${v.width}w`)
    .join(", ");
  // The first pictures are visible right away, the rest load when scrolled to
  const eager = index < 2;
  // Three, two or one picture per row, see the width of div in style.css
  const sizes =
    "(min-width: 1940px) 34vw, (min-width: 1300px) 50vw, (min-aspect-ratio: 5/3) 50vw, 100vw";
  return `<div style="background:${color}"><picture><source type="image/${format(artwork)}" srcset="${srcset}" sizes="${eager ? sizes : `auto, ${sizes}`}"><img src="${url(`${name}.webp`)}" width="${width}" height="${height}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} alt="${escape(altText(artwork))}"></picture><span>${year}</span></div>`;
};

export const render = async () => {
  const [artworks, css] = await Promise.all([
    readArtworks(),
    readFile(new URL("style.css", root), "utf8"),
  ]);
  return `<!DOCTYPE html>
<html lang="da">
<head>
<meta charset="utf-8">
<title>Hedvig Bendsen - Artwork</title>
<meta name="description" content="The Artwork of Hedvig Bendsen">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#ffffff">
<link rel="icon" sizes="32x32" href="/favicon/favicon-32x32.png">
<link rel="icon" sizes="192x192" href="/favicon/android-icon-192x192.png">
<link rel="apple-touch-icon" href="/favicon/apple-icon-180x180.png">
<link rel="manifest" href="/favicon/manifest.json">
<style>
${css}</style>
</head>
<body>
<main>
<h1>Hedvig Bendsen</h1>
${artworks.map(picture).join("\n")}
</main>
</body>
</html>
`;
};

/** Write the site to _site, with only the files the page uses. */
export const build = async (out = new URL("_site/", root)) => {
  const artworks = await readArtworks();
  await rm(out, { recursive: true, force: true });
  await mkdir(new URL("img/min/", out), { recursive: true });
  await Promise.all([
    render().then((html) => writeFile(new URL("index.html", out), html)),
    cp(new URL("favicon/", root), new URL("favicon/", out), {
      recursive: true,
    }),
    ...artworks
      .flatMap(files)
      .map((file) =>
        cp(new URL(`.${url(file)}`, root), new URL(`.${url(file)}`, out)),
      ),
  ]);
  return artworks.length;
};

if (import.meta.main) console.log(`Built _site with ${await build()} artworks`);
