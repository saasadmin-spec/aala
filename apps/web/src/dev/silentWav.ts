/** Sessiz 8 kHz mono WAV: kulaklık (medya) olaylarını sayfaya getirmek için döngüde çalınır. */
export function silentWav(seconds: number): Blob {
  const rate = 8000;
  const size = rate * seconds * 2;
  const view = new DataView(new ArrayBuffer(44 + size));
  const text = (at: number, s: string) =>
    [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + size, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, size, true);
  return new Blob([view], { type: 'audio/wav' });
}
