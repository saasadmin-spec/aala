import { useEffect } from 'react';
import { ReportScreen } from './reports/ReportScreen';
import { ReportsScreen } from './reports/ReportsScreen';
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom';
import { authStore } from './auth';
import { AuthGate } from './auth/AuthGate';
import { LoginScreen } from './auth/LoginScreen';
import { BarnTest } from './dev/BarnTest';
import { ComponentShowcase } from './dev/ComponentShowcase';
import { DEV_TOOLS_ENABLED } from './dev/devTools';
import { MicTest } from './dev/MicTest';
import { MilkPage } from './milking/MilkPage';
import { ReadCounterBadge } from './dev/ReadCounterBadge';
import { InviteAccept } from './team/InviteAccept';
import { TeamScreen } from './team/TeamScreen';
import { BusinessProfile } from './settings/BusinessProfile';
import { SettingsHome } from './settings/SettingsHome';
import { NotificationsScreen } from './settings/NotificationsScreen';
import { PricesScreen } from './settings/PricesScreen';
import { ParametersScreen } from './settings/ParametersScreen';
import { EquipmentDetail } from './equipment/EquipmentDetail';
import { EquipmentScreen } from './equipment/EquipmentScreen';
import { FieldsScreen } from './crop/FieldsScreen';
import { ParcelScreen } from './crop/ParcelScreen';
import { FeedScreen } from './feed/FeedScreen';
import { FinanceScreen } from './finance/FinanceScreen';
import { OnboardingFlow } from './onboarding/OnboardingFlow';
import { DesktopHome } from './shells/DesktopHome';
import { DesktopShell } from './shells/DesktopShell';
import { AddAnimalScreen } from './animals/AddAnimalScreen';
import { AnimalListScreen } from './animals/AnimalListScreen';
import { AnimalScreen } from './animals/AnimalScreen';
import { AllScreens } from './shells/AllScreens';
import { RecordScreen } from './record/RecordScreen';
import { BulkSetupScreen } from './photo/BulkSetupScreen';
import { TodayScreen } from './today/TodayScreen';
import { MobileShell } from './shells/MobileShell';
import { useIsDesktop } from './shells/useIsDesktop';

export function App() {
  const isDesktop = useIsDesktop();
  // Masaüstünde sol menü her ekranda; mobilde başlık yalnızca ana ekranda.
  const Frame = isDesktop ? DesktopShell : Outlet;
  useEffect(() => authStore.getState().init(), []);
  return (
    <BrowserRouter>
      {import.meta.env.DEV && <ReadCounterBadge />}
      <Routes>
        {import.meta.env.DEV && <Route path="/dev/components" element={<ComponentShowcase />} />}
        {DEV_TOOLS_ENABLED && <Route path="/dev/mikrofon" element={<MicTest />} />}
        {DEV_TOOLS_ENABLED && <Route path="/dev/sagim" element={<BarnTest />} />}
        <Route path="/giris" element={<LoginScreen />} />
        <Route path="/davet/:tenantId/:code" element={<InviteAccept />} />
        <Route path="/kurulum" element={<OnboardingFlow />} />
        <Route element={<AuthGate />}>
          <Route element={<Frame />}>
            <Route path="/ayarlar" element={<SettingsHome />} />
            <Route path="/ayarlar/ekip" element={<TeamScreen />} />
            <Route path="/ayarlar/isletme" element={<BusinessProfile />} />
            <Route path="/ayarlar/parametreler" element={<ParametersScreen />} />
            <Route path="/ayarlar/fiyatlar" element={<PricesScreen />} />
            <Route path="/ayarlar/bildirimler" element={<NotificationsScreen />} />
            <Route path="/ekranlar" element={<AllScreens />} />
            <Route path="/ekipman" element={<EquipmentScreen />} />
            <Route path="/ekipman/:id" element={<EquipmentDetail />} />
            <Route path="/finans" element={<FinanceScreen />} />
            <Route path="/yem" element={<FeedScreen />} />
            <Route path="/tarla" element={<FieldsScreen />} />
            <Route path="/tarla/:parcelId" element={<ParcelScreen />} />
            <Route path="/raporlar" element={<ReportsScreen />} />
            <Route path="/raporlar/:id" element={<ReportScreen />} />
            <Route path="/hayvanlar" element={<AnimalListScreen />} />
            <Route path="/hayvan/:id" element={<AnimalScreen />} />
            <Route path="/kayit" element={<RecordScreen />} />
            <Route path="/hayvan-ekle" element={<AddAnimalScreen />} />
            <Route path="/toplu-kurulum" element={<BulkSetupScreen />} />
            <Route path="/sagim" element={<MilkPage />} />
            {isDesktop ? (
              <Route index element={<DesktopHome />} />
            ) : (
              <Route element={<MobileShell />}>
                <Route index element={<TodayScreen />} />
              </Route>
            )}
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
