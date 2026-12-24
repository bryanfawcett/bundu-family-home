/** The longest side a photo needs to look good on a tablet. */
const LONGEST = 1600;
const QUALITY = 0.8;

/**
 * Draws the photo again, smaller. The new picture has only what can be seen:
 * where, when and with which phone it was taken stay behind on this device.
 */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const problem = new Error("That picture can't be opened. Try another one.");
  const picture = await createImageBitmap(file, {
    imageOrientation: "from-image",
  }).catch(() => {
    throw problem;
  });
  const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const pen = canvas.getContext("2d");
  if (!pen) throw problem;
  // Under what a drawing leaves see-through, which would turn black.
  pen.fillStyle = "white";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const small = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", QUALITY),
  );
  if (!small) throw problem;
  return small;
}
