export interface WeatherData {
  temp: number;
  feelsLike: number;
  condition: string;
  icon: string;
  humidity: number;
  windSpeed: number;
  location: string;
}

export interface CalendarEvent {
  id: string;
  summary: string;
  start: string;
  end: string;
  allDay: boolean;
  location?: string;
  calendarName?: string;
  calendarColor?: string;
}

export interface GoogleTask {
  id: string;
  title: string;
  due?: string;
  notes?: string;
  listName?: string;
}

export interface SignagePhoto {
  id: string;
  baseUrl: string;
  filename: string;
  mimeType: string;
  creationTime: string;
  source?: 'google' | 'unsplash';
  cameraMake?: string;
  cameraModel?: string;
  focalLength?: number;
  aperture?: number;
  isoEquivalent?: number;
  latitude?: number;
  longitude?: number;
}

export interface PhotoLocation {
  name: string;
  lat: number;
  lon: number;
}

export interface NewsHeadline {
  title: string;
  source: string;
  url: string;
  region: 'ZW' | 'US' | 'SG';
  publishedAt: string;
}

export interface ForecastPeriod {
  label: 'Morning' | 'Afternoon' | 'Night';
  temp: number;
  icon: string;
  condition: string;
  pop: number;
}

export interface AirQuality {
  aqi: number;
  label: string;
  pm25: number;
  pm10: number;
}

export interface PollenData {
  grass: { level: number; label: string };
  tree: { level: number; label: string };
  weed: { level: number; label: string };
}

export interface ForecastData {
  current: WeatherData & { tempMin: number; tempMax: number; description: string };
  periods: ForecastPeriod[];
  rainAlert: string | null;
  airQuality: AirQuality | null;
  pollen: PollenData | null;
}
