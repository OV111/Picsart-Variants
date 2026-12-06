import type { ReactNode } from 'react';

interface AppShellProps {
  children: ReactNode;
}

const AppShell = ({ children }: AppShellProps) => {
  return <main className="h-svh bg-background text-foreground">{children}</main>;
};

export default AppShell;
