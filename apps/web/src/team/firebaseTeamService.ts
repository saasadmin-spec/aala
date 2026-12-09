import { collection, deleteDoc, doc, getDocs, limit, query, updateDoc } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import {
  InviteDocSchema,
  MAX_MEMBERS,
  MAX_OPEN_INVITES,
  MemberDocSchema,
  timestampIstanbul,
  type InviteRole,
} from '@suru/domain';
import { app, db } from '../firebase/client';
import { countReads } from '../firebase/readCounter';
import type { TeamInvite, TeamMember, TeamService } from './teamStore';

const functions = getFunctions(app, 'europe-west1'); // emulator bağlantısı auth servisinde yapılır (aynı örnek)

/** Doküman kimliği: kodun SHA-256 özeti (sunucuyla aynı; iptal için gerekir). */
async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const firebaseTeamService: TeamService = {
  async listMembers(tenantId) {
    const snap = await getDocs(
      query(collection(db, 'tenants', tenantId, 'members'), limit(MAX_MEMBERS)),
    );
    countReads(snap.size, 'members');
    const out: TeamMember[] = [];
    for (const d of snap.docs) {
      const p = MemberDocSchema.safeParse(d.data());
      if (p.success) {
        out.push({
          uid: d.id,
          role: p.data.role,
          joinedAt: p.data.joinedAt,
          ...(p.data.displayName !== undefined && { displayName: p.data.displayName }),
        });
      }
    }
    return out.sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
  },

  async listInvites(tenantId) {
    const snap = await getDocs(
      query(collection(db, 'tenants', tenantId, 'invites'), limit(MAX_OPEN_INVITES * 2)),
    );
    countReads(snap.size, 'invites');
    const now = timestampIstanbul(new Date());
    const out: TeamInvite[] = [];
    for (const d of snap.docs) {
      const p = InviteDocSchema.safeParse(d.data());
      if (p.success && p.data.expiresAt > now) {
        out.push({ id: d.id, role: p.data.role, expiresAt: p.data.expiresAt });
      }
    }
    return out.sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
  },

  async setRole(tenantId, uid, role) {
    await updateDoc(doc(db, 'tenants', tenantId, 'members', uid), { role });
  },
  async removeMember(tenantId, uid) {
    await deleteDoc(doc(db, 'tenants', tenantId, 'members', uid));
  },
  async revokeInvite(tenantId, inviteId) {
    await deleteDoc(doc(db, 'tenants', tenantId, 'invites', inviteId));
  },

  async createInvite(tenantId, role: InviteRole) {
    const call = httpsCallable<
      { tenantId: string; role: InviteRole },
      { code: string; expiresAt: string }
    >(functions, 'createInvite');
    const { code, expiresAt } = (await call({ tenantId, role })).data;
    return { code, expiresAt, inviteId: await sha256Hex(code) };
  },
};
