import { Suspense } from 'react';
import { SignageDashboard } from '@/components/signage/signage-dashboard';

export default function SignagePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-black text-white/50">
          Loading signage...
        </div>
      }
    >
      <SignageDashboard />
    </Suspense>
  );
}
