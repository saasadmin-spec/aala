import { z } from 'zod';
import type { ISODate } from '../date';
import type { Summary } from '../schemas/summary';
import type { Role } from '../schemas/tenant';

/** Bildirim saatleri yarım saatlik dilimlerdir (gönderim işlevi 30 dakikada bir çalışır). */
const SLOT = /^([01]\d|2[0-3]):(00|30)$/;
export const PUSH_OFF = 'off';
export const PUSH_DEVICE_LIMIT = 10;

export const PushSchema = z
  .object({
    /** `HH:00` / `HH:30` (Europe/Istanbul) ya da kapalıysa `off`. */
    slot: z.union([z.string().regex(SLOT), z.literal(PUSH_OFF)]).optional(),
    /** Cihaz kimliği (anahtarın özeti) → FCM anahtarı. */
    devices: z
      .record(z.string(), z.object({ token: z.string().min(1), updatedAt: z.string() }).strict())
      .optional(),
  })
  .strict();
export type Push = z.infer<typeof PushSchema>;

/** `HH:MM` → içinde bulunduğu yarım saatlik dilim. */
export function slotOf(time: string): string {
  const [h = '00', m = '00'] = time.split(':');
  return `${h.padStart(2, '0')}:${Number(m) < 30 ? '00' : '30'}`;
}

export const PUSH_SLOTS: readonly string[] = Array.from({ length: 48 }, (_, i) =>
  slotOf(`${Math.floor(i / 2)}:${i % 2 ? '30' : '00'}`),
);

export interface DigestItem {
  titleKey: string;
  params: Record<string, string | number>;
  animalId?: string;
  /** Hayvanın adı, yoksa küpenin son 4 hanesi. */
  animal?: string;
}

export interface Digest {
  count: number;
  /** Önem sırasıyla tümü; metinde ilk birkaçı kullanılır. */
  items: DigestItem[];
}

/** Veteriner yalnızca üreme ve buzağı sağlığı işlerini alır. */
const VET_PREFIXES = ['task.repro', 'task.dry04', 'task.calf'];
/** Gecikmesi beklemeyecek işler başa alınır. */
const CRITICAL = new Set(['task.dry04']);

const forRole = (role: Role, titleKey: string) =>
  role === 'advisor' ? false : role !== 'vet' || VET_PREFIXES.some((p) => titleKey.startsWith(p));

/**
 * Sabah bildirimine girecek işler: bugün vadesi gelen ve gecikmiş görevler. Ertelenenler ve
 * kurulum kartları girmez. İş yoksa `undefined` (bildirim gönderilmez).
 */
export function planDigest(summary: Summary, today: ISODate, role: Role): Digest | undefined {
  const rank = (t: { titleKey: string; kind: string }) =>
    CRITICAL.has(t.titleKey) ? 0 : t.kind === 'warning' ? 1 : 2;
  const tasks = Object.entries(summary.tasks)
    .filter(
      ([, t]) =>
        t.dueDate <= today &&
        (t.snoozedUntil === undefined || t.snoozedUntil <= today) &&
        !t.titleKey.startsWith('setup.') &&
        forRole(role, t.titleKey),
    )
    // En yeni vade önce: aylardır bekleyen iş her sabah mesajın başını tutmasın.
    .sort(
      ([ida, a], [idb, b]) =>
        rank(a) - rank(b) || b.dueDate.localeCompare(a.dueDate) || ida.localeCompare(idb),
    );
  if (tasks.length === 0) return undefined;
  return {
    count: tasks.length,
    items: tasks.map(([, t]) => {
      const animal = t.animalId ? summary.animals[t.animalId] : undefined;
      const label = animal?.name ?? animal?.tag;
      return {
        titleKey: t.titleKey,
        params: t.params,
        ...(t.animalId !== undefined && { animalId: t.animalId }),
        ...(label !== undefined && { animal: label }),
      };
    }),
  };
}
