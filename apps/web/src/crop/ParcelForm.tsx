import { useState } from 'react';
import { areaDecare, parseAmount, parseBoundary, type GeoPoint, type Parcel } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';
import { LazyMap } from './LazyMap';

const CADASTRAL = ['province', 'district', 'village', 'block', 'parcelNo'] as const;
const decimal = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 });

interface Props {
  id: string;
  parcel?: Parcel;
  onSave: (parcel: Parcel) => void;
  onCancel: () => void;
}

export function ParcelForm({ id, parcel, onSave, onCancel }: Props) {
  const [name, setName] = useState(parcel?.name ?? '');
  const [aliases, setAliases] = useState(parcel?.aliases.join(', ') ?? '');
  const [ownership, setOwnership] = useState<Parcel['ownership']>(parcel?.ownership ?? 'owned');
  const [points, setPoints] = useState<GeoPoint[]>(parcel?.boundary ?? []);
  const [area, setArea] = useState(parcel ? decimal(parcel.areaDecare) : '');
  const [cadastral, setCadastral] = useState<Record<string, string>>(parcel?.cadastral ?? {});
  const [active, setActive] = useState(parcel?.active ?? true);
  const [problem, setProblem] = useState<'gps' | 'file'>();

  /** Sınır değişince alan yeniden hesaplanır; kullanıcı tapu alanını elle yazabilir. */
  const change = (next: GeoPoint[]) => {
    setPoints(next);
    setProblem(undefined);
    if (next.length >= 3) setArea(decimal(areaDecare(next)));
  };
  const here = () =>
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => change([...points, { lat: coords.latitude, lng: coords.longitude }]),
      () => setProblem('gps'),
      { enableHighAccuracy: true, timeout: 20000 },
    );
  const upload = async (file: File | undefined) => {
    if (!file) return;
    const found = file.size < 1_000_000 ? parseBoundary(await file.text()) : undefined;
    if (found) change(found);
    else setProblem('file');
  };

  const size = parseAmount(area);
  const save = () => {
    const filled = Object.fromEntries(
      CADASTRAL.flatMap((k) => (cadastral[k]?.trim() ? [[k, cadastral[k].trim()]] : [])),
    );
    onSave({
      ...parcel,
      id,
      name: name.trim(),
      aliases: aliases
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
      areaDecare: size!,
      ownership,
      active,
      cadastral: Object.keys(filled).length ? filled : undefined,
      boundary: points.length >= 3 ? points : undefined,
    });
  };

  return (
    <section className="flex flex-col gap-3">
      <TextField id="parcel-name" label={t('parcel.name')} value={name} onChange={setName} />
      <TextField
        id="parcel-aliases"
        label={t('parcel.aliases')}
        value={aliases}
        onChange={setAliases}
      />
      <SelectField
        id="parcel-ownership"
        label={t('parcel.ownership')}
        value={ownership}
        onChange={(v) => setOwnership(v as Parcel['ownership'])}
        options={(['owned', 'leased'] as const).map((value) => ({
          value,
          label: t(`parcel.ownership.${value}`),
        }))}
      />
      <p className="t-meta text-steel-text">{t('parcel.map.hint')}</p>
      <LazyMap points={points} label={t('parcel.map')} onAdd={(p) => change([...points, p])} />
      <BigButton variant="secondary" fullWidth onClick={here}>
        {t('parcel.map.here')}
      </BigButton>
      {points.length > 0 && (
        <div className="flex flex-col">
          <BigButton variant="text" onClick={() => change(points.slice(0, -1))}>
            {t('parcel.map.undo')}
          </BigButton>
          <BigButton variant="text" onClick={() => change([])}>
            {t('parcel.map.clear')}
          </BigButton>
        </div>
      )}
      <label className="t-body flex min-h-touch cursor-pointer items-center underline">
        {t('parcel.map.upload')}
        <input
          type="file"
          // `accept` yok: iOS .kml/.geojson uzantılarını tanımayıp dosyayı soluk gösteriyor.
          // İçerik okunduktan sonra doğrulanır.
          className="sr-only"
          onChange={(e) => void upload(e.target.files?.[0])}
        />
      </label>
      {problem && (
        <p role="alert" className="t-body text-alarm">
          {t(`parcel.error.${problem}`)}
        </p>
      )}
      <TextField
        id="parcel-area"
        label={t('parcel.area')}
        inputMode="decimal"
        value={area}
        onChange={setArea}
      />
      {CADASTRAL.map((key) => (
        <TextField
          key={key}
          id={`parcel-${key}`}
          label={t(`parcel.cadastral.${key}`)}
          value={cadastral[key] ?? ''}
          onChange={(v) => setCadastral({ ...cadastral, [key]: v })}
        />
      ))}
      {parcel && (
        <SelectField
          id="parcel-active"
          label={t('parcel.status')}
          value={active ? 'yes' : 'no'}
          onChange={(v) => setActive(v === 'yes')}
          options={[
            { value: 'yes', label: t('parcel.status.active') },
            { value: 'no', label: t('parcel.status.passive') },
          ]}
        />
      )}
      <BigButton fullWidth disabled={!name.trim() || !size} onClick={save}>
        {t('parcel.save')}
      </BigButton>
      <BigButton variant="text" onClick={onCancel}>
        {t('settings.profile.cancel')}
      </BigButton>
    </section>
  );
}
