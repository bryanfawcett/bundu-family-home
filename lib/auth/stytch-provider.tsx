'use client';

import { StytchB2BProvider } from '@stytch/nextjs/b2b';
import { createStytchB2BUIClient } from '@stytch/nextjs/b2b/ui';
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
    return createStytchB2BUIClient(publicToken);
  }, []);

  if (!stytchClient) {
    // Stytch not configured - render children without provider
    return <>{children}</>;
  }

  return (
    <StytchB2BProvider stytch={stytchClient}>
      {children}
    </StytchB2BProvider>
  );
}
