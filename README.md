# bendsen.art

The artwork of Hedvig Bendsen, at [bendsen.art](https://bendsen.art).

[![Netlify Status](https://api.netlify.com/api/v1/badges/8b4b4889-1f47-4e4d-bb29-b489edb2479a/deploy-status)](https://app.netlify.com/sites/bendsen/deploys)

## Add artworks

```sh
npm run add -- ~/Desktop/picture.png ~/Desktop/animation.gif
```

This works with PNG, JPEG, WebP, GIF and, on a Mac, HEIC files. It copies the original to `img`, makes the files for the page in `img/min` and puts the artwork first in `artworks.json`.

Pictures are AVIF in up to four sizes, with one WebP for older browsers. Animations are WebP only, because sharp cannot make moving AVIF files.

`artworks.json` decides the order on the page. Move a line to move an artwork, and correct the year there if it is wrong.

Write a short description in Danish under `alt` for each artwork. Screen readers read it aloud to people who cannot see the picture, and search engines use it.

## Commands

- `npm start` shows the site on http://localhost:8080. Reload the page to see changes.
- `npm test` checks the page, the images and the add command.
- `npm run build` writes the site to `_site`. Netlify does this on every push to `master`.

## Files

- `site.js` makes the page and builds the site. It uses no packages.
- `style.css` is the design.
- `serve.js` is the local preview.
- `add.js` adds artworks, using [sharp](https://sharp.pixelplumbing.com).
