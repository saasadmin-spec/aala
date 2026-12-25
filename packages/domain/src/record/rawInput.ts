import { addDays, type ISODate } from '../date';
import type { WriteOp } from './ops';

/** Ses girdisinin izi (docs/04): 90 gün sonra silinir. Ses dosyası saklanmaz. */
export const RAW_INPUT_TTL_DAYS = 90;

export interface VoiceTrace {
  /** Fotoğraf izinde döküm yoktur. */
  kind?: 'voice' | 'photo';
  transcript: string;
  toolCalls: readonly { tool: string; args: Record<string, unknown> }[];
}

export type RawInputOutcome = 'confirmed' | 'corrected' | 'rejected';

interface Draft {
  type: string;
  date: string;
  animalIds?: string[] | undefined;
  payload: unknown;
}

/** Öneri ile onaylanan kayıt arasında değişen alanlar (düzeltme oranını ölçmek için). */
export function correctedFields(proposed: readonly Draft[], saved: readonly Draft[]): string[] {
  const changed = new Set<string>();
  if (proposed.length !== saved.length) changed.add('rows');
  else
    proposed.forEach((before, i) => {
      for (const key of ['type', 'date', 'animalIds', 'payload'] as const)
        if (JSON.stringify(before[key]) !== JSON.stringify(saved[i]![key])) changed.add(key);
    });
  return [...changed].sort();
}

export function planRawInput(
  id: string,
  trace: VoiceTrace,
  result: { outcome: RawInputOutcome; correctedFields?: readonly string[] },
  by: { userId: string; today: ISODate; now: string },
): WriteOp {
  return {
    op: 'set',
    path: `rawInputs/${id}`,
    data: {
      kind: trace.kind ?? 'voice',
      transcript: trace.transcript,
      // Firestore iç içe dizileri kabul etmez; araç çağrıları metin olarak saklanır.
      toolCalls: JSON.stringify(trace.toolCalls),
      outcome: result.outcome,
      correctedFields: [...(result.correctedFields ?? [])],
      createdBy: by.userId,
      createdAt: by.now,
      expiresAt: `${addDays(by.today, RAW_INPUT_TTL_DAYS)}${by.now.slice(10)}`,
    },
  };
}
