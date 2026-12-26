/** docs/04: uzun kenar ≤ 1600 px, JPEG ~0.7. */
export const MAX_EDGE = 1600;
/** Storage kuralı 500 KB: sığmazsa kalite düşürülür. */
const QUALITIES = [0.7, 0.55, 0.4, 0.3];
export const MAX_BYTES = 500 * 1024;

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
  const encode = (quality: number) =>
    new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Görsel küçültülemedi'))),
        'image/jpeg',
        quality,
      ),
    );
  let blob = await encode(QUALITIES[0]!);
  for (const quality of QUALITIES.slice(1)) {
    if (blob.size <= MAX_BYTES) break;
    blob = await encode(quality);
  }
  return blob;
}
