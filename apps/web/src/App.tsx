import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ComponentShowcase } from './dev/ComponentShowcase';
import { DesktopShell } from './shells/DesktopShell';
import { Home } from './shells/Home';
import { MobileShell } from './shells/MobileShell';
import { useIsDesktop } from './shells/useIsDesktop';

export function App() {
  const isDesktop = useIsDesktop();
  const Shell = isDesktop ? DesktopShell : MobileShell;
  return (
    <BrowserRouter>
      <Routes>
        {import.meta.env.DEV && <Route path="/dev/components" element={<ComponentShowcase />} />}
        <Route element={<Shell />}>
          <Route index element={<Home />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
