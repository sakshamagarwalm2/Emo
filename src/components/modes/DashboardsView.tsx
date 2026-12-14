import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DAILY_QUOTES } from '../../data/curatedMedia';
import { DeskPanelBridge } from '../../services/DeskPanelBridge';
import { formatClockParts, formatTemperature, useStandbyStore } from '../../state/useStandbyStore';
import { CLOCK_FONTS } from '../../theme/standbyTokens';

function wmoDesc(code: number | undefined): string {
  if (code == null) return 'Partly cloudy';
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code <= 48) return 'Misty / Fog';
  if (code <= 67) return 'Light rain';
  if (code <= 82) return 'Rain showers';
  return 'Stormy';
}

export const DashboardsView: React.FC = () => {
  const subIndex = useStandbyStore((s) => s.subIndexByCategory.dashboards ?? 0);
  const hour12 = useStandbyStore((s) => s.hour12);
  const showSeconds = useStandbyStore((s) => s.showSeconds);
  const battery = useStandbyStore((s) => s.battery);
  const weather = useStandbyStore((s) => s.weather);
  const telemetry = useStandbyStore((s) => s.deskTelemetry);
  const phoneMedia = useStandbyStore((s) => s.phoneMedia);
  const tempUnit = useStandbyStore((s) => s.tempUnit);
  const foregroundHex = useStandbyStore((s) => s.foregroundHex);
  const clockFontId = useStandbyStore((s) => s.clockFontId);
  const setActiveCategory = useStandbyStore((s) => s.setActiveCategory);

  const font = CLOCK_FONTS.find((f) => f.id === clockFontId) || CLOCK_FONTS[0];

  const [now, setNow] = useState(() => new Date());
  const [quoteIdx, setQuoteIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const parts = formatClockParts(now, hour12);
  const quote = DAILY_QUOTES[quoteIdx % DAILY_QUOTES.length];

  // Calculate daylight progress (fallback 06:00 -> 18:30 if sunrise/sunset absent)
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const riseMin = weather?.sunriseIso ? parseInt(weather.sunriseIso.slice(11, 13), 10) * 60 + parseInt(weather.sunriseIso.slice(14, 16), 10) : 365;
  const setMin = weather?.sunsetIso ? parseInt(weather.sunsetIso.slice(11, 13), 10) * 60 + parseInt(weather.sunsetIso.slice(14, 16), 10) : 1110;
  const daylightSpan = Math.max(60, setMin - riseMin);
  const daylightProgress = Math.max(0.04, Math.min(0.96, (minutesNow - riseMin) / daylightSpan));
  const remMin = Math.max(0, setMin - minutesNow);
  const daylightText =
    remMin > 0
      ? `${Math.floor(remMin / 60)}h ${remMin % 60}min of daylight left`
      : 'Nighttime • Sunset passed';

  // Sub-mode 1: Sci-Fi Master System Display (Screenshot 11 Dashboards #2)
  if (subIndex === 1) {
    const pcTemp = telemetry.cpuTemp ?? telemetry.gpuTemp ?? null;
    return (
      <View style={styles.lcarsRoot}>
        <View style={styles.lcarsHeader}>
          <View style={styles.lcarsElbow} />
          <Text style={styles.lcarsTitle}>MASTER SYSTEM DISPLAY  •  {telemetry.host || 'STANDBY NODE'}</Text>
        </View>

        <View style={styles.lcarsGrid}>
          <View style={styles.lcarsLeft}>
            <Text
              style={[
                styles.lcarsClock,
                {
                  color: foregroundHex === '#B49BF7' ? '#F87171' : foregroundHex,
                  fontFamily: font.fontFamily,
                  fontWeight: font.fontWeight,
                  fontStyle: font.fontStyle,
                },
              ]}
            >
              {parts.hh}:{parts.mm}
              {showSeconds ? `.${parts.ss}` : ''}
            </Text>
            <Text style={styles.lcarsDate}>
              {now.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}  •{' '}
              {now.toLocaleDateString('en-US', { weekday: 'uppercase' as any }).toUpperCase()}
            </Text>
          </View>

          <View style={styles.lcarsRight}>
            <View style={styles.lcarsPillRed}>
              <Text style={styles.lcarsPillLabel}>PC THERMAL</Text>
              <Text style={styles.lcarsPillVal}>{formatTemperature(pcTemp, tempUnit)}</Text>
            </View>
            <View style={styles.lcarsPillAmber}>
              <Text style={styles.lcarsPillLabel}>CPU / RAM</Text>
              <Text style={styles.lcarsPillVal}>
                {telemetry.cpu != null ? `${Math.round(telemetry.cpu)}%` : '--%'}
                {telemetry.ramUsedGb != null ? ` · ${telemetry.ramUsedGb}G` : ''}
              </Text>
            </View>
            <View style={styles.lcarsPillRed}>
              <Text style={styles.lcarsPillLabel}>DEVICE POWER</Text>
              <Text style={styles.lcarsPillVal}>
                {battery.level}% {battery.plugged ? 'CHG' : 'BAT'}
              </Text>
            </View>
          </View>
        </View>
      </View>
    );
  }

  // Sub-mode 2: Minimal Power / Charging HUD (Screenshot 11 Dashboards #3)
  if (subIndex === 2) {
    return (
      <View style={styles.powerRoot}>
        <View style={styles.powerTop}>
          <Text style={styles.powerPct}>
            {battery.level}
            <Text style={styles.powerPctSym}>%</Text>
          </Text>
          <View style={styles.powerMetaCol}>
            <Text style={styles.powerVal}>
              {battery.plugged ? 'Charging Active' : 'Discharging'}
              {battery.watts != null ? `  •  ${battery.watts}W` : ''}
            </Text>
            <Text style={styles.powerSub}>
              {parts.hh}:{parts.mm} {parts.period}  •  PC {formatTemperature(telemetry.cpuTemp ?? telemetry.gpuTemp, tempUnit)}
            </Text>
          </View>
        </View>

        <View style={styles.powerTrack}>
          <View style={[styles.powerFill, { width: `${Math.max(4, battery.level)}%`, backgroundColor: foregroundHex }]} />
        </View>
      </View>
    );
  }

  // Default Sub-mode 0: Screenshot 05 Exact Material You Split Dashboard
  const mediaTitle = telemetry.mediaTitle || phoneMedia?.title || 'Nothing Playing';
  const mediaArtist = telemetry.mediaArtist || phoneMedia?.artist || 'Tap to open Media';
  const mediaPlaying = telemetry.mediaPlaying || phoneMedia?.playing;
  const pcTemp = telemetry.cpuTemp ?? telemetry.gpuTemp ?? null;

  return (
    <View style={styles.splitRoot}>
      {/* Left Hero Gradient Card */}
      <TouchableOpacity
        style={styles.heroCard}
        activeOpacity={0.92}
        onPress={() => setQuoteIdx((i) => i + 1)}
      >
        <View style={styles.heroTop}>
          <Text
            style={[
              styles.heroClock,
              {
                color: foregroundHex,
                fontFamily: font.fontFamily,
                fontWeight: font.fontWeight,
                fontStyle: font.fontStyle,
              },
            ]}
          >
            {parts.hh}:{parts.mm}
            {showSeconds ? <Text style={styles.heroAmPm}>:{parts.ss}</Text> : null}
            {parts.period ? <Text style={styles.heroAmPm}> {parts.period}</Text> : null}
          </Text>
          <Text style={styles.heroDate}>
            {now.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}
          </Text>
        </View>

        <View style={styles.quoteBlock}>
          <View style={[styles.quoteBar, { backgroundColor: foregroundHex }]} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.quoteText} numberOfLines={2}>
              {quote.text}
            </Text>
            <Text style={styles.quoteAuthor}>— {quote.author}</Text>
          </View>
        </View>

        {/* Solar Daylight Progress Bar */}
        <View style={styles.daylightWrap}>
          <View style={styles.daylightTrack}>
            <View style={[styles.sunDot, { left: `${daylightProgress * 100}%` }]} />
          </View>
          <Text style={styles.daylightCaption}>{daylightText}</Text>
        </View>
      </TouchableOpacity>

      {/* Right Stacked Pills Column */}
      <View style={styles.rightStack}>
        <TouchableOpacity style={styles.stackCard} onPress={() => setActiveCategory('weather')}>
          <Text style={styles.stackIcon}>⛅</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.stackTitle}>
              {weather ? formatTemperature(weather.tempC, tempUnit) : '--°'}  •  {wmoDesc(weather?.code)}
            </Text>
            <Text style={styles.stackSub}>
              {pcTemp != null ? `PC ${formatTemperature(pcTemp, tempUnit)} (${telemetry.host || 'Host'})` : 'Local Forecast'}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.stackCard} onPress={() => setActiveCategory('tools')}>
          <Text style={styles.stackIcon}>📅</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.stackTitle}>StandBy Tools & Focus</Text>
            <Text style={styles.stackSub}>Pomodoro, Timer & Agenda</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.stackCard} onPress={() => setActiveCategory('media')}>
          {phoneMedia?.artDataUri ? (
            <Image source={{ uri: phoneMedia.artDataUri }} style={styles.miniArt} />
          ) : (
            <Text style={styles.stackIcon}>🎵</Text>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.stackTitle} numberOfLines={1}>
              {mediaTitle}
            </Text>
            <Text style={styles.stackSub} numberOfLines={1}>
              {mediaArtist}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.playToggle}
            onPress={() => DeskPanelBridge.getInstance().controlPhoneMedia('playPause')}
          >
            <Text style={styles.playToggleText}>{mediaPlaying ? '⏸' : '▶'}</Text>
          </TouchableOpacity>
        </TouchableOpacity>

        <View style={styles.stackCard}>
          <Text style={styles.stackIcon}>🔋</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.stackTitle}>{battery.level}%</Text>
            <Text style={styles.stackSub}>
              {battery.plugged ? 'Charging' : 'Battery'}
              {battery.watts != null ? ` · ${battery.watts}W` : ''}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  splitRoot: {
    flex: 1,
    backgroundColor: '#000000',
    flexDirection: 'row',
    paddingHorizontal: 18,
    paddingTop: 58,
    paddingBottom: 16,
    gap: 12,
  },
  heroCard: {
    flex: 1.05,
    backgroundColor: '#1E1A33',
    borderRadius: 24,
    padding: 20,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(208, 188, 255, 0.16)',
  },
  heroTop: {
    gap: 2,
  },
  heroClock: {
    color: '#F5F3FF',
    fontSize: 58,
    fontWeight: '800',
    letterSpacing: -2,
  },
  heroAmPm: {
    fontSize: 20,
    fontWeight: '700',
    color: '#CBD5E1',
  },
  heroDate: {
    color: '#C4B5FD',
    fontSize: 15,
    fontWeight: '600',
  },
  quoteBlock: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  quoteBar: {
    width: 3,
    height: '100%',
    borderRadius: 2,
  },
  quoteText: {
    color: '#EDE9FE',
    fontSize: 14,
    fontFamily: 'serif',
    lineHeight: 20,
  },
  quoteAuthor: {
    color: '#A78BFA',
    fontSize: 11,
    fontWeight: '600',
  },
  daylightWrap: {
    gap: 6,
  },
  daylightTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: '#2B2B4B',
    position: 'relative',
    justifyContent: 'center',
  },
  sunDot: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FDE047',
    marginLeft: -7,
  },
  daylightCaption: {
    color: '#C4B5FD',
    fontSize: 11,
    textAlign: 'center',
  },
  rightStack: {
    flex: 0.95,
    justifyContent: 'space-between',
    gap: 8,
  },
  stackCard: {
    flex: 1,
    backgroundColor: '#111218',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stackIcon: {
    fontSize: 20,
    width: 34,
    textAlign: 'center',
  },
  miniArt: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  stackTitle: {
    color: '#F3F4F6',
    fontSize: 14,
    fontWeight: '700',
  },
  stackSub: {
    color: '#9CA3AF',
    fontSize: 12,
  },
  playToggle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#242632',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playToggleText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  lcarsRoot: {
    flex: 1,
    backgroundColor: '#000000',
    paddingHorizontal: 22,
    paddingTop: 58,
    paddingBottom: 18,
    gap: 14,
  },
  lcarsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  lcarsElbow: {
    width: 64,
    height: 22,
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
    backgroundColor: '#EA580C',
  },
  lcarsTitle: {
    color: '#FB923C',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 2,
  },
  lcarsGrid: {
    flex: 1,
    flexDirection: 'row',
    gap: 16,
  },
  lcarsLeft: {
    flex: 1.2,
    backgroundColor: '#120809',
    borderLeftWidth: 8,
    borderLeftColor: '#DC2626',
    borderRadius: 14,
    justifyContent: 'center',
    paddingHorizontal: 22,
    gap: 6,
  },
  lcarsClock: {
    color: '#F87171',
    fontSize: 70,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    letterSpacing: -2,
  },
  lcarsDate: {
    color: '#FCA5A5',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  lcarsRight: {
    flex: 0.85,
    justifyContent: 'space-between',
    gap: 8,
  },
  lcarsPillRed: {
    flex: 1,
    backgroundColor: '#2A0F12',
    borderRightWidth: 6,
    borderRightColor: '#EF4444',
    borderRadius: 14,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  lcarsPillAmber: {
    flex: 1,
    backgroundColor: '#29180B',
    borderRightWidth: 6,
    borderRightColor: '#F59E0B',
    borderRadius: 14,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  lcarsPillLabel: {
    color: '#FDA4AF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  lcarsPillVal: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    marginTop: 2,
  },
  powerRoot: {
    flex: 1,
    backgroundColor: '#000000',
    paddingHorizontal: 38,
    justifyContent: 'center',
    gap: 28,
  },
  powerTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  powerPct: {
    color: '#FFFFFF',
    fontSize: 112,
    fontWeight: '200',
    letterSpacing: -4,
  },
  powerPctSym: {
    fontSize: 38,
    color: '#9CA3AF',
  },
  powerMetaCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  powerVal: {
    color: '#F3F4F6',
    fontSize: 20,
    fontWeight: '700',
  },
  powerSub: {
    color: '#9CA3AF',
    fontSize: 14,
  },
  powerTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: '#1E2028',
    overflow: 'hidden',
  },
  powerFill: {
    height: '100%',
    borderRadius: 5,
  },
});
