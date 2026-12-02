import { SLIP_IMAGE_RESIZE_TO } from '@lms/shared';

/**
 * Shrinks a photo before upload: longest side ≤ SLIP_IMAGE_RESIZE_TO px, re-encoded as JPEG.
 * A 4–8 MB phone photo becomes ~200–500 KB, and re-drawing it drops hidden metadata
 * (GPS location, camera details). Returns the original file if the browser can't decode it.
 */
export async function compressImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return file; // e.g. HEIC on browsers that can't read it; the server still checks it
  }
  const scale = Math.min(1, SLIP_IMAGE_RESIZE_TO / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.fillStyle = '#fff'; // transparent PNG screenshots → white background, not black
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) return file;
  const name = file.name.replace(/\.[^.]+$/, '') || 'slip';
  return new File([blob], `${name}.jpg`, { type: 'image/jpeg' });
}
