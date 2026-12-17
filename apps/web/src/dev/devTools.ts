/** Geliştirme araçları (veri okumayan test sayfaları): yerelde ve `prod` olmayan ortamlarda açık. */
export const DEV_TOOLS_ENABLED: boolean =
  import.meta.env.DEV || import.meta.env.VITE_APP_ENV !== 'prod';
