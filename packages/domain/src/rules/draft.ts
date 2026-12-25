import type { TaskDraft } from '../schemas/task';
import type { RuleContext } from './types';

/** `dedupeKey` = `ruleId:targetId:cycleKey`; aynı döngünün görevi iki kez üretilmez. */
export function draft(
  ctx: RuleContext,
  ruleId: string,
  cycleKey: string,
  fields: Pick<TaskDraft, 'kind' | 'dueDate' | 'titleKey'> &
    Partial<Pick<TaskDraft, 'windowEnd' | 'params' | 'protocolRef'>>,
): TaskDraft {
  return {
    ruleId,
    dedupeKey: `${ruleId}:${ctx.animal.id}:${cycleKey}`,
    animalId: ctx.animal.id,
    ...fields,
    params: fields.params ?? {},
  };
}
