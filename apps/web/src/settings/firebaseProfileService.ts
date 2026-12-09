import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { TenantDocSchema } from '@suru/domain';
import { db } from '../firebase/client';
import type { ProfileService } from './profileEditStore';

/** Tek `getDoc` ve tek `updateDoc`; canlı dinleyici yok (CLAUDE.md Firestore kuralları). */
export const firebaseProfileService: ProfileService = {
  async load(tenantId) {
    const snap = await getDoc(doc(db, 'tenants', tenantId));
    if (!snap.exists()) return null;
    const parsed = TenantDocSchema.safeParse(snap.data());
    return parsed.success ? parsed.data : null;
  },
  async save(tenantId, update) {
    await updateDoc(doc(db, 'tenants', tenantId), { ...update });
  },
};
