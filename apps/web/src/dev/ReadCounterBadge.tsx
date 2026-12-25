import { useEffect, useState } from 'react';
import { getCounts, subscribeCounts } from '../firebase/readCounter';
import { t } from '../i18n/t';

/** Geliştirme modunda ekran köşesinde bugünkü Firestore okuma/yazma sayısı. Tıklamayı engellemez. */
export function ReadCounterBadge() {
  const [counts, setCounts] = useState(getCounts);
  useEffect(() => {
    setCounts(getCounts());
    return subscribeCounts(setCounts);
  }, []);
  return (
    <output className="t-meta pointer-events-none fixed right-2 top-2 z-50 rounded-row border border-line bg-surface px-2 text-ink">
      {t('dev.reads')} {counts.reads} · {t('dev.writes')} {counts.writes}
    </output>
  );
}
