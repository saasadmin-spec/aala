import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { TenantDocSchema } from '@suru/domain';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, getStorageInstance } from '../firebase/client';
import { logoPathFor, type ProfileService } from './profileEditStore';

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
  async uploadLogo(tenantId, blob) {
    await uploadBytes(ref(getStorageInstance(), logoPathFor(tenantId)), blob, {
      contentType: blob.type,
    });
  },
  async deleteLogo(tenantId) {
    await deleteObject(ref(getStorageInstance(), logoPathFor(tenantId)));
  },
  async logoUrl(tenantId) {
    return getDownloadURL(ref(getStorageInstance(), logoPathFor(tenantId)));
  },
};
