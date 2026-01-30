'use client';

import { useStytchB2BClient, useStytchMember } from '@stytch/nextjs/b2b';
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
  const { member, isInitialized } = useStytchMember();
  const stytch = useStytchB2BClient();
  const router = useRouter();

  // Fetch database user info
  const { data: dbUser, isLoading: isLoadingDbUser } = useQuery<DbUser | null>({
    queryKey: ['user', member?.member_id],
    queryFn: async () => {
      if (!member) return null;
      const response = await fetch('/api/auth/me');
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!member,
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

  const isLoading = !isInitialized || (!!member && isLoadingDbUser);
  const isAuthenticated = !!member;

  return {
    user: member,
    dbUser,
    isLoading,
    isAuthenticated,
    isInitialized,
    logout,
  };
}
