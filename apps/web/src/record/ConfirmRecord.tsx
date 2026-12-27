import { useEffect, useState } from 'react';
import {
  allowedMilkings,
  defaultSettings,
  validateDraft,
  type AnimalView,
  type ISODate,
  type Summary,
  applyMeter,
  type Meter,
} from '@suru/domain';
import { ConfirmationSheet } from '../components/ConfirmationSheet';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import type { EventDraft } from '../data/records';
import { reportFailure, useRecords } from '../data/useRecords';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { dateLabel } from '../today/dates';
import { animalLabel } from '../today/taskText';
import { draftDetail } from './draftDetail';

export interface ConfirmChoice {
  label: string;
  /** Seçilince taslaklara uygulanır ve kaydedilir. */
  apply: (draft: EventDraft) => EventDraft;
}

interface Props {
  drafts: EventDraft[];
  animals: ReadonlyMap<string, AnimalView | Summary['animals'][string]>;
  today: ISODate;
  /** Ekipman kayıtlarında makine ve bakım adları. */
  equipment?: readonly {
    id: string;
    name: string;
    plans: readonly { id: string; title: string }[];
  }[];
  choices?: ConfirmChoice[];
  /** Fotoğraftan net okunamayan satırlar. */
  lowConfidence?: (draft: EventDraft) => boolean;
  /** Sesli kayıtta duyulan cümle ve ek uyarılar. */
  heard?: string;
  extraNotes?: string[];
  /** Kartı konuşarak düzeltme; elle düzeltmeye geçilince gizlenir. */
  voice?: { label: string; onPress: () => void };
  /** Kayıt yazmadan ikinci seçenek (ör. "Yalnızca kapat"). */
  secondary?: { label: string; onPick: () => void };
  onConfirm: (drafts: EventDraft[]) => void;
  onCancel: () => void;
}

const sentence = (d: EventDraft) => t(`event.${d.type}` as TrKey);

/** Yapay zekâ ya da form çıktısı yalnızca bu karttan geçerek yazılır (CLAUDE.md ilke 2). */
export function ConfirmRecord(props: Props) {
  const { animals, today, choices, secondary, onConfirm, onCancel } = props;
  const [drafts, setDrafts] = useState(props.drafts);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const records = useRecords();
  const [replaced, setReplaced] = useState<string[]>([]);
  const [milkingsPerDay, setMilkingsPerDay] = useState(defaultSettings.milkingsPerDay);
  const [meter, setMeter] = useState<Meter>();
  const hasSession = props.drafts.some((d) => d.type === 'milk_session');
  useEffect(() => {
    if (!hasSession) return;
    void records?.settings().then((s) => setMilkingsPerDay(s.milkingsPerDay), reportFailure);
    void records?.meter().then(setMeter, reportFailure);
  }, [records, hasSession]);
  useEffect(() => {
    let current = true;
    records
      ?.replacedBy(drafts)
      .then((found) => {
        const lines = found.map((e) =>
          e.type === 'herd_milk_total'
            ? t('milking.tank.replaces', {
                n: (e.payload as { liters: number }).liters.toLocaleString('tr-TR'),
              })
            : t('milking.review.merge'),
        );
        if (current) setReplaced(lines);
      })
      .catch(reportFailure);
    return () => {
      current = false;
    };
  }, [records, drafts]);

  const checks = drafts.map((d) => validateDraft(d, animals.get(d.animalIds?.[0] ?? ''), today));
  const issues = [...new Set(checks.flatMap((c) => [...c.errors, ...c.warnings]))];
  const slotOf = (d: EventDraft) => (d.payload as { milking?: string }).milking;
  // Geçmiş güne ait inek ölçümünde sağım tahmin edilmez; seçilmeden onaylanamaz.
  const slotMissing = drafts.some((d) => d.type === 'milk_session' && !slotOf(d));
  const blocked = slotMissing || checks.some((c) => c.errors.length > 0) || drafts.length === 0;
  const save = (next: EventDraft[]) => {
    setBusy(true);
    onConfirm(next);
  };
  const update = (i: number, patch: Partial<EventDraft>) =>
    setDrafts(drafts.map((d, j) => (j === i ? ({ ...d, ...patch } as EventDraft) : d)));
  const herd = [...animals].map(([value, a]) => ({ value, label: animalLabel(a) }));

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <div aria-hidden="true" className="absolute inset-0 bg-ink opacity-40" />
      <div className="relative flex max-h-full w-full max-w-xl items-end">
        <ConfirmationSheet
          rows={drafts.map((d, i) => {
            const animal = animals.get(d.animalIds?.[0] ?? '');
            const names = (d.animalIds ?? []).flatMap((id) => {
              const a = animals.get(id);
              return a ? [a.name ?? a.tag ?? t('animal.untagged')] : [];
            });
            const machine = props.equipment?.find(
              (e) => e.id === (d as { equipmentId?: string }).equipmentId,
            );
            const planId = (d.payload as { planId?: string }).planId;
            // Hangi bakımın yazılacağı görünmeli: plana bağlı değilse onarımdır.
            const plan =
              d.type === 'maintenance_done'
                ? (machine?.plans.find((p) => p.id === planId)?.title ??
                  t('equipment.event.repair'))
                : undefined;
            // Açıklama duyulan cümlenin ya da bakım adının tekrarıysa yinelenmez.
            const { description, ...others } = d.payload as { description?: string };
            const repeats = description === props.heard || description === plan;
            const shown = repeats ? ({ ...d, payload: others } as EventDraft) : d;
            const detail = [plan, draftDetail(applyMeter(shown, meter), animals, today)]
              .filter(Boolean)
              .join(' · ');
            return {
              id: String(i),
              ...(props.lowConfidence?.(d) && { lowConfidence: true }),
              ...(detail && { detail }),
              ...(d.animalIds?.length && {
                tag: { shortTag: animal?.tag ?? '—', stage: animal?.stage ?? 'suckling_calf' },
              }),
              sentence: machine
                ? `${machine.name}: ${sentence(d)}`
                : names.length > 0
                  ? `${names.join(', ')}: ${sentence(d)}`
                  : sentence(d),
              dateLabel: dateLabel(d.date, today),
            };
          })}
          notes={[
            ...issues.map((i) => t(`issue.${i}`)),
            ...replaced,
            ...(slotMissing ? [t('milking.slot.required')] : []),
            ...(props.extraNotes ?? []),
          ]}
          {...(props.heard && { heard: props.heard })}
          disabled={busy || blocked}
          {...(choices && {
            choices: choices.map((c) => ({
              label: c.label,
              onPick: () => save(drafts.map(c.apply)),
            })),
          })}
          onConfirm={() => save(drafts)}
          {...(!editing && { onEdit: () => setEditing(true) })}
          onCancel={onCancel}
        >
          {drafts.map((d, i) =>
            d.type === 'milk_session' && (editing || !slotOf(d)) ? (
              <SelectField
                key={`milking-${i}`}
                id={`milking-${i}`}
                label={t('milking.slot')}
                value={slotOf(d) ?? ''}
                onChange={(v) =>
                  v && update(i, { payload: { ...(d.payload as object), milking: v } } as never)
                }
                options={[
                  { value: '', label: t('form.choose') },
                  ...allowedMilkings(milkingsPerDay).map((value) => ({
                    value,
                    label: t(`milking.slot.${value}`),
                  })),
                ]}
              />
            ) : null,
          )}
          {editing &&
            drafts.map((d, i) => (
              <div key={i} className="mt-3 flex flex-wrap items-end gap-3">
                {d.animalIds?.length === 1 && d.type !== 'milk_session' && (
                  <SelectField
                    id={`animal-${i}`}
                    label={t('form.animal')}
                    value={d.animalIds[0]!}
                    onChange={(id) => update(i, { animalIds: [id] })}
                    options={herd}
                  />
                )}
                <TextField
                  type="date"
                  id={`date-${i}`}
                  label={`${sentence(d)}: ${t('record.date')}`}
                  value={d.date}
                  max={today}
                  onChange={(v) => v && update(i, { date: v })}
                  className="flex-1"
                />
                {drafts.length > 1 && (
                  <BigButton
                    variant="text"
                    onClick={() => setDrafts(drafts.filter((_, j) => j !== i))}
                  >
                    {t('sheet.remove')}
                  </BigButton>
                )}
              </div>
            ))}
          {props.voice && !editing && (
            <BigButton variant="secondary" fullWidth onClick={props.voice.onPress} className="mt-3">
              {props.voice.label}
            </BigButton>
          )}
          {secondary && (
            <BigButton variant="secondary" fullWidth onClick={secondary.onPick} className="mt-3">
              {secondary.label}
            </BigButton>
          )}
        </ConfirmationSheet>
      </div>
    </div>
  );
}
