import { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { authStore } from './auth';
import { AuthGate } from './auth/AuthGate';
import { LoginScreen } from './auth/LoginScreen';
import { ComponentShowcase } from './dev/ComponentShowcase';
import { DEV_TOOLS_ENABLED } from './dev/devTools';
import { MicTest } from './dev/MicTest';
import { ReadCounterBadge } from './dev/ReadCounterBadge';
import { InviteAccept } from './team/InviteAccept';
import { TeamScreen } from './team/TeamScreen';
import { BusinessProfile } from './settings/BusinessProfile';
import { SettingsHome } from './settings/SettingsHome';
import { OnboardingFlow } from './onboarding/OnboardingFlow';
import { DesktopShell } from './shells/DesktopShell';
import { AddAnimalScreen } from './animals/AddAnimalScreen';
import { AnimalListScreen } from './animals/AnimalListScreen';
import { AnimalScreen } from './animals/AnimalScreen';
import { AllScreens } from './shells/AllScreens';
import { RecordScreen } from './record/RecordScreen';
import { TodayScreen } from './today/TodayScreen';
import { MobileShell } from './shells/MobileShell';
import { useIsDesktop } from './shells/useIsDesktop';

export function App() {
  const isDesktop = useIsDesktop();
  const Shell = isDesktop ? DesktopShell : MobileShell;
  useEffect(() => authStore.getState().init(), []);
  return (
    <BrowserRouter>
      {import.meta.env.DEV && <ReadCounterBadge />}
      <Routes>
        {import.meta.env.DEV && <Route path="/dev/components" element={<ComponentShowcase />} />}
        {DEV_TOOLS_ENABLED && <Route path="/dev/mikrofon" element={<MicTest />} />}
        <Route path="/giris" element={<LoginScreen />} />
        <Route path="/davet/:tenantId/:code" element={<InviteAccept />} />
        <Route path="/kurulum" element={<OnboardingFlow />} />
        <Route element={<AuthGate />}>
          <Route path="/ayarlar" element={<SettingsHome />} />
          <Route path="/ayarlar/ekip" element={<TeamScreen />} />
          <Route path="/ayarlar/isletme" element={<BusinessProfile />} />
          <Route path="/ekranlar" element={<AllScreens />} />
          <Route path="/hayvanlar" element={<AnimalListScreen />} />
          <Route path="/hayvan/:id" element={<AnimalScreen />} />
          <Route path="/kayit" element={<RecordScreen />} />
          <Route path="/hayvan-ekle" element={<AddAnimalScreen />} />
          <Route element={<Shell />}>
            <Route index element={<TodayScreen />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
