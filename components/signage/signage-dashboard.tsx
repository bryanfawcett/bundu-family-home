'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSignageStore } from '@/lib/stores/signage-store';
import { useAuthStatus } from '@/lib/hooks/use-signage-data';
import { useWakeLock } from '@/lib/hooks/use-wake-lock';
import { useFullscreen } from '@/lib/hooks/use-fullscreen';
import { SIGNAGE_CONFIG } from '@/lib/config/constants';
import { PhotoSlideshow } from './photo-slideshow';
import { WidgetOverlay } from './widget-overlay';
import { SettingsOverlay } from './settings-overlay';
import { OnboardingWizard } from './onboarding-wizard';
import type { SignagePhoto } from '@/lib/types/signage';

// Base resolution the UI is designed for
const BASE_WIDTH = 1920;

export function SignageDashboard() {
  const { data: authStatus } = useAuthStatus();
  const { toggle: toggleFullscreen } = useFullscreen();
  const onboardingCompleted = useSignageStore((s) => s.onboardingCompleted);
  useWakeLock();

  const [showSettings, setShowSettings] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);
  const [currentPhoto, setCurrentPhoto] = useState<SignagePhoto | null>(null);
  const [scale, setScale] = useState(1);

  // Show onboarding if not completed
  useEffect(() => {
    if (!onboardingCompleted) {
      setShowOnboarding(true);
    }
  }, [onboardingCompleted]);

  // Calculate scale based on screen width
  useEffect(() => {
    const updateScale = () => {
      const width = window.innerWidth;
      // Scale up for resolutions above 1080p
      // 2K (2560): scale = 1.33
      // 4K (3840): scale = 2.0
      const newScale = Math.max(1, width / BASE_WIDTH);
      setScale(newScale);
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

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
      if (showOnboarding) return; // Disable shortcuts during onboarding

      if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 's' || e.key === 'S') {
        setShowSettings((prev) => !prev);
      } else if (e.key === 'Escape') {
        setShowSettings(false);
      }
    },
    [toggleFullscreen, showOnboarding]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const isAuthenticated = authStatus?.authenticated ?? false;

  return (
    <div
      className={`relative h-full w-full ${cursorHidden ? 'cursor-none' : ''}`}
      style={{
        // Apply scaling via CSS custom property for use in child components
        // @ts-expect-error CSS custom property
        '--signage-scale': scale,
      }}
    >
      <PhotoSlideshow onPhotoChange={setCurrentPhoto} isAuthenticated={isAuthenticated} />
      {/* Scale the widget overlay for high-res displays */}
      <div
        className="absolute inset-0 origin-top-left"
        style={{
          transform: `scale(${scale})`,
          width: `${100 / scale}%`,
          height: `${100 / scale}%`,
        }}
      >
        <WidgetOverlay currentPhoto={currentPhoto} isAuthenticated={isAuthenticated} authStatus={authStatus} />
      </div>

      {/* Onboarding wizard (first-time setup) */}
      {showOnboarding && (
        <OnboardingWizard onComplete={() => setShowOnboarding(false)} />
      )}

      {/* Settings overlay */}
      {showSettings && !showOnboarding && (
        <SettingsOverlay onClose={() => setShowSettings(false)} isAuthenticated={isAuthenticated} />
      )}
    </div>
  );
}
