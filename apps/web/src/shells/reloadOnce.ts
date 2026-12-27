const KEY = 'chunkReloadAt';
/** Yenileme döngüsü olmasın: bu süre içinde ikinci kez yenilenmez, hata ekranı görünür. */
const COOLDOWN_MS = 60_000;

export function mayReload(last: string | null, now: number): boolean {
  return !last || now - Number(last) > COOLDOWN_MS;
}

/**
 * Yeni dağıtımdan sonra açık kalan eski sürüm, artık sunulmayan bir parçayı isteyebilir.
 * O durumda uygulama bir kez kendiliğinden yenilenir.
 */
export function reloadOnMissingChunk(): void {
  window.addEventListener('vite:preloadError', (event) => {
    if (!navigator.onLine) return;
    try {
      const now = Date.now();
      if (!mayReload(sessionStorage.getItem(KEY), now)) return;
      sessionStorage.setItem(KEY, String(now));
    } catch {
      return; // Depolama kapalıysa döngüyü önleyemeyiz; hata ekranı devreye girer.
    }
    event.preventDefault();
    window.location.reload();
  });
}
