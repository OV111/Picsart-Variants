import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { CreditsValue } from '@/lib/types';

const TOTAL_CREDITS = 210;
const CreditsContext = createContext<CreditsValue | null>(null);

export const CreditsProvider = ({ children }: { children: ReactNode }) => {
  const [remaining, setRemaining] = useState(TOTAL_CREDITS);

  const value = useMemo<CreditsValue>(
    () => ({
      total: TOTAL_CREDITS,
      used: TOTAL_CREDITS - remaining,
      remaining,
      usedPercent: Math.round(
        ((TOTAL_CREDITS - remaining) / TOTAL_CREDITS) * 100,
      ),
      spend: (amount) => {
        setRemaining((current) => Math.max(0, current - amount));
      },
    }),
    [remaining],
  );

  return (
    <CreditsContext.Provider value={value}>{children}</CreditsContext.Provider>
  );
};

const useCredits = () => {
  const value = useContext(CreditsContext);
  if (!value) {
    throw new Error('useCredits must be used inside CreditsProvider');
  }
  return value;
};

export default useCredits;
