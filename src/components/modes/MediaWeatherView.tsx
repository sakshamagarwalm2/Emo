import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DeskPanelBridge } from '../../services/DeskPanelBridge';
import { HapticService } from '../../services/HapticService';
import { formatClockParts, formatTemperature, useStandbyStore } from '../../state/useStandbyStore';
import { CLOCK_FONTS } from '../../theme/standbyTokens';

function weatherLabel(code: number | undefined): { icon: string; text: string } {
  if (code == null) return { icon: '⛅', text: 'Cloudy' };
  if (code === 0) return { icon: '☀️', text: 'Clear' };
  if (code <= 3) return { icon: '⛅', text: 'Partly Cloudy' };
  if (code <= 48) return { icon: '🌫️', text: 'Foggy' };
  if (code <= 67) return { icon: '🌧️', text: 'Rain' };
  if (code <= 82) return { icon: '⛈️', text: 'Showers' };
  return { icon: '⚡', text: 'Thunderstorm' };
}

/** Media Player View modeled on Screenshot 11 Media Player */
export const MediaPlayerModeView: React.FC = () => {
  const telemetry = useStandbyStore((s) => s.deskTelemetry);
  const phoneMedia = useStandbyStore((s) => s.phoneMedia);
  const foregroundHex = useStandbyStore((s) => s.foregroundHex);

  const hasPcMedia = !!(telemetry.mediaTitle);
  const title = telemetry.mediaTitle || phoneMedia?.title || 'No Active Media';
  const artist = telemetry.mediaArtist || phoneMedia?.artist || 'Start Spotify / YouTube Music on your phone or PC';
  const playing = hasPcMedia ? !!telemetry.mediaPlaying : !!phoneMedia?.playing;
  const artUri = phoneMedia?.artDataUri;

  return (
    <View style={styles.mediaRoot}>
      {artUri && (
        <Image source={{ uri: artUri }} style={[StyleSheet.absoluteFill, { opacity: 0.25 }]} blurRadius={18} />
      )}
      <View style={styles.mediaCard}>
        {artUri ? (
          <Image source={{ uri: artUri }} style={styles.albumCover} />
        ) : (
          <View style={[styles.albumCover, styles.albumFallback]}>
            <Text style={{ fontSize: 52 }}>🎵</Text>
          </View>
        )}

        <View style={styles.mediaRight}>
          <Text style={styles.sourceBadge}>{hasPcMedia ? `PC MEDIA (${telemetry.host || 'Host'})` : 'PHONE MEDIA'}</Text>
          <Text style={styles.trackTitle} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.trackArtist} numberOfLines={1}>
            {artist}
          </Text>

          <View style={styles.controlsRow}>
            <TouchableOpacity
              style={styles.ctrlBtn}
              onPress={() => {
                HapticService.trigger('tick');
                DeskPanelBridge.getInstance().controlPhoneMedia('prev');
              }}
            >
              <Text style={styles.ctrlIcon}>⏮</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.playBigBtn, { backgroundColor: foregroundHex }]}
              onPress={() => {
                HapticService.trigger('tick');
                DeskPanelBridge.getInstance().controlPhoneMedia('playPause');
              }}
            >
              <Text style={styles.playBigIcon}>{playing ? '⏸' : '▶'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.ctrlBtn}
              onPress={() => {
                HapticService.trigger('tick');
                DeskPanelBridge.getInstance().controlPhoneMedia('next');
              }}
            >
              <Text style={styles.ctrlIcon}>⏭</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
};

/** Weather & PC Temperature View modeled on Screenshot 11 Weather column */
export const WeatherModeView: React.FC = () => {
  const subIndex = useStandbyStore((s) => s.subIndexByCategory.weather ?? 0);
  const weather = useStandbyStore((s) => s.weather);
  const tempUnit = useStandbyStore((s) => s.tempUnit);
  const hour12 = useStandbyStore((s) => s.hour12);
  const showSeconds = useStandbyStore((s) => s.showSeconds);
  const foregroundHex = useStandbyStore((s) => s.foregroundHex);
  const clockFontId = useStandbyStore((s) => s.clockFontId);
  const telemetry = useStandbyStore((s) => s.deskTelemetry);

  const font = CLOCK_FONTS.find((f) => f.id === clockFontId) || CLOCK_FONTS[0];

  const [now, setNow] = useState(() => new Date());
  const [preferPcTemp, setPreferPcTemp] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const cond = weatherLabel(weather?.code);
  const parts = formatClockParts(now, hour12);
  const pcTemp = telemetry.cpuTemp ?? telemetry.gpuTemp ?? null;

  // Sub-mode 1: Minimal Centered Frosted Glass Card (Screenshot 11 Weather #2)
  if (subIndex === 1) {
    return (
      <View style={styles.wxGlassRoot}>
        <View style={styles.wxGlassCard}>
          <Text style={styles.wxGlassTop}>
            {cond.icon}  {formatTemperature(weather?.tempC, tempUnit)}
          </Text>
          <Text
            style={[
              styles.wxGlassClock,
              {
                color: foregroundHex,
                fontFamily: font.fontFamily,
                fontWeight: font.fontWeight,
                fontStyle: font.fontStyle,
              },
            ]}
          >
            {parts.hh}:{parts.mm}
            {showSeconds ? `:${parts.ss}` : ''} {parts.period}
          </Text>
          <Text style={styles.wxGlassCond}>{cond.text}</Text>
        </View>
      </View>
    );
  }

  // Sub-mode 2: Warm Earth Night/Day Summary (Screenshot 11 Weather #3)
  if (subIndex === 2) {
    return (
      <View style={styles.wxWarmRoot}>
        <View style={styles.wxWarmCard}>
          <Text style={styles.wxWarmHeader}>
            {weather?.cityLabel || 'Local'}  •  {cond.icon} {cond.text}
          </Text>
          <Text
            style={[
              styles.wxWarmClock,
              {
                color: foregroundHex,
                fontFamily: font.fontFamily,
                fontWeight: font.fontWeight,
                fontStyle: font.fontStyle,
              },
            ]}
          >
            {parts.hh}:{parts.mm}
            {showSeconds ? `:${parts.ss}` : ''} {parts.period}
          </Text>
          <View style={styles.wxWarmFooter}>
            <Text style={styles.wxWarmStat}>↑ {formatTemperature(weather?.maxC, tempUnit)}</Text>
            <Text style={styles.wxWarmStat}>↓ {formatTemperature(weather?.minC, tempUnit)}</Text>
            <Text style={styles.wxWarmStat}>💧 {weather ? `${Math.round(weather.humidity)}%` : '--%'}</Text>
            <Text style={styles.wxWarmStat}>💻 {formatTemperature(pcTemp, tempUnit)}</Text>
          </View>
        </View>
      </View>
    );
  }

  // Default Sub-mode 0: Detailed Forecast + Tap to Swap with PC Temp (Screenshot 11 Weather #1)
  return (
    <View style={styles.wxDetailRoot}>
      <TouchableOpacity
        style={styles.wxDetailTop}
        onPress={() => setPreferPcTemp((v) => !v)}
        activeOpacity={0.9}
      >
        <View>
          <Text style={styles.wxDetailCity}>
            {preferPcTemp ? `${telemetry.host || 'PC Hardware'} Thermal` : `${weather?.cityLabel || 'Local'} Weather`}
          </Text>
          <Text style={styles.wxDetailDesc}>
            {preferPcTemp
              ? `CPU ${formatTemperature(telemetry.cpuTemp, tempUnit)}  •  GPU ${formatTemperature(telemetry.gpuTemp, tempUnit)}`
              : `${cond.icon} ${cond.text}  •  Humidity ${weather ? Math.round(weather.humidity) : '--'}%`}
          </Text>
          <Text style={styles.wxTapHint}>Tap to switch Weather / PC Temp</Text>
        </View>

        <Text style={styles.wxDetailBig}>
          {preferPcTemp
            ? formatTemperature(pcTemp, tempUnit)
            : formatTemperature(weather?.tempC, tempUnit)}
        </Text>
      </TouchableOpacity>

      <View style={styles.hourlyStrip}>
        {(weather?.hourly || []).map((hr, idx) => {
          const hCond = weatherLabel(hr.code);
          return (
            <View key={idx} style={styles.hourlyCell}>
              <Text style={styles.hourlyTime}>{hr.time}</Text>
              <Text style={{ fontSize: 20 }}>{hCond.icon}</Text>
              <Text style={styles.hourlyTemp}>{formatTemperature(hr.tempC, tempUnit)}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  mediaRoot: {
    flex: 1,
    backgroundColor: '#0A0B10',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    paddingTop: 46,
  },
  mediaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 28,
    width: '92%',
    maxWidth: 740,
    backgroundColor: 'rgba(18, 20, 28, 0.86)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    padding: 22,
  },
  albumCover: {
    width: 190,
    height: 190,
    borderRadius: 20,
  },
  albumFallback: {
    backgroundColor: '#1E2230',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaRight: {
    flex: 1,
    gap: 8,
  },
  sourceBadge: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  trackTitle: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
  },
  trackArtist: {
    color: '#CBD5E1',
    fontSize: 15,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 10,
  },
  ctrlBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlIcon: {
    color: '#FFFFFF',
    fontSize: 18,
  },
  playBigBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBigIcon: {
    color: '#0F172A',
    fontSize: 22,
    fontWeight: '900',
  },
  wxGlassRoot: {
    flex: 1,
    backgroundColor: '#1B2027',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wxGlassCard: {
    width: '72%',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 28,
    paddingVertical: 28,
    alignItems: 'center',
    gap: 6,
  },
  wxGlassTop: {
    color: '#E5E7EB',
    fontSize: 18,
    fontWeight: '600',
  },
  wxGlassClock: {
    color: '#FFFFFF',
    fontSize: 84,
    fontWeight: '300',
  },
  wxGlassCond: {
    color: '#D1D5DB',
    fontSize: 16,
  },
  wxWarmRoot: {
    flex: 1,
    backgroundColor: '#2B1F1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wxWarmCard: {
    width: '80%',
    backgroundColor: '#1C130F',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(253, 186, 116, 0.22)',
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  wxWarmHeader: {
    color: '#FDBA74',
    fontSize: 15,
    fontWeight: '700',
  },
  wxWarmClock: {
    color: '#FED7AA',
    fontSize: 72,
    fontWeight: '200',
  },
  wxWarmFooter: {
    flexDirection: 'row',
    gap: 24,
  },
  wxWarmStat: {
    color: '#FDBA74',
    fontSize: 14,
    fontWeight: '700',
  },
  wxDetailRoot: {
    flex: 1,
    backgroundColor: '#0A0D12',
    paddingHorizontal: 32,
    paddingTop: 64,
    paddingBottom: 24,
    justifyContent: 'space-between',
  },
  wxDetailTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#131822',
    borderRadius: 22,
    padding: 22,
  },
  wxDetailCity: {
    color: '#F3F4F6',
    fontSize: 22,
    fontWeight: '800',
  },
  wxDetailDesc: {
    color: '#93C5FD',
    fontSize: 14,
    marginTop: 4,
  },
  wxTapHint: {
    color: '#6B7280',
    fontSize: 11,
    marginTop: 6,
  },
  wxDetailBig: {
    color: '#FFFFFF',
    fontSize: 64,
    fontWeight: '300',
  },
  hourlyStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  hourlyCell: {
    flex: 1,
    backgroundColor: '#131822',
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 6,
  },
  hourlyTime: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
  },
  hourlyTemp: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
