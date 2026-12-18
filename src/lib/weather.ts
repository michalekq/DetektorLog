export interface WeatherData {
  temperature: number;
  humidity: number;
  moonPhase: number; // 0..1
  soilTip: string;
}

function moonPhaseFor(date: Date): number {
  // Days since known new moon (2000-01-06 18:14 UTC), synodic month ≈ 29.53059 d
  const known = Date.UTC(2000, 0, 6, 18, 14);
  const days = (date.getTime() - known) / 86400000;
  const phase = (days % 29.53059) / 29.53059;
  return phase < 0 ? phase + 1 : phase;
}

export function moonPhaseIcon(phase: number): string {
  if (phase < 0.03 || phase > 0.97) return '🌑';
  if (phase < 0.22) return '🌒';
  if (phase < 0.28) return '🌓';
  if (phase < 0.47) return '🌔';
  if (phase < 0.53) return '🌕';
  if (phase < 0.72) return '🌖';
  if (phase < 0.78) return '🌗';
  return '🌘';
}

export function moonPhaseLabel(phase: number): string {
  if (phase < 0.03 || phase > 0.97) return 'Nów';
  if (phase < 0.47) return 'Przybywający';
  if (phase < 0.53) return 'Pełnia';
  return 'Ubywający';
}

export async function fetchWeather(lat?: number, lon?: number): Promise<WeatherData> {
  const query =
    lat != null && lon != null
      ? `latitude=${lat}&longitude=${lon}`
      : 'latitude=52.23&longitude=21.01';
  const url = `https://api.open-meteo.com/v1/forecast?${query}&current=temperature_2m,relative_humidity_2m`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Nie udało się pobrać pogody.');
  const json = await res.json();
  if (!json?.current) throw new Error('Nieprawidłowe dane pogodowe.');
  const temperature = json.current.temperature_2m as number;
  const humidity = json.current.relative_humidity_2m as number;

  const soilTip =
    humidity >= 80
      ? 'Gleba wilgotna – dobre przewodnictwo'
      : humidity >= 55
        ? 'Umiarkowana wilgotność – solidne warunki'
        : 'Gleba sucha – sygnały mogą być słabsze';

  return { temperature, humidity, moonPhase: moonPhaseFor(new Date()), soilTip };
}
