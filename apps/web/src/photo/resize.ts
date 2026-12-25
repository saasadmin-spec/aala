/** docs/04: uzun kenar ≤ 1600 px, JPEG ~0.7. */
export const MAX_EDGE = 1600;
const QUALITY = 0.7;

/** En-boy oranını koruyarak küçültür; küçük görsel büyütülmez. */
export function targetSize(width: number, height: number, max = MAX_EDGE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Telefonun yön bilgisi uygulanır; konum gibi üst veriler yeni görsele taşınmaz. */
export async function resizeImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { width, height } = targetSize(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Görsel küçültülemedi'))),
      'image/jpeg',
      QUALITY,
    ),
  );
}
