'use client';

import dynamic from 'next/dynamic';

// Dynamically import the login form to prevent SSR issues with Stytch
const LoginForm = dynamic(() => import('./login-form'), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800">
      <div className="animate-pulse text-gray-400">Loading...</div>
    </div>
  ),
});

export default function LoginPage() {
  return <LoginForm />;
}
