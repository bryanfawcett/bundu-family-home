'use client';

import { StytchProvider as BaseStytchProvider } from '@stytch/nextjs';
import { createStytchUIClient } from '@stytch/nextjs/ui';
import { ReactNode, useMemo } from 'react';

interface StytchProviderProps {
  children: ReactNode;
}

export function StytchProvider({ children }: StytchProviderProps) {
  const stytchClient = useMemo(() => {
    const publicToken = process.env.NEXT_PUBLIC_STYTCH_PUBLIC_TOKEN;
    if (!publicToken) {
      console.warn('Stytch public token not configured');
      return null;
    }
    return createStytchUIClient(publicToken);
  }, []);

  if (!stytchClient) {
    // Stytch not configured - render children without provider
    return <>{children}</>;
  }

  return (
    <BaseStytchProvider stytch={stytchClient}>
      {children}
    </BaseStytchProvider>
  );
}
