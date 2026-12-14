const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;

function mod360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function toJulian(ms: number): number {
  return ms / DAY_MS + 2440587.5;
}

function toDaysJ2000(ms: number): number {
  return toJulian(ms) - 2451545.0;
}

/**
 * Lahiri (Chitra Paksha) Ayanamsa in degrees at Julian days from J2000.
 */
function lahiriAyanamsa(d: number): number {
  return 23.85708 + (d / 365.25) * (50.290966 / 3600);
}

interface EclipticAndEquatorial {
  lonDeg: number;
  raRad: number;
  decRad: number;
}

function sunCoords(d: number): EclipticAndEquatorial {
  const g = mod360(357.5291 + 0.98560028 * d);
  const q = mod360(280.459 + 0.98564736 * d);
  const lonDeg = mod360(q + 1.9148 * Math.sin(g * RAD) + 0.02 * Math.sin(2 * g * RAD));
  const obl = (23.4393 - 0.0000003563 * d) * RAD;
  const lam = lonDeg * RAD;
  const raRad = Math.atan2(Math.cos(obl) * Math.sin(lam), Math.cos(lam));
  const decRad = Math.asin(Math.sin(obl) * Math.sin(lam));
  return { lonDeg, raRad, decRad };
}

function moonCoords(d: number): EclipticAndEquatorial {
  const l0 = mod360(218.3165 + 13.17639648 * d);
  const mm = mod360(134.9634 + 13.06499295 * d) * RAD;
  const ms = mod360(357.5291 + 0.98560028 * d) * RAD;
  const dEl = mod360(297.8502 + 12.19074912 * d) * RAD;
  const f = mod360(93.272 + 13.22935024 * d) * RAD;

  const lonDeg = mod360(
    l0 +
      6.2888 * Math.sin(mm) +
      1.274 * Math.sin(2 * dEl - mm) +
      0.6583 * Math.sin(2 * dEl) +
      0.2136 * Math.sin(2 * mm) -
      0.1851 * Math.sin(ms) -
      0.1143 * Math.sin(2 * f) +
      0.0588 * Math.sin(2 * dEl - 2 * mm) +
      0.0572 * Math.sin(2 * dEl - ms - mm) +
      0.0533 * Math.sin(2 * dEl + mm) +
      0.0459 * Math.sin(2 * dEl - ms) +
      0.041 * Math.sin(mm - ms) -
      0.0347 * Math.sin(dEl) -
      0.0305 * Math.sin(ms + mm)
  );

  const latDeg =
    5.1282 * Math.sin(f) +
    0.2806 * Math.sin(mm + f) +
    0.2777 * Math.sin(mm - f) +
    0.1732 * Math.sin(2 * dEl - f);

  const obl = (23.4393 - 0.0000003563 * d) * RAD;
  const lam = lonDeg * RAD;
  const beta = latDeg * RAD;

  const raRad = Math.atan2(
    Math.sin(lam) * Math.cos(obl) - Math.tan(beta) * Math.sin(obl),
    Math.cos(lam)
  );
  const decRad = Math.asin(
    Math.sin(beta) * Math.cos(obl) + Math.cos(beta) * Math.sin(obl) * Math.sin(lam)
  );
  return { lonDeg, raRad, decRad };
}

function bodyAltitudeRad(
  ms: number,
  latRad: number,
  lonDeg: number,
  body: 'sun' | 'moon'
): number {
  const d = toDaysJ2000(ms);
  const coords = body === 'sun' ? sunCoords(d) : moonCoords(d);
  const gmstDeg = mod360(280.46061837 + 360.98564736629 * d);
  const lstRad = (gmstDeg + lonDeg) * RAD;
  const H = lstRad - coords.raRad;
  return Math.asin(
    Math.sin(latRad) * Math.sin(coords.decRad) +
      Math.cos(latRad) * Math.cos(coords.decRad) * Math.cos(H)
  );
}

function findRiseAndSetForDay(
  dayMidnightMs: number,
  latDeg: number,
  lonDeg: number,
  body: 'sun' | 'moon'
): { rise: Date | null; set: Date | null } {
  const latRad = latDeg * RAD;
  // Sun apparent center altitude at rise/set: -0.833 deg (refraction + solar radius)
  // Moon geocentric center altitude at rise/set: +0.133 deg (parallax - refraction - lunar radius)
  const targetAlt = (body === 'sun' ? -0.833 : 0.133) * RAD;

  const evalFn = (ms: number) => bodyAltitudeRad(ms, latRad, lonDeg, body) - targetAlt;

  const stepMs = 15 * 60_000;
  let rise: Date | null = null;
  let set: Date | null = null;
  let prevMs = dayMidnightMs;
  let prevVal = evalFn(prevMs);

  for (let offset = stepMs; offset <= DAY_MS; offset += stepMs) {
    const curMs = dayMidnightMs + offset;
    const curVal = evalFn(curMs);
    if (prevVal < 0 && curVal >= 0 && !rise) {
      let lo = prevMs;
      let hi = curMs;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        if (evalFn(mid) < 0) lo = mid;
        else hi = mid;
      }
      rise = new Date(Math.round((lo + hi) / 2));
    } else if (prevVal >= 0 && curVal < 0 && !set) {
      let lo = prevMs;
      let hi = curMs;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        if (evalFn(mid) >= 0) lo = mid;
        else hi = mid;
      }
      set = new Date(Math.round((lo + hi) / 2));
    }
    prevMs = curMs;
    prevVal = curVal;
  }

  return { rise, set };
}

export interface SunMoonTimes {
  sunrise: Date | null;
  sunset: Date | null;
  moonrise: Date | null;
  moonset: Date | null;
  moonIllumPct: number;
  moonPhaseLabel: string;
}

export function getSunMoonTimes(date: Date, latDeg = 28.6139, lonDeg = 77.209): SunMoonTimes {
  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const midnightMs = midnight.getTime();
  const sun = findRiseAndSetForDay(midnightMs, latDeg, lonDeg, 'sun');
  const moon = findRiseAndSetForDay(midnightMs, latDeg, lonDeg, 'moon');

  const d = toDaysJ2000(date.getTime());
  const sLon = sunCoords(d).lonDeg;
  const mLon = moonCoords(d).lonDeg;
  const elong = mod360(mLon - sLon);
  const illum = Math.round(((1 - Math.cos(elong * RAD)) / 2) * 100);

  let moonPhaseLabel = 'Waxing Crescent';
  if (elong < 12 || elong > 348) moonPhaseLabel = 'Amavasya (New Moon)';
  else if (elong < 78) moonPhaseLabel = 'Shukla Waxing';
  else if (elong < 102) moonPhaseLabel = 'First Quarter';
  else if (elong < 168) moonPhaseLabel = 'Waxing Gibbous';
  else if (elong < 192) moonPhaseLabel = 'Purnima (Full Moon)';
  else if (elong < 258) moonPhaseLabel = 'Waning Gibbous';
  else if (elong < 282) moonPhaseLabel = 'Last Quarter';
  else moonPhaseLabel = 'Krishna Waning';

  return {
    sunrise: sun.rise,
    sunset: sun.set,
    moonrise: moon.rise,
    moonset: moon.set,
    moonIllumPct: illum,
    moonPhaseLabel,
  };
}

const TITHI_NAMES = [
  'Pratipada',
  'Dwitiya',
  'Tritiya',
  'Chaturthi',
  'Panchami',
  'Shashthi',
  'Saptami',
  'Ashtami',
  'Navami',
  'Dashami',
  'Ekadashi',
  'Dwadashi',
  'Trayodashi',
  'Chaturdashi',
  'Purnima',
];

const NAKSHATRA_NAMES = [
  'Ashwini',
  'Bharani',
  'Krittika',
  'Rohini',
  'Mrigashira',
  'Ardra',
  'Punarvasu',
  'Pushya',
  'Ashlesha',
  'Magha',
  'Purva Phalguni',
  'Uttara Phalguni',
  'Hasta',
  'Chitra',
  'Swati',
  'Vishakha',
  'Anuradha',
  'Jyeshtha',
  'Mula',
  'Purva Ashadha',
  'Uttara Ashadha',
  'Shravana',
  'Dhanishta',
  'Shatabhisha',
  'Purva Bhadrapada',
  'Uttara Bhadrapada',
  'Revati',
];

const VARA_NAMES = [
  'Ravivara',
  'Somavara',
  'Mangalavara',
  'Budhavara',
  'Guruvara',
  'Shukravara',
  'Shanivara',
];

const MASA_NAMES = [
  'Chaitra',
  'Vaishakha',
  'Jyeshtha',
  'Ashadha',
  'Shravana',
  'Bhadrapada',
  'Ashwin',
  'Kartika',
  'Margashirsha',
  'Pausha',
  'Magha',
  'Phalguna',
];

export interface HinduDayPanchang {
  gregorianDay: number;
  tithiNum15: number; // 1..15
  tithiGlobal: number; // 1..30 (1..15 Shukla, 16..30 Krishna)
  tithiName: string;
  tithiShort: string;
  paksha: 'Shukla' | 'Krishna';
  nakshatra: string;
  vara: string;
  masa: string;
  vikramSamvat: number;
  shakaSamvat: number;
  isPurnima: boolean;
  isAmavasya: boolean;
  isEkadashi: boolean;
}

function getElongationDeg(ms: number): number {
  const d = toDaysJ2000(ms);
  return mod360(moonCoords(d).lonDeg - sunCoords(d).lonDeg);
}

function findPrevNewMoonMs(refMs: number): number {
  // Scan backwards in 6-hour steps up to 31 days for elongation crossing 360 -> 0
  const step = 6 * 3600_000;
  let curMs = refMs;
  let curEl = getElongationDeg(curMs);
  for (let i = 0; i < 130; i++) {
    const prevMs = curMs - step;
    const prevEl = getElongationDeg(prevMs);
    if (prevEl > 300 && curEl < 60) {
      // Refine via binary search on signed angle around 0
      let lo = prevMs;
      let hi = curMs;
      for (let k = 0; k < 14; k++) {
        const mid = (lo + hi) / 2;
        const mEl = getElongationDeg(mid);
        if (mEl > 180) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    }
    curMs = prevMs;
    curEl = prevEl;
  }
  return refMs - 15 * DAY_MS;
}

export function getHinduDayPanchang(
  date: Date,
  latDeg = 28.6139,
  lonDeg = 77.209
): HinduDayPanchang {
  // Evaluate Tithi & Nakshatra at sunrise (traditional Udaya Tithi), fallback 06:30 local
  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const sun = findRiseAndSetForDay(midnight.getTime(), latDeg, lonDeg, 'sun');
  const evalMs = sun.rise
    ? sun.rise.getTime()
    : new Date(date.getFullYear(), date.getMonth(), date.getDate(), 6, 30, 0, 0).getTime();

  const d = toDaysJ2000(evalMs);
  const s = sunCoords(d);
  const m = moonCoords(d);
  const ayanamsa = lahiriAyanamsa(d);

  const elong = mod360(m.lonDeg - s.lonDeg);
  const tithiGlobal = Math.floor(elong / 12) + 1; // 1..30
  const paksha: 'Shukla' | 'Krishna' = tithiGlobal <= 15 ? 'Shukla' : 'Krishna';
  const tithiNum15 = paksha === 'Shukla' ? tithiGlobal : tithiGlobal - 15;

  const isPurnima = tithiGlobal === 15;
  const isAmavasya = tithiGlobal === 30;
  const isEkadashi = tithiNum15 === 11;

  const tithiName =
    isAmavasya ? 'Amavasya' : TITHI_NAMES[Math.max(0, Math.min(14, tithiNum15 - 1))];
  const tithiShort = isPurnima ? 'Pur' : isAmavasya ? 'Ama' : `${paksha[0]}${tithiNum15}`;

  const moonSid = mod360(m.lonDeg - ayanamsa);
  const nakIdx = Math.floor(moonSid / (360 / 27)) % 27;
  const nakshatra = NAKSHATRA_NAMES[nakIdx];
  const vara = VARA_NAMES[date.getDay()];

  // Amanta Lunar Masa anchored on previous Amavasya's Sun sidereal rashi
  // Sun enters Mesha (rashi 0) during Chaitra (masa 0). Thus at prev Amavasya in Meena (rashi 11), next rashi is 0 (Chaitra).
  const prevNewMoon = findPrevNewMoonMs(evalMs);
  const dNm = toDaysJ2000(prevNewMoon);
  const sunNmSid = mod360(sunCoords(dNm).lonDeg - lahiriAyanamsa(dNm));
  const nmRashi = Math.floor(sunNmSid / 30);
  let masaIdx = (nmRashi + 1) % 12;

  // Purnimanta convention (common North Indian calendar): Krishna Paksha belongs to the upcoming Purnima month
  if (paksha === 'Krishna') {
    masaIdx = (masaIdx + 1) % 12;
  }
  const masa = MASA_NAMES[masaIdx];

  // Vikram Samvat transitions at Chaitra Shukla Pratipada (March/April)
  const gYear = date.getFullYear();
  const gMonth = date.getMonth(); // 0..11
  const beforeChaitraShukla =
    gMonth <= 3 && (masaIdx >= 9 || (masaIdx === 0 && paksha === 'Krishna'));
  const vikramSamvat = gYear + (beforeChaitraShukla ? 56 : 57);
  const shakaSamvat = vikramSamvat - 135;

  return {
    gregorianDay: date.getDate(),
    tithiNum15,
    tithiGlobal,
    tithiName,
    tithiShort,
    paksha,
    nakshatra,
    vara,
    masa,
    vikramSamvat,
    shakaSamvat,
    isPurnima,
    isAmavasya,
    isEkadashi,
  };
}

export function formatRiseSetTime(date: Date | null, hour12: boolean): string {
  if (!date) return '--:--';
  const h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  if (!hour12) {
    return `${String(h).padStart(2, '0')}:${m}`;
  }
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${period}`;
}
