'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuthStatus } from '@/lib/hooks/use-signage-data';
import { useWakeLock } from '@/lib/hooks/use-wake-lock';
import { useFullscreen } from '@/lib/hooks/use-fullscreen';
import { SIGNAGE_CONFIG } from '@/lib/config/constants';
import { PhotoSlideshow } from './photo-slideshow';
import { WidgetOverlay } from './widget-overlay';
import { SettingsOverlay } from './settings-overlay';
import type { SignagePhoto } from '@/lib/types/signage';

export function SignageDashboard() {
  const { data: authStatus, isLoading: authLoading } = useAuthStatus();
  const { toggle: toggleFullscreen } = useFullscreen();
  useWakeLock();

  const [showSettings, setShowSettings] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);
  const [currentPhoto, setCurrentPhoto] = useState<SignagePhoto | null>(null);

  // Hide cursor after inactivity
  useEffect(() => {
    let timer: NodeJS.Timeout;

    const resetCursor = () => {
      setCursorHidden(false);
      clearTimeout(timer);
      timer = setTimeout(() => setCursorHidden(true), SIGNAGE_CONFIG.CURSOR_HIDE_MS);
    };

    resetCursor();
    window.addEventListener('mousemove', resetCursor);
    window.addEventListener('mousedown', resetCursor);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('mousemove', resetCursor);
      window.removeEventListener('mousedown', resetCursor);
    };
  }, []);

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 's' || e.key === 'S') {
        setShowSettings((prev) => !prev);
      } else if (e.key === 'Escape') {
        setShowSettings(false);
      }
    },
    [toggleFullscreen]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const isAuthenticated = authStatus?.authenticated ?? false;

  return (
    <div className={`relative h-full w-full ${cursorHidden ? 'cursor-none' : ''}`}>
      <PhotoSlideshow onPhotoChange={setCurrentPhoto} isAuthenticated={isAuthenticated} />
      <WidgetOverlay currentPhoto={currentPhoto} isAuthenticated={isAuthenticated} authStatus={authStatus} />
      {showSettings && (
        <SettingsOverlay onClose={() => setShowSettings(false)} isAuthenticated={isAuthenticated} />
      )}
    </div>
  );
}
