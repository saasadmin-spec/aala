import { doc, getDoc } from 'firebase/firestore';
import { useStore } from 'zustand';
import { db } from '../firebase/client';
import { countReads } from '../firebase/readCounter';
import {
  createTenantNamesStore,
  type TenantNamesActions,
  type TenantNamesState,
} from './tenantNamesStore';

export const tenantNamesStore = createTenantNamesStore({
  async loadName(tenantId) {
    countReads(1, 'tenants/{t} (ad)');
    const snap = await getDoc(doc(db, 'tenants', tenantId));
    const name: unknown = snap.data()?.profile?.farmName;
    return typeof name === 'string' && name.trim() !== '' ? name : null;
  },
});

export function useTenantNames<T>(selector: (s: TenantNamesState & TenantNamesActions) => T): T {
  return useStore(tenantNamesStore, selector);
}
