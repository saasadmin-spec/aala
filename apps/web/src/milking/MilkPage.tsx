import { useEffect, useState } from 'react';
import type { Meter, Settings } from '@suru/domain';
import { useFeatures } from '../data/useFeatures';
import { reportFailure, useRecords } from '../data/useRecords';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';
import { MilkingScreen } from './MilkingScreen';
import { TankEntry } from './TankEntry';

/** /sagim: sağım modu açıksa ölçüm listesi ve tank girişi, kapalıysa yalnızca tank girişi. */
export function MilkPage() {
  const features = useFeatures();
  const records = useRecords();
  const [tenant, setTenant] = useState<{ settings: Settings; meter: Meter | undefined }>();
  useEffect(() => {
    void records
      ?.settings()
      .then(async (settings) => setTenant({ settings, meter: await records.meter() }))
      .catch(reportFailure);
  }, [records]);

  // Ölçer bilgisi gelmeden sayılar litre sanılmasın.
  if (!features || !tenant) return null;
  if (features.milkingMode)
    return <MilkingScreen settings={tenant.settings} meter={tenant.meter} />;
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('milking.title')} />
      <TankEntry />
    </div>
  );
}
