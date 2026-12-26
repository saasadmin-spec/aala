import {
  planDigest,
  slotOf,
  SummarySchema,
  timestampIstanbul,
  todayIstanbul,
  UserDocSchema,
  type Digest,
  type Role,
} from '@suru/domain';
// Görev adları uygulamayla aynı yerden gelir; dağıtım paketine gömülür.
import { tr } from '../../../apps/web/src/i18n/tr';

/** Bildirimde adıyla sayılan iş sayısı. */
const LISTED = 3;

export interface Message {
  title: string;
  body: string;
  /** Dokununca açılacak uygulama yolu. */
  url: string;
}

export interface DigestStore {
  /** Bu dilimde bildirim isteyen kullanıcılar. */
  usersAt(slot: string): Promise<{ uid: string; data: unknown }[]>;
  summary(tenantId: string): Promise<unknown>;
  markSent(uid: string, today: string): Promise<void>;
  removeDevices(uid: string, deviceIds: readonly string[]): Promise<void>;
}

export interface DigestDeps {
  store: DigestStore;
  /** Kullanıcının işletme → rol eşlemesi (custom claims). */
  roles(uid: string): Promise<Record<string, Role>>;
  /** Geçersizleşmiş (silinecek) anahtarların sıralarını döner. */
  send(tokens: string[], message: Message): Promise<number[]>;
  now: () => Date;
}

const fill = (key: string, params: Record<string, string | number>) =>
  ((tr as Record<string, string>)[key] ?? key).replace(/\{(\w+)\}/g, (match, name: string) =>
    String(params[name] ?? match),
  );

export function digestMessage(digest: Digest): Message {
  const listed = digest.items.slice(0, LISTED).map((i) => {
    const text = fill(i.titleKey, i.params);
    return i.animal ? `${i.animal}: ${text}` : text;
  });
  const rest = digest.count - listed.length;
  if (rest > 0) listed.push(fill('notify.more', { n: rest }));
  const only = digest.count === 1 ? digest.items[0]?.animalId : undefined;
  return {
    title: fill('notify.title', { n: digest.count }),
    body: listed.join('\n'),
    url: only ? `/hayvan/${only}` : '/',
  };
}

/** Saati gelen kullanıcılara işletme başına en çok bir bildirim; aynı gün yinelenmez. */
export async function sendDigestsCore(deps: DigestDeps): Promise<{ sent: number; failed: number }> {
  const now = deps.now();
  const today = todayIstanbul(now);
  const users = await deps.store.usersAt(slotOf(timestampIstanbul(now).slice(11, 16)));
  const summaries = new Map<string, Promise<unknown>>();
  let sent = 0;
  let failed = 0;

  for (const { uid, data } of users) {
    // Bir kullanıcıdaki hata ötekilerin bildirimini engellemesin.
    try {
      const user = UserDocSchema.safeParse(data);
      if (!user.success || user.data.lastDigestOn === today) continue;
      let devices = Object.entries(user.data.push?.devices ?? {});
      if (devices.length === 0) continue;
      let delivered = false;
      for (const [tenantId, role] of Object.entries(await deps.roles(uid))) {
        if (devices.length === 0) break;
        if (!summaries.has(tenantId)) summaries.set(tenantId, deps.store.summary(tenantId));
        const summary = SummarySchema.safeParse(await summaries.get(tenantId));
        const digest = summary.success ? planDigest(summary.data, today, role) : undefined;
        if (!digest) continue;
        const dead = new Set(
          await deps.send(
            devices.map(([, d]) => d.token),
            digestMessage(digest),
          ),
        );
        if (dead.size < devices.length) delivered = true;
        if (dead.size > 0) {
          await deps.store.removeDevices(
            uid,
            devices.filter((_, i) => dead.has(i)).map(([id]) => id),
          );
          devices = devices.filter((_, i) => !dead.has(i));
        }
      }
      if (delivered) {
        await deps.store.markSent(uid, today);
        sent++;
      }
    } catch {
      failed++;
    }
  }
  return { sent, failed };
}
