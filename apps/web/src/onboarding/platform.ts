/** iPhone/iPad tarayıcısında (ana ekrana eklenmemiş) mı? Bildirim için ana ekrana ekleme rehberi gösterilir. */
export function needsIosInstallGuide(
  nav: { userAgent: string; standalone?: boolean } = navigator as Navigator & {
    standalone?: boolean;
  },
): boolean {
  return /iPhone|iPad|iPod/.test(nav.userAgent) && nav.standalone !== true;
}
