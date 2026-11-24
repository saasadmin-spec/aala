import { tr, type TrKey } from './tr';

/** Basit çeviri yardımcısı. `{ad}` yer tutucularını `params` ile doldurur. */
export function t(key: TrKey, params?: Record<string, string | number>): string {
  const template: string = tr[key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}
