'use client';

import dynamic from 'next/dynamic';

// Dynamically import to prevent SSR issues with Stytch
const AuthenticateContent = dynamic(() => import('./authenticate-content'), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto" />
        <p className="text-gray-600">Loading...</p>
      </div>
    </div>
  ),
});

export default function AuthenticatePage() {
  return <AuthenticateContent />;
}
