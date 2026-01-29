import { NextRequest, NextResponse } from 'next/server';

interface LocationData {
  lat: number;
  lon: number;
  name: string;
}

interface GeoIPResponse {
  city?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
}

export async function GET(request: NextRequest) {
  try {
    // Try to get location from IP geolocation service
    // Using ip-api.com (free tier with reasonable limits)
    const ip = request.headers.get('x-forwarded-for') ||
               request.headers.get('cf-connecting-ip') ||
               request.headers.get('x-real-ip') ||
               'unknown';

    // Use ipapi.co (simple REST API, no key required)
    const geoResponse = await fetch(`https://ipapi.co/json/`, {
      next: { revalidate: 3600 }, // Cache for 1 hour
    });

    if (!geoResponse.ok) {
      // Fallback to default location (London)
      return NextResponse.json({
        lat: 51.5074,
        lon: -0.1278,
        name: 'London',
      } as LocationData);
    }

    const geoData = (await geoResponse.json()) as GeoIPResponse;

    const location: LocationData = {
      lat: geoData.latitude ?? 51.5074,
      lon: geoData.longitude ?? -0.1278,
      name: geoData.city ? `${geoData.city}, ${geoData.country}` : 'Location',
    };

    return NextResponse.json(location);
  } catch (error) {
    console.error('Location API error:', error);
    // Fallback to default location (London)
    return NextResponse.json({
      lat: 51.5074,
      lon: -0.1278,
      name: 'London',
    } as LocationData);
  }
}
