import { createContext, useContext, type ReactNode } from 'react';
import { useSummary, type SummaryState } from './useSummary';

const SummaryContext = createContext<SummaryState>({ status: 'loading' });

/** Özet dinleyicisi oturum boyunca bir kez kurulur; ekranlar arasında gezinmek yeniden okumaz. */
export function SummaryProvider({
  tenantId,
  children,
}: {
  tenantId: string | undefined;
  children: ReactNode;
}) {
  return <SummaryContext.Provider value={useSummary(tenantId)}>{children}</SummaryContext.Provider>;
}

export const useSummaryState = (): SummaryState => useContext(SummaryContext);
