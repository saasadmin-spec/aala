import { BrowserRouter, Route, Routes } from 'react-router-dom';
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
        <Route element={<Shell />}>
          <Route index element={<Home />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
