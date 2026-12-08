/**
 * Turns an uploaded picture into a JPEG data URI of an exact size (so every poster fits its place in the app) and small enough to
 * store in the database (under ~380 KB, by lowering the quality when needed).
 *  - 'fill': the picture covers the whole poster; the edges that do not fit are cropped.
 *  - 'whole': the whole picture is shown, centred, on a blurred copy of itself.
 */
export type FitMode = 'fill' | 'whole';
export const MAX_POSTER_CHARS = 380000;

export async function fileToPoster(file: File, w: number, h: number, fit: FitMode): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose a picture (JPG, PNG or WebP).');
  const bmp = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot process pictures.');
  ctx.fillStyle = '#260000';
  ctx.fillRect(0, 0, w, h);
  const cover = Math.max(w / bmp.width, h / bmp.height);
  if (fit === 'whole') {
    try { ctx.filter = 'blur(24px)'; } catch { /* older browsers: plain background */ }
    ctx.drawImage(bmp, (w - bmp.width * cover) / 2, (h - bmp.height * cover) / 2, bmp.width * cover, bmp.height * cover);
    ctx.filter = 'none';
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, 0, w, h);
    const contain = Math.min(w / bmp.width, h / bmp.height);
    ctx.drawImage(bmp, (w - bmp.width * contain) / 2, (h - bmp.height * contain) / 2, bmp.width * contain, bmp.height * contain);
  } else {
    ctx.drawImage(bmp, (w - bmp.width * cover) / 2, (h - bmp.height * cover) / 2, bmp.width * cover, bmp.height * cover);
  }
  bmp.close();
  let q = 0.86;
  let out = canvas.toDataURL('image/jpeg', q);
  while (out.length > MAX_POSTER_CHARS && q > 0.42) { q -= 0.06; out = canvas.toDataURL('image/jpeg', q); }
  if (out.length > MAX_POSTER_CHARS) throw new Error('This picture is too detailed to store. Please use a simpler or smaller picture.');
  return out;
}
