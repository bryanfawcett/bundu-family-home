'use client';

import { useStytchUser, useStytch } from '@stytch/nextjs';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

interface DbUser {
  id: string;
  email: string;
  name?: string;
  subscriptionTier: 'free' | 'pro' | 'family';
}

export function useAuth() {
  const { user: stytchUser, isInitialized } = useStytchUser();
  const stytch = useStytch();
  const router = useRouter();

  // Fetch database user info
  const { data: dbUser, isLoading: isLoadingDbUser } = useQuery<DbUser | null>({
    queryKey: ['user', stytchUser?.user_id],
    queryFn: async () => {
      if (!stytchUser) return null;
      const response = await fetch('/api/auth/me');
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!stytchUser,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const logout = useCallback(async () => {
    try {
      await stytch.session.revoke();
      router.push('/login');
    } catch (error) {
      console.error('Logout error:', error);
    }
  }, [stytch, router]);

  const isLoading = !isInitialized || (!!stytchUser && isLoadingDbUser);
  const isAuthenticated = !!stytchUser;

  return {
    user: stytchUser,
    dbUser,
    isLoading,
    isAuthenticated,
    isInitialized,
    logout,
  };
}
