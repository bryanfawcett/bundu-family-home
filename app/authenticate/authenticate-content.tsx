'use client';

import { useStytchB2BClient, useStytchMember } from '@stytch/nextjs/b2b';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useCallback, useState, Suspense } from 'react';

function AuthenticateInner() {
  const stytch = useStytchB2BClient();
  const { member, isInitialized } = useStytchMember();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  const authenticateToken = useCallback(async () => {
    const token = searchParams.get('token');
    const tokenType = searchParams.get('stytch_token_type');

    if (!token || !tokenType) {
      // No token in URL, check if user is already authenticated
      if (isInitialized && member) {
        // Create/update user in database
        await syncUserToDatabase();
        router.push('/');
      }
      return;
    }

    try {
      if (tokenType === 'discovery') {
        // B2B discovery flow
        const discoveryResponse = await stytch.magicLinks.discovery.authenticate({
          discovery_magic_links_token: token,
        });

        // If there's a discovered organization, exchange for a session
        if (discoveryResponse.discovered_organizations?.length > 0) {
          const org = discoveryResponse.discovered_organizations[0];
          await stytch.discovery.intermediateSessions.exchange({
            intermediate_session_token: discoveryResponse.intermediate_session_token,
            organization_id: org.organization.organization_id,
            session_duration_minutes: 60 * 24 * 7, // 7 days
          });
        }
      } else if (tokenType === 'oauth') {
        // B2B OAuth discovery flow
        await stytch.oauth.discovery.authenticate({
          discovery_oauth_token: token,
        });
      }

      // Create/update user in database after successful auth
      await syncUserToDatabase();
      router.push('/');
    } catch (err) {
      console.error('Authentication error:', err);
      setError('Authentication failed. Please try again.');
    }
  }, [stytch, searchParams, isInitialized, member, router]);

  const syncUserToDatabase = async () => {
    try {
      await fetch('/api/auth/sync-user', {
        method: 'POST',
        credentials: 'include',
      });
    } catch (err) {
      console.error('Failed to sync user to database:', err);
    }
  };

  useEffect(() => {
    if (isInitialized) {
      authenticateToken();
    }
  }, [isInitialized, authenticateToken]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-red-600">{error}</p>
          <button
            onClick={() => router.push('/login')}
            className="mt-4 rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
          >
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto" />
        <p className="text-gray-600">Authenticating...</p>
      </div>
    </div>
  );
}

export default function AuthenticateContent() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto" />
            <p className="text-gray-600">Loading...</p>
          </div>
        </div>
      }
    >
      <AuthenticateInner />
    </Suspense>
  );
}
