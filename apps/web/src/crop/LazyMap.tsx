import { lazy, Suspense, type ComponentProps } from 'react';
import { t } from '../i18n/t';

/** Harita kütüphanesi ayrı parçadır: tarla ekranı açılmadan indirilmez. */
const LeafletMap = lazy(() => import('./ParcelMap').then((m) => ({ default: m.ParcelMap })));

export function LazyMap(props: ComponentProps<typeof LeafletMap>) {
  return (
    <Suspense fallback={<p className="t-body h-80">{t('report.loading')}</p>}>
      <LeafletMap {...props} />
    </Suspense>
  );
}
