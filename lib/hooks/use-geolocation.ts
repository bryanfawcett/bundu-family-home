import { useState, useEffect, useRef } from "react";

interface GeolocationState {
  lat: number | null;
  lon: number | null;
  error: string | null;
  loading: boolean;
}

export function useGeolocation(): GeolocationState {
  const geolocationSupported =
    typeof navigator !== "undefined" && "geolocation" in navigator;

  const [state, setState] = useState<GeolocationState>({
    lat: null,
    lon: null,
    error: geolocationSupported ? null : "Geolocation not supported",
    loading: geolocationSupported,
  });

  const hasRun = useRef(false);

  useEffect(() => {
    if (hasRun.current || !geolocationSupported) return;
    hasRun.current = true;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setState({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
          error: null,
          loading: false,
        });
      },
      (error) => {
        setState({
          lat: null,
          lon: null,
          error: error.message,
          loading: false,
        });
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 600000, // Cache for 10 minutes
      },
    );
  }, [geolocationSupported]);

  return state;
}
