import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { animalIndex, PHOTO_KINDS, type PhotoCall, type PhotoKind, type VoiceItem } from '@suru/ai';
import {
  can,
  checkEarTag,
  type AnimalView,
  type BulkRow,
  type EventType,
  type ISODate,
  type PhotoDraft,
} from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { Sheet } from '../components/Sheet';
import type { EventDraft, VoiceSource } from '../data/records';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { animalLabel } from '../today/taskText';
import { newRow, type RowFields } from './AnimalRows';
import { AnimalsCard } from './AnimalsCard';
import { DraftCard } from './DraftCard';
import { HealthForm } from './HealthForm';
import { interpretCapture, type PhotoCapture } from './interpret';
import { lookupEarTags } from './lookupEarTags';
import { NotebookReview } from './NotebookReview';
import { flushUploads } from './uploads';
import { usePhotoQueue } from './usePhotoQueue';
import { resizeImage } from './resize';

interface Props {
  animals: ReadonlyMap<string, AnimalView>;
  today: ISODate;
  ready: boolean;
  earTags: (animalIds: string[]) => Promise<Record<string, string>>;
  onAddAnimals: (
    rows: Omit<BulkRow, 'id'>[],
    known: Record<string, string>,
    source: VoiceSource,
  ) => void;
  onOpenAnimal: (id: string) => void;
  onSaveDraft: (draft: PhotoDraft, source: VoiceSource) => void;
  /** Defter satırları tek batch'te yazılır. */
  onSaveEvents: (drafts: EventDraft[], source: VoiceSource) => void;
  /** Sağlık fotoğrafı: kayıt ana ekranın onay kartından geçer, görsel onunla eklenir. */
  onHealth: (draft: EventDraft, source: VoiceSource, photo: Blob) => void;
  onManualAnimal: () => void;
}

type View = { capture: PhotoCapture; toolCalls: PhotoCall[] } & (
  | { kind: 'animals'; rows: RowFields[] }
  | { kind: 'known'; animalId: string }
  | { kind: 'draft'; draft: PhotoDraft; lowConfidence: string[] }
  | { kind: 'health' }
  | { kind: 'notebook'; rows: VoiceItem[]; unsupported: EventType[] }
  | { kind: 'message'; text: TrKey }
);

const errorKey = (e: unknown): TrKey =>
  !navigator.onLine
    ? 'photo.error.offline'
    : (e as { code?: string }).code === 'functions/resource-exhausted'
      ? 'photo.error.limit'
      : 'photo.error.failed';

/** Kamera düğmesi: çek ya da seç → model okur → onay. Bu bileşen hiçbir şeyi kendisi yazmaz. */
export function PhotoControl(props: Props) {
  const { animals, today } = props;
  const tenantId = useAuth((s) => s.activeTenantId);
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [view, setView] = useState<View>();
  const userId = useAuth((s) => s.user?.uid);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const queue = usePhotoQueue(tenantId ?? undefined, userId);
  useEffect(() => {
    if (queue.online) void flushUploads().catch((e) => console.error('[fotoğraf yükleme]', e));
  }, [queue.online]);
  const source = (toolCalls: PhotoCall[], changed: string[] = []): VoiceSource => ({
    trace: { kind: 'photo', transcript: '', toolCalls },
    outcome: changed.length ? 'corrected' : 'confirmed',
    correctedFields: changed,
  });

  const knownFor = (tags: readonly string[]) => lookupEarTags(tags, animals, props.earTags);

  const read = async (capture: PhotoCapture) => {
    if (!tenantId) return;
    setView(undefined);
    // Çevrimdışıyken fotoğraf kuyruğa girer; toplu kurulum ekranında okunur.
    if (!navigator.onLine) {
      await queue.add(capture);
      return;
    }
    setReading(true);
    try {
      const { action, toolCalls } = await interpretCapture(tenantId, capture, [
        ...animals.values(),
      ]);
      const base = { capture, toolCalls };
      if (action.kind === 'ear_tag') {
        const idx = animalIndex([]);
        Object.assign(idx.byEarTag, await knownFor([action.earTag]));
        const check = checkEarTag(action.earTag, action.confidence, idx);
        if (check.kind === 'known') setView({ ...base, kind: 'known', animalId: check.animalId });
        else if (role && !can(role, 'animal.createDelete'))
          setView({ ...base, kind: 'message', text: 'form.animal.notAllowed' });
        else
          setView({
            ...base,
            kind: 'animals',
            rows: [
              newRow({
                key: crypto.randomUUID(),
                earTag: check.kind === 'new' ? check.earTag : check.raw,
                name: action.name ?? '',
                lowConfidence: check.kind === 'invalid' || check.lowConfidence,
              }),
            ],
          });
      } else if (action.kind === 'health') setView({ ...base, kind: 'health' });
      else if (action.kind === 'notebook') setView({ ...base, ...action });
      else if (action.kind === 'draft') {
        const allowed =
          !role || can(role, action.draft.kind === 'invoice' ? 'finance.write' : 'event.write');
        setView(
          allowed
            ? { ...base, ...action }
            : { ...base, kind: 'message', text: 'photo.draft.notAllowed' },
        );
      } else setView({ ...base, kind: 'message', text: 'photo.unreadable' });
    } catch (e) {
      console.error('[foto]', e);
      setView({ capture, toolCalls: [], kind: 'message', text: errorKey(e) });
    } finally {
      setReading(false);
    }
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    try {
      await read({ image: await resizeImage(file), recordedOn: today });
    } catch (e) {
      console.error('[foto]', e);
      setView({
        capture: { image: file, recordedOn: today },
        toolCalls: [],
        kind: 'message',
        text: 'photo.unreadable',
      });
    }
  };

  const kinds = (current: View) => (
    <div className="flex flex-col gap-1">
      <p className="t-meta text-steel-text">{t('photo.wrongKind')}</p>
      <div className="flex flex-wrap gap-3">
        {PHOTO_KINDS.map((kind: PhotoKind) => (
          <BigButton
            key={kind}
            variant="secondary"
            className="px-4"
            onClick={() => void read({ ...current.capture, kind })}
          >
            <span className="t-meta">{t(`photo.kind.${kind}`)}</span>
          </BigButton>
        ))}
      </div>
    </div>
  );

  const known = view?.kind === 'known' ? animals.get(view.animalId) : undefined;
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        data-testid="photo-input"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {queue.items.length > 0 && (
        <Link to="/toplu-kurulum" className="t-meta absolute -top-6 right-0 underline">
          {t('photo.queue.waiting', { n: queue.items.length })}
        </Link>
      )}
      <BigButton
        variant="secondary"
        className="w-24 px-2"
        disabled={!props.ready || reading}
        onClick={() => input.current?.click()}
      >
        <span className="t-meta">{t(reading ? 'photo.reading' : 'photo.button')}</span>
      </BigButton>
      {view?.kind === 'animals' && (
        <Sheet title={t('photo.title.animals')} onClose={() => setView(undefined)}>
          <AnimalsCard
            key={view.rows[0]!.key}
            initial={view.rows}
            today={today}
            knownEarTags={(rows) => knownFor(rows.map((r) => r.earTag))}
            onConfirm={(rows, knownTags) => {
              const changed = rows[0]!.earTag !== view.rows[0]!.earTag ? ['earTag'] : [];
              setView(undefined);
              props.onAddAnimals(rows, knownTags, source(view.toolCalls, changed));
            }}
          />
          {kinds(view)}
        </Sheet>
      )}
      {view?.kind === 'known' && (
        <Sheet title={t('photo.title.known')} onClose={() => setView(undefined)}>
          <BigButton
            fullWidth
            onClick={() => {
              setView(undefined);
              props.onOpenAnimal(view.animalId);
            }}
          >
            {t('photo.openAnimal', { name: known ? animalLabel(known) : '' })}
          </BigButton>
          {kinds(view)}
        </Sheet>
      )}
      {view?.kind === 'draft' && (
        <Sheet title={t(`photo.title.${view.draft.kind}`)} onClose={() => setView(undefined)}>
          <DraftCard
            draft={view.draft}
            lowConfidence={view.lowConfidence}
            onConfirm={(draft, changed) => {
              setView(undefined);
              props.onSaveDraft(draft, source(view.toolCalls, changed));
            }}
          />
          {kinds(view)}
        </Sheet>
      )}
      {view?.kind === 'health' && (
        <Sheet title={t('photo.title.health')} onClose={() => setView(undefined)}>
          <HealthForm
            animals={animals}
            today={today}
            onNext={(draft) => {
              setView(undefined);
              props.onHealth(draft, source(view.toolCalls), view.capture.image);
            }}
          />
          {kinds(view)}
        </Sheet>
      )}
      {view?.kind === 'notebook' && (
        <NotebookReview
          rows={view.rows}
          unsupported={view.unsupported}
          animals={animals}
          today={today}
          onClose={() => setView(undefined)}
          onConfirm={(drafts) => {
            setView(undefined);
            props.onSaveEvents(drafts, source(view.toolCalls));
          }}
        />
      )}
      {view?.kind === 'message' && (
        <Sheet title={t(view.text)} onClose={() => setView(undefined)}>
          {kinds(view)}
          <Link to="/toplu-kurulum" className="t-body underline">
            {t('photo.bulk.title')}
          </Link>
          <BigButton variant="text" onClick={props.onManualAnimal}>
            {t('photo.manual')}
          </BigButton>
        </Sheet>
      )}
    </>
  );
}
