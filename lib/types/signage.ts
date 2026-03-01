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

