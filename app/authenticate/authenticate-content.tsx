'use client';

import { useStytch, useStytchUser } from '@stytch/nextjs';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useCallback, useState, Suspense } from 'react';

function AuthenticateInner() {
  const stytch = useStytch();
  const { user, isInitialized } = useStytchUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  const authenticateToken = useCallback(async () => {
    const token = searchParams.get('token');
    const tokenType = searchParams.get('stytch_token_type');

    if (!token || !tokenType) {
      // No token in URL, check if user is already authenticated
      if (isInitialized && user) {
        // Create/update user in database
        await syncUserToDatabase();
        router.push('/');
      }
      return;
    }

    try {
      if (tokenType === 'magic_links') {
        await stytch.magicLinks.authenticate(token, {
          session_duration_minutes: 60 * 24 * 7, // 7 days
        });
      } else if (tokenType === 'oauth') {
        await stytch.oauth.authenticate(token, {
          session_duration_minutes: 60 * 24 * 7, // 7 days
        });
      }

      // Create/update user in database after successful auth
      await syncUserToDatabase();
      router.push('/');
    } catch (err) {
      console.error('Authentication error:', err);
      setError('Authentication failed. Please try again.');
    }
  }, [stytch, searchParams, isInitialized, user, router]);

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
