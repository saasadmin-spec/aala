import { useEffect, useState } from 'react';
import { defaultSettings, type Settings } from '@suru/domain';
import { useFeatures } from '../data/useFeatures';
import { useRecords } from '../data/useRecords';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';
import { MilkingScreen } from './MilkingScreen';
import { TankEntry } from './TankEntry';

/** /sagim: sağım modu açıksa ölçüm listesi ve tank girişi, kapalıysa yalnızca tank girişi. */
export function MilkPage() {
  const features = useFeatures();
  const records = useRecords();
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  useEffect(() => void records?.settings().then(setSettings, console.error), [records]);

  if (!features) return null;
  if (features.milkingMode) return <MilkingScreen settings={settings} />;
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('milking.title')} />
      <TankEntry milkingsPerDay={settings.milkingsPerDay} />
    </div>
  );
}
