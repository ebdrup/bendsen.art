import fs from "fs";
import path from "path";
import * as glob from "glob";
import sharp from "sharp";
import imagemin from "imagemin";
import imageminPngquant from "imagemin-pngquant";

(async () => {
  await Promise.all(
    glob.sync("img/*.png", { absolute: true }).map(async (file) => {
      const outputFile = file.replace("/img/", "/img/half/");
      if (file === outputFile) {
        throw new Error(
          `Problem with file: ${file}, gives outputFile: ${outputFile}`
        );
      }
      const input = fs.readFileSync(file);
      const { width } = await sharp(input).metadata();
      let newWidth = Math.round(width * 0.5);
      if (newWidth < 500) {
        newWidth = width;
      }
      console.log({ width, newWidth, outputFile });
      await sharp(input, {}).resize().toFile(outputFile);
    })
  );
  const destination = "./img/min"; // Output folder

  // WebP is made with sharp: imagemin-webp only ships an Intel binary for macOS
  for (const file of glob.sync("img/half/*.png")) {
    const { name } = path.parse(file);
    const { size } = await sharp(file)
      .webp({ quality: 50 })
      .toFile(`${destination}/${name}.webp`);
    console.log({ file, size });
  }
  const files2 = await imagemin(["img/half/*.png"], {
    destination,
    plugins: [
      imageminPngquant({
        quality: [0.5, 0.7],
      }),
    ],
  });
  console.log(
    files2.map(({ data, sourcePath, destinationPath }) => ({
      sourcePath,
      destinationPath,
      byteLength: data.byteLength,
    }))
  );
  
  for (const file of files2) {
    fs.unlinkSync(file.sourcePath);
  }
})();
