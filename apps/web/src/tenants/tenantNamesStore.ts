import { createStore, type StoreApi } from 'zustand/vanilla';

export interface TenantNamesService {
  /** İşletme adı (`profile.farmName`); yoksa/okunamazsa `null`. Tek `getDoc`. */
  loadName(tenantId: string): Promise<string | null>;
}

export interface TenantNamesState {
  names: Record<string, string>;
}
export interface TenantNamesActions {
  /** Henüz bilinmeyen işletmelerin adlarını okur (oturum başına işletme başına 1 okuma). */
  load(tenantIds: readonly string[]): Promise<void>;
}
export type TenantNamesStore = StoreApi<TenantNamesState & TenantNamesActions>;

export function createTenantNamesStore(service: TenantNamesService): TenantNamesStore {
  const requested = new Set<string>(); // devam eden ve tamamlanan istekler: tekrar okunmaz
  return createStore<TenantNamesState & TenantNamesActions>()((set) => ({
    names: {},
    async load(tenantIds) {
      const missing = tenantIds.filter((id) => !requested.has(id));
      for (const id of missing) requested.add(id);
      await Promise.all(
        missing.map(async (id) => {
          try {
            const name = await service.loadName(id);
            if (name) set((s) => ({ names: { ...s.names, [id]: name } }));
          } catch {
            requested.delete(id); // geçici hata: sonraki açılışta yeniden denenir
          }
        }),
      );
    },
  }));
}
