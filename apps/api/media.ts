import sharp from "sharp";
import { z } from "zod";
export const file = z
  .string()
  .max(5600000)
  .regex(/^data:image\/(jpeg|png|webp);base64,/);
export async function photo(source: string, size: number) {
  const data = Buffer.from(source.split(",")[1], "base64");
  if (data.length > 4194304) throw Error("size");
  const pic = sharp(data, { limitInputPixels: 25000000 });
  const meta = await pic.metadata();
  if (!["jpeg", "png", "webp"].includes(meta.format)) throw Error("format");
  return pic
    .rotate()
    .resize(size, size, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: size <= 400 ? 80 : 77 })
    .toBuffer();
}
