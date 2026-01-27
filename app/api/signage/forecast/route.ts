import { NextRequest, NextResponse } from 'next/server';

export interface ForecastPeriod {
  label: 'Morning' | 'Afternoon' | 'Night';
  temp: number;
  icon: string;
  condition: string;
  pop: number; // probability of precipitation 0-100
}

export interface AirQuality {
  aqi: number; // 1-5 (Good, Fair, Moderate, Poor, Very Poor)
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
  current: {
    temp: number;
    feelsLike: number;
    condition: string;
    description: string;
    icon: string;
    humidity: number;
    windSpeed: number;
    location: string;
    tempMin: number;
    tempMax: number;
  };
  periods: ForecastPeriod[];
  rainAlert: string | null;
  airQuality: AirQuality | null;
  pollen: PollenData | null;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const lat = searchParams.get('lat');
    const lon = searchParams.get('lon');

    if (!lat || !lon) {
      return NextResponse.json({ error: 'lat and lon parameters are required' }, { status: 400 });
    }

    const apiKey = process.env.NEXT_PUBLIC_OPENWEATHERMAP_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'OpenWeatherMap API key not configured' }, { status: 500 });
    }

    const googleApiKey = process.env.GOOGLE_AQ_POLLEN_API_KEY;

    // Fetch current weather + forecast from OpenWeatherMap, air quality + pollen from Google
    const fetches: Promise<Response>[] = [
      fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&appid=${apiKey}&units=metric`,
        { next: { revalidate: 600 } }
      ),
      fetch(
        `https://api.openweathermap.org/data/2.5/forecast?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&appid=${apiKey}&units=metric`,
        { next: { revalidate: 600 } }
      ),
    ];

    // Add Google Air Quality API if key is available
    if (googleApiKey) {
      fetches.push(
        fetch(
          `https://airquality.googleapis.com/v1/currentConditions:lookup?key=${googleApiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              location: { latitude: parseFloat(lat), longitude: parseFloat(lon) },
              extraComputations: ['DOMINANT_POLLUTANT_CONCENTRATION'],
            }),
            next: { revalidate: 600 },
          }
        )
      );
      fetches.push(
        fetch(
          `https://pollen.googleapis.com/v1/forecast:lookup?key=${googleApiKey}&location.longitude=${encodeURIComponent(lon)}&location.latitude=${encodeURIComponent(lat)}&days=1`,
          { next: { revalidate: 600 } }
        )
      );
    }

    const responses = await Promise.all(fetches);
    const [currentRes, forecastRes] = responses;
    const airRes = responses[2] ?? null;
    const pollenRes = responses[3] ?? null;

    if (!currentRes.ok) throw new Error(`Current weather API error: ${currentRes.status}`);
    if (!forecastRes.ok) throw new Error(`Forecast API error: ${forecastRes.status}`);

    const currentData = await currentRes.json();
    const forecastData = await forecastRes.json();

    // Parse Google Air Quality (best-effort)
    let airQuality: AirQuality | null = null;
    if (airRes?.ok) {
      try {
        const airData = await airRes.json();
        const idx = airData.indexes?.[0];
        if (idx) {
          // Google uses Universal AQI (UAQI) with categories
          const aqi = idx.aqi ?? 0;
          // Map Google's UAQI (0-100+) to 1-5 scale for display
          const aqiCategory = aqi <= 20 ? 1 : aqi <= 40 ? 2 : aqi <= 60 ? 3 : aqi <= 80 ? 4 : 5;
          const pollutants = airData.pollutants ?? [];
          const pm25 = pollutants.find((p: { code: string }) => p.code === 'pm25');
          const pm10 = pollutants.find((p: { code: string }) => p.code === 'pm10');
          airQuality = {
            aqi: aqiCategory,
            label: idx.category || 'Unknown',
            pm25: pm25 ? Math.round(pm25.concentration.value * 10) / 10 : 0,
            pm10: pm10 ? Math.round(pm10.concentration.value * 10) / 10 : 0,
          };
        }
      } catch {
        // Air quality data unavailable
      }
    }

    // Parse Google Pollen (best-effort)
    let pollen: PollenData | null = null;
    if (pollenRes?.ok) {
      try {
        const pollenData = await pollenRes.json();
        const day = pollenData.dailyInfo?.[0];
        if (day?.pollenTypeInfo) {
          const pollenLevelLabels = ['None', 'Very Low', 'Low', 'Moderate', 'High', 'Very High'];
          const getLevel = (type: string) => {
            const info = day.pollenTypeInfo.find((p: { code: string }) => p.code === type);
            const level = info?.indexInfo?.value ?? 0;
            return { level, label: pollenLevelLabels[Math.min(level, 5)] || 'Unknown' };
          };
          pollen = {
            grass: getLevel('GRASS'),
            tree: getLevel('TREE'),
            weed: getLevel('WEED'),
          };
        }
      } catch {
        // Pollen data unavailable
      }
    }

    const current = {
      temp: Math.round(currentData.main.temp),
      feelsLike: Math.round(currentData.main.feels_like),
      condition: currentData.weather[0]?.main || 'Unknown',
      description: currentData.weather[0]?.description || '',
      icon: currentData.weather[0]?.icon || '01d',
      humidity: currentData.main.humidity,
      windSpeed: Math.round(currentData.wind.speed * 3.6),
      location: currentData.name,
      tempMin: Math.round(currentData.main.temp_min),
      tempMax: Math.round(currentData.main.temp_max),
    };

    // Parse forecast into morning/afternoon/night for today
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const tomorrowStr = new Date(now.getTime() + 86400000).toISOString().split('T')[0];

    // Group forecast entries by time period for today and tomorrow
    interface ForecastEntry {
      dt: number;
      dt_txt: string;
      main: { temp: number };
      weather: { main: string; icon: string }[];
      pop: number;
    }

    const todayEntries = (forecastData.list as ForecastEntry[]).filter(
      (e: ForecastEntry) => e.dt_txt.startsWith(todayStr) || e.dt_txt.startsWith(tomorrowStr)
    );

    // Morning: 6-12, Afternoon: 12-18, Night: 18-06
    const periods: ForecastPeriod[] = [];
    const periodDefs: { label: 'Morning' | 'Afternoon' | 'Night'; hourMin: number; hourMax: number }[] = [
      { label: 'Morning', hourMin: 6, hourMax: 12 },
      { label: 'Afternoon', hourMin: 12, hourMax: 18 },
      { label: 'Night', hourMin: 18, hourMax: 24 },
    ];

    const currentHour = now.getHours();

    for (const def of periodDefs) {
      // Skip periods that have already passed
      if (def.hourMax <= currentHour && now.toISOString().startsWith(todayStr)) continue;

      const entries = todayEntries.filter((e: ForecastEntry) => {
        const hour = parseInt(e.dt_txt.split(' ')[1].split(':')[0]);
        const dateStr = e.dt_txt.split(' ')[0];
        // For today, use today's entries; if all today periods passed, use tomorrow
        if (dateStr === todayStr) {
          return hour >= def.hourMin && hour < def.hourMax;
        }
        if (dateStr === tomorrowStr && currentHour >= 18) {
          return hour >= def.hourMin && hour < def.hourMax;
        }
        return false;
      });

      if (entries.length > 0) {
        const avgTemp = Math.round(entries.reduce((s, e) => s + e.main.temp, 0) / entries.length);
        const maxPop = Math.round(Math.max(...entries.map((e) => e.pop)) * 100);
        // Use the entry with the highest precipitation probability for icon
        const worstEntry = entries.reduce((a, b) => (b.pop > a.pop ? b : a));

        periods.push({
          label: def.label,
          temp: avgTemp,
          icon: worstEntry.weather[0]?.icon || '01d',
          condition: worstEntry.weather[0]?.main || 'Clear',
          pop: maxPop,
        });
      }
    }

    // If no today periods remain, pull tomorrow's
    if (periods.length === 0) {
      for (const def of periodDefs) {
        const entries = todayEntries.filter((e: ForecastEntry) => {
          const hour = parseInt(e.dt_txt.split(' ')[1].split(':')[0]);
          return e.dt_txt.startsWith(tomorrowStr) && hour >= def.hourMin && hour < def.hourMax;
        });
        if (entries.length > 0) {
          const avgTemp = Math.round(entries.reduce((s, e) => s + e.main.temp, 0) / entries.length);
          const maxPop = Math.round(Math.max(...entries.map((e) => e.pop)) * 100);
          const worstEntry = entries.reduce((a, b) => (b.pop > a.pop ? b : a));
          periods.push({
            label: def.label,
            temp: avgTemp,
            icon: worstEntry.weather[0]?.icon || '01d',
            condition: worstEntry.weather[0]?.main || 'Clear',
            pop: maxPop,
          });
        }
      }
    }

    // Generate rain alert
    let rainAlert: string | null = null;
    const rainPeriods = periods.filter((p) => p.pop >= 40);
    if (rainPeriods.length > 0) {
      const when = rainPeriods.map((p) => p.label.toLowerCase()).join(' and ');
      const highest = Math.max(...rainPeriods.map((p) => p.pop));
      if (highest >= 70) {
        rainAlert = `Rain likely this ${when} (${highest}%) — bring an umbrella`;
      } else {
        rainAlert = `Chance of rain this ${when} (${highest}%)`;
      }
    }

    const result: ForecastData = { current, periods, rainAlert, airQuality, pollen };
    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch forecast';
    console.error('Forecast API error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
