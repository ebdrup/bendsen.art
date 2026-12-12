const path = require("path");
const fs = require("fs");
const Nunjucks = require("nunjucks");
const purifyCss = require("purify-css");
const Terser = require("terser");
const lazyImagesPlugin = require("eleventy-plugin-lazyimages");

module.exports = function (eleventyConfig) {
  eleventyConfig.addWatchTarget("./_includes/*");
  eleventyConfig.addPassthroughCopy("img");
  eleventyConfig.addPassthroughCopy("favicon");

  let nunjucksEnvironment = new Nunjucks.Environment(
    new Nunjucks.FileSystemLoader("_includes")
  );
  eleventyConfig.setLibrary("njk", nunjucksEnvironment);

  eleventyConfig.addNunjucksAsyncFilterPromise = (name, fn) => {
    eleventyConfig.addNunjucksAsyncFilter(name, (...args) => {
      const cb = args.pop();
      fn.apply(this, args)
        .then((...args) => cb.apply(null, [null, ...args]))
        .catch(cb);
    });
  };

  eleventyConfig.addNunjucksAsyncFilter("purifyCss", function (file, cb) {
    const css = fs.readFileSync(path.join(__dirname, file), "utf-8");
    const html = fs.readFileSync(
      path.join(__dirname, this.ctx.page.inputPath),
      "utf-8"
    );
    purifyCss(html, css, { output: false, info: true, minify: true }, (res) =>
      cb(null, `<style>${res}</style>`)
    );
  });

  eleventyConfig.addNunjucksAsyncFilter(
    "purifyCssBasedOnIncludes",
    function ([cssFile, ...templates], cb) {
      const html = templates
        .map((file) => fs.readFileSync(path.join(__dirname, file), "utf-8"))
        .join("\n");
      const css = fs.readFileSync(path.join(__dirname, cssFile), "utf-8");
      purifyCss(html, css, { output: false, info: true, minify: true }, (res) =>
        cb(null, `<style>${res}</style>`)
      );
    }
  );

  eleventyConfig.addFilter("load", function (file) {
    return fs.readFileSync(path.join(__dirname, file), "utf-8");
  });

  eleventyConfig.addFilter("encodeURIComponent", (str) =>
    encodeURIComponent(str)
  );

  eleventyConfig.addFilter("script", function (code) {
    return `<script type="text/javascript">${code}</script>`;
  });

  eleventyConfig.addFilter("style", function (code) {
    return `<style>${code}</style>`;
  });

  eleventyConfig.addFilter("jsmin", function (code) {
    let minified = Terser.minify(code);
    if (minified.error) {
      console.log("Terser error: ", minified.error);
      return code;
    }
    return minified.code;
  });

  // Minify HTML output
  eleventyConfig.addTransform("htmlmin", async function (content, outputPath) {
    if (outputPath.indexOf(".html") > -1) {
      // html-minifier 5 is ESM only and minify returns a promise
      const { minify } = await import("html-minifier");
      return minify(content, {
        useShortDoctype: true,
        removeComments: true,
        collapseWhitespace: true,
      });
    }
    return content;
  });
  eleventyConfig.addPlugin(lazyImagesPlugin);
};
