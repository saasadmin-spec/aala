/** Ortadan kare kırpma: kaynak boyutundan `{ sx, sy, side }` (saf; birim testli). */
export function squareCrop(
  width: number,
  height: number,
): { sx: number; sy: number; side: number } {
  const side = Math.min(width, height);
  return { sx: Math.floor((width - side) / 2), sy: Math.floor((height - side) / 2), side };
}

export const LOGO_SIZE = 256;
/** Seçilen dosya için üst sınır (tarayıcı belleğini korur); sonuç zaten ~10–40 KB'dır. */
export const MAX_SOURCE_BYTES = 15 * 1024 * 1024;

/**
 * Seçilen görseli kare kırpıp 256 px'e küçültür; WebP, desteklenmiyorsa JPEG üretir (storage
 * kuralı yalnızca bu ikisini ve ≤ 200 KB'ı kabul eder). Görsel değilse/açılamıyorsa hata fırlatır.
 */
export async function prepareLogo(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.size > MAX_SOURCE_BYTES) {
    throw new Error('unsupported');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const { sx, sy, side } = squareCrop(bitmap.width, bitmap.height);
    if (side === 0) throw new Error('empty');
    const canvas = document.createElement('canvas');
    canvas.width = LOGO_SIZE;
    canvas.height = LOGO_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, LOGO_SIZE, LOGO_SIZE);
    const toBlob = (type: string, q: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, q));
    let blob = await toBlob('image/webp', 0.85);
    if (blob?.type !== 'image/webp') blob = await toBlob('image/jpeg', 0.85);
    if (!blob || blob.size > 200 * 1024) throw new Error('encode');
    return blob;
  } finally {
    bitmap.close();
  }
}
