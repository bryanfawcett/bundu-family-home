'use client';

import dynamic from 'next/dynamic';
import { use } from 'react';

// Dynamically import to prevent SSR issues with Stytch
const SetupWizard = dynamic(() => import('./setup-wizard'), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800">
      <div className="animate-pulse text-gray-400">Loading...</div>
    </div>
  ),
});

interface PageProps {
  params: Promise<{ code: string }>;
}

export default function SetupPage({ params }: PageProps) {
  const { code } = use(params);
  return <SetupWizard deviceCode={code} />;
}
