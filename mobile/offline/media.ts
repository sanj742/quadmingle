import { z } from "zod";
export const file = z
  .string()
  .max(5600000)
  .regex(/^data:image\/(png|jpeg|webp);base64,/);
export async function photo(source: string, size: number) {
  const data = await (await fetch(source)).blob();
  if (data.size > 4194304) throw Error("Choose a photo smaller than 4 MB.");
  const bmp = await createImageBitmap(data);
  try {
    if (bmp.width * bmp.height > 25000000)
      throw Error("Choose a smaller image.");
    const ratio = Math.min(1, size / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * ratio));
    canvas.height = Math.max(1, Math.round(bmp.height * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw Error("No image support");
    context.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const result = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(Error("Image failed"))),
        "image/webp",
        0.85,
      ),
    );
    return new Uint8Array(await result.arrayBuffer());
  } finally {
    bmp.close();
  }
}
// Only demo fixtures use the Sharp-style builder. Files come from packaged assets.
export default function fixture(path: string) {
  const image = {
    resize: () => image,
    webp: () => image,
    toBuffer: () => photo(path.replace("apps/web/public/", "/"), 1400),
  };
  return image;
}
export const Buffer = {
  from(data: Uint8Array | string, encoding?: string) {
    if (typeof data !== "string") return data;
    if (encoding !== "base64") throw Error("Unsupported file");
    return Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  },
};
