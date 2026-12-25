import type { AiProvider } from '@suru/ai';

/** Yalnızca emulator: canlı model yerine, bağlamdaki ilk hayvana "kızgınlık" kaydı önerir. */
export const emulatorProvider: AiProvider = {
  async interpret({ context }) {
    const first = [...context.animals].sort((a, b) => a.shortTag.localeCompare(b.shortTag))[0];
    const ref = first?.name ?? first?.shortTag ?? 'Sarıkız';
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
