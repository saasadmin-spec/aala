import type { AiProvider, PhotoCall, PhotoKind, PhotoReader } from '@suru/ai';

/** Yalnızca emulator: canlı model yerine, bağlamdaki ilk hayvana "kızgınlık" kaydı önerir. */
/** Yalnızca emulator: seçilen türe göre sabit bir okuma döner (tür yoksa küpe). */
const PHOTO_FAKES: Record<PhotoKind, PhotoCall> = {
  ear_tag: { tool: 'read_ear_tag', args: { earTag: 'TR340000000999', confidence: 'low' } },
  invoice: {
    tool: 'read_invoice',
    args: { supplier: 'Deneme Yem', total: 1200, lines: [{ name: 'Süt yemi', amount: 1200 }] },
  },
  equipment: { tool: 'read_equipment_plate', args: { brand: 'Deneme', serialNo: 'SN-1' } },
  health: { tool: 'health_photo', args: {} },
  notebook: { tool: 'unreadable', args: {} },
};

export const emulatorProvider: AiProvider & PhotoReader = {
  async readPhoto({ kind }) {
    return { latencyMs: 1, toolCalls: [PHOTO_FAKES[kind ?? 'ear_tag']] };
  },
  async interpret({ context }) {
    const first = [...context.animals].sort((a, b) => a.shortTag.localeCompare(b.shortTag))[0];
    const ref = first?.name ?? first?.shortTag ?? 'Sarıkız';
    // Sağım modu notu varsa: bir bilinen, bir bilinmeyen inek için süt ölçümü.
    if (context.notes?.some((n) => n.startsWith('Sağım modu'))) {
      const measurements = [
        { animalRef: ref, liters: 14 },
        { animalRef: 'Karaca', liters: 9.5 },
      ];
      return {
        latencyMs: 1,
        toolCalls: [
          {
            tool: 'record_events',
            args: {
              transcript: `${ref} on dört, Karaca dokuz buçuk`,
              events: [
                {
                  type: 'milk_session',
                  animalRefs: [],
                  date: context.today,
                  payload: { measurements },
                },
              ],
            },
          },
        ],
      };
    }
    const transcript = `${ref} kızgınlık gösterdi`;
    return {
      latencyMs: 1,
      toolCalls: [
        {
          tool: 'record_events',
          args: {
            transcript,
            events: [
              { type: 'heat_observed', animalRefs: [ref], date: context.today, payload: {} },
            ],
          },
        },
      ],
    };
  },
};
