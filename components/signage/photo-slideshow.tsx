"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import {
  useGooglePhotos,
  useUnsplashPhotos,
} from "@/lib/hooks/use-signage-data";
import { useSignageStore } from "@/lib/stores/signage-store";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import type { SignagePhoto } from "@/lib/types/signage";

interface PhotoSlideshowProps {
  onPhotoChange: (photo: SignagePhoto) => void;
  isAuthenticated: boolean;
}

export function PhotoSlideshow({
  onPhotoChange,
  isAuthenticated,
}: PhotoSlideshowProps) {
  const { data: googleData } = useGooglePhotos(isAuthenticated);
  const googlePhotos = googleData?.photos || [];
  const { data: unsplashData } = useUnsplashPhotos(googlePhotos.length === 0);
  const photoIntervalMs = useSignageStore((s) => s.photoIntervalMs);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [showFirst, setShowFirst] = useState(true);
  const [firstSrc, setFirstSrc] = useState("");
  const [secondSrc, setSecondSrc] = useState("");
  const [isTransitioning, setIsTransitioning] = useState(false);
  const preloadRef = useRef<HTMLImageElement | null>(null);

  const photos = useMemo(
    () => (googlePhotos.length > 0 ? googlePhotos : unsplashData?.photos || []),
    [googlePhotos, unsplashData?.photos],
  );

  const getPhotoUrl = useCallback((photo: SignagePhoto) => {
    if (photo.source === "unsplash") return photo.baseUrl;
    return `${photo.baseUrl}=${SIGNAGE_CONFIG.PHOTO_RESOLUTION}`;
  }, []);

  // Derive the initial photo URL to display before cycling begins
  const initialPhotoUrl = useMemo(
    () => (photos.length > 0 ? getPhotoUrl(photos[0]) : ""),
    [photos, getPhotoUrl],
  );

  // The effective first source: use state-managed firstSrc once cycling starts, otherwise derive from data
  const effectiveFirstSrc = firstSrc || initialPhotoUrl;

  // Notify parent when initial photo becomes available
  useEffect(() => {
    if (photos.length > 0 && initialPhotoUrl) {
      onPhotoChange(photos[0]);
    }
  }, [initialPhotoUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  // Preload next photo
  const preloadNext = useCallback(
    (nextIndex: number) => {
      if (photos.length === 0) return;
      const nextPhoto = photos[nextIndex % photos.length];
      const img = new Image();
      img.src = getPhotoUrl(nextPhoto);
      preloadRef.current = img;
    },
    [photos, getPhotoUrl],
  );

  // Cycle photos on interval
  useEffect(() => {
    if (photos.length < 2) return;

    // Preload the next photo
    preloadNext(currentIndex + 1);

    const timer = setInterval(() => {
      setIsTransitioning(true);

      const nextIndex = (currentIndex + 1) % photos.length;
      const nextUrl = getPhotoUrl(photos[nextIndex]);

      if (showFirst) {
        setSecondSrc(nextUrl);
      } else {
        setFirstSrc(nextUrl);
      }

      // After a short delay to let the new image render, flip visibility
      requestAnimationFrame(() => {
        setShowFirst((prev) => !prev);
        setCurrentIndex(nextIndex);
        onPhotoChange(photos[nextIndex]);

        // Preload the one after next
        preloadNext(nextIndex + 1);

        setTimeout(() => {
          setIsTransitioning(false);
        }, SIGNAGE_CONFIG.PHOTO_TRANSITION_MS);
      });
    }, photoIntervalMs);

    return () => clearInterval(timer);
  }, [
    photos,
    currentIndex,
    showFirst,
    photoIntervalMs,
    getPhotoUrl,
    onPhotoChange,
    preloadNext,
  ]);

  if (photos.length === 0) {
    return (
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-purple-900/20 to-slate-900" />
    );
  }

  return (
    <div className="absolute inset-0 bg-black">
      {/* First image layer */}
      {effectiveFirstSrc && (
        <img
          src={effectiveFirstSrc}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{
            opacity: showFirst ? 1 : 0,
            transition: `opacity ${SIGNAGE_CONFIG.PHOTO_TRANSITION_MS}ms ease-in-out`,
            zIndex: showFirst ? 1 : 0,
          }}
        />
      )}
      {/* Second image layer */}
      {secondSrc && (
        <img
          src={secondSrc}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{
            opacity: showFirst ? 0 : 1,
            transition: `opacity ${SIGNAGE_CONFIG.PHOTO_TRANSITION_MS}ms ease-in-out`,
            zIndex: showFirst ? 0 : 1,
          }}
        />
      )}
      {/* Subtle vignette overlay for widget readability */}
      <div
        className="absolute inset-0 z-[2]"
        style={{
          background:
            "linear-gradient(to bottom, rgba(0,0,0,0.4) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 70%, rgba(0,0,0,0.5) 100%), linear-gradient(to right, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 70%, rgba(0,0,0,0.3) 100%)",
        }}
      />
    </div>
  );
}
