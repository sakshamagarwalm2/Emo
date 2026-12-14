import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import {
  formatClockParts,
  formatTemperature,
  useStandbyStore,
  WeekStartDay,
} from '../../state/useStandbyStore';
import { CLOCK_FONTS } from '../../theme/standbyTokens';
import {
  formatRiseSetTime,
  getHinduDayPanchang,
  getSunMoonTimes,
  HinduDayPanchang,
} from '../../utils/hinduCalendar';

function buildMonthGrid(date: Date, weekStart: WeekStartDay) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay(); // 0=Sun..6=Sat
  const offset =
    weekStart === 'monday'
      ? (firstDow + 6) % 7
      : weekStart === 'saturday'
      ? (firstDow + 1) % 7
      : firstDow;

  const headers =
    weekStart === 'monday'
      ? ['M', 'T', 'W', 'T', 'F', 'S', 'S']
      : weekStart === 'saturday'
      ? ['S', 'S', 'M', 'T', 'W', 'T', 'F']
      : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  const cells: Array<number | null> = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: Array<Array<number | null>> = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return {
    monthName: date.toLocaleString('en-US', { month: 'long' }).toUpperCase(),
    today: date.getDate(),
    headers,
    weeks,
  };
}

const AnalogDialSvg: React.FC<{ now: Date; size?: number; lightDial?: boolean; secondColor?: string }> = ({
  now,
  size = 210,
  lightDial = true,
  secondColor = '#EF4444',
}) => {
  const sec = now.getSeconds();
  const min = now.getMinutes() + sec / 60;
  const hr = (now.getHours() % 12) + min / 60;
  const cx = size / 2;
  const r = size / 2 - 6;

  const polar = (deg: number, len: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + Math.cos(rad) * len, y: cx + Math.sin(rad) * len };
  };
  const hPt = polar(hr * 30, r * 0.52);
  const mPt = polar(min * 6, r * 0.76);
  const sPt = polar(sec * 6, r * 0.84);

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Circle
        cx={cx}
        cy={cx}
        r={r}
        fill={lightDial ? '#F8FAFC' : '#12131B'}
        stroke={lightDial ? '#E2E8F0' : 'rgba(255,255,255,0.14)'}
        strokeWidth={2}
      />
      {Array.from({ length: 12 }).map((_, i) => {
        const p1 = polar(i * 30, r - 14);
        const p2 = polar(i * 30, r - 4);
        return (
          <Line
            key={i}
            x1={p1.x}
            y1={p1.y}
            x2={p2.x}
            y2={p2.y}
            stroke={lightDial ? '#0F172A' : '#E2E8F0'}
            strokeWidth={i % 3 === 0 ? 3.5 : 2}
            strokeLinecap="round"
          />
        );
      })}
      <Line x1={cx} y1={cx} x2={hPt.x} y2={hPt.y} stroke={lightDial ? '#0F172A' : '#F8FAFC'} strokeWidth={6} strokeLinecap="round" />
      <Line x1={cx} y1={cx} x2={mPt.x} y2={mPt.y} stroke={lightDial ? '#1E293B' : '#CBD5E1'} strokeWidth={4} strokeLinecap="round" />
      <Line x1={cx} y1={cx} x2={sPt.x} y2={sPt.y} stroke={secondColor} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={cx} cy={cx} r={5} fill={secondColor} />
    </Svg>
  );
};

export const DuoModeView: React.FC = () => {
  const subIndex = useStandbyStore((s) => s.subIndexByCategory.duo ?? 0);
  const hour12 = useStandbyStore((s) => s.hour12);
  const showSeconds = useStandbyStore((s) => s.showSeconds);
  const setHour12 = useStandbyStore((s) => s.setHour12);
  const weekStart = useStandbyStore((s) => s.weekStart);
  const tempUnit = useStandbyStore((s) => s.tempUnit);
  const foregroundHex = useStandbyStore((s) => s.foregroundHex);
  const clockFontId = useStandbyStore((s) => s.clockFontId);
  const telemetry = useStandbyStore((s) => s.deskTelemetry);
  const weather = useStandbyStore((s) => s.weather);

  const lat = weather?.lat ?? 28.6139;
  const lon = weather?.lon ?? 77.209;
  const cityLabel = weather?.cityLabel ?? 'Local';

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const cal = useMemo(() => buildMonthGrid(now, weekStart), [now.getDate(), now.getMonth(), weekStart]);
  const hinduMonthData = useMemo(() => {
    if (subIndex !== 3) return null;
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const byDay: Record<number, HinduDayPanchang> = {};
    for (let d = 1; d <= daysInMonth; d++) {
      byDay[d] = getHinduDayPanchang(new Date(year, month, d, 12, 0, 0), lat, lon);
    }
    const todayPanchang = byDay[now.getDate()] ?? getHinduDayPanchang(now, lat, lon);
    const sunMoon = getSunMoonTimes(now, lat, lon);
    return { byDay, todayPanchang, sunMoon };
  }, [subIndex, now.getDate(), now.getMonth(), now.getFullYear(), lat, lon]);
  const parts = formatClockParts(now, hour12);
  const fontOpt = CLOCK_FONTS.find((f) => f.id === clockFontId) || CLOCK_FONTS[0];

  const primaryPcTemp = telemetry.cpuTemp ?? telemetry.gpuTemp ?? telemetry.igpuTemp ?? null;

  if (subIndex === 1) {
    // Analog Dial + Clean Month Calendar (Image 03 Duo)
    return (
      <View style={styles.rootRow}>
        <View style={styles.halfCenter}>
          <AnalogDialSvg now={now} size={235} lightDial secondColor={foregroundHex} />
        </View>
        <View style={styles.halfCalendar}>
          <Text style={[styles.calMonth, { color: foregroundHex }]}>{cal.monthName}</Text>
          <View style={styles.calRow}>
            {cal.headers.map((h, i) => (
              <Text key={i} style={styles.calHeaderCell}>{h}</Text>
            ))}
          </View>
          {cal.weeks.map((wk, wi) => (
            <View key={wi} style={styles.calRow}>
              {wk.map((d, di) => {
                const isToday = d === cal.today;
                return (
                  <View key={di} style={[styles.calDayCell, isToday && { backgroundColor: foregroundHex }]}>
                    <Text style={[styles.calDayText, isToday && styles.calDayToday]}>{d ?? ''}</Text>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (subIndex === 2) {
    // Dual Clock + PC Hardware Telemetry Split
    return (
      <View style={styles.rootRow}>
        <TouchableOpacity style={styles.halfLeft} onPress={() => setHour12(!hour12)} activeOpacity={0.9}>
          <Text
            style={[
              styles.bigClock,
              {
                color: foregroundHex,
                fontFamily: fontOpt.fontFamily,
                fontWeight: fontOpt.fontWeight,
                fontStyle: fontOpt.fontStyle,
                letterSpacing: fontOpt.letterSpacing ?? -3,
              },
            ]}
          >
            {parts.hh}:{parts.mm}
            {showSeconds ? <Text style={styles.amPmInline}>:{parts.ss}</Text> : null}
            {parts.period ? <Text style={styles.amPmInline}> {parts.period}</Text> : null}
          </Text>
          <Text style={styles.dateLine}>
            {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </Text>
        </TouchableOpacity>
        <View style={styles.pcCard}>
          <Text style={styles.pcHost}>{telemetry.host || 'PC Dock Offline'}</Text>
          <Text style={[styles.pcBigTemp, { color: foregroundHex }]}>
            {formatTemperature(primaryPcTemp, tempUnit)}
          </Text>
          <Text style={styles.pcSub}>
            {telemetry.cpu != null ? `CPU ${Math.round(telemetry.cpu)}%` : 'Connect via USB or Wi-Fi'}
            {telemetry.gpuTemp != null ? `  •  GPU ${formatTemperature(telemetry.gpuTemp, tempUnit)}` : ''}
          </Text>
          {telemetry.ramUsedGb != null && telemetry.ramTotalGb != null && (
            <Text style={styles.pcSub}>
              RAM {telemetry.ramUsedGb} / {telemetry.ramTotalGb} GB
            </Text>
          )}
        </View>
      </View>
    );
  }

  if (subIndex === 3 && hinduMonthData) {
    const { byDay, todayPanchang, sunMoon } = hinduMonthData;
    const sunMoonItems = [
      {
        label: 'SUNRISE',
        icon: '☀',
        color: '#FBBF24',
        value: formatRiseSetTime(sunMoon.sunrise, hour12),
      },
      {
        label: 'SUNSET',
        icon: '🌇',
        color: '#FB923C',
        value: formatRiseSetTime(sunMoon.sunset, hour12),
      },
      {
        label: 'MOON UP',
        icon: '☾',
        color: '#C4B5FD',
        value: formatRiseSetTime(sunMoon.moonrise, hour12),
      },
      {
        label: 'MOON DOWN',
        icon: '🌑',
        color: '#93C5FD',
        value: formatRiseSetTime(sunMoon.moonset, hour12),
      },
    ];

    return (
      <View style={styles.hinduRoot}>
        {/* Left: Hindu Panchang Calendar Grid */}
        <View style={styles.hinduCalPanel}>
          <View style={styles.hinduHeaderRow}>
            <View style={styles.hinduTitleGroup}>
              <Text style={styles.hinduOm}>ॐ</Text>
              <Text style={styles.hinduMasaTitle} numberOfLines={1}>
                {todayPanchang.masa.toUpperCase()} · {todayPanchang.paksha.toUpperCase()}
              </Text>
            </View>
            <View style={styles.samvatBadge}>
              <Text style={styles.samvatBadgeText}>VS {todayPanchang.vikramSamvat}</Text>
            </View>
          </View>

          <View style={styles.calRow}>
            {cal.headers.map((h, i) => (
              <Text key={i} style={styles.hinduHeaderCell}>
                {h}
              </Text>
            ))}
          </View>

          {cal.weeks.map((wk, wi) => (
            <View key={wi} style={styles.calRow}>
              {wk.map((d, di) => {
                if (d == null) {
                  return <View key={di} style={styles.hinduDayCell} />;
                }
                const hp = byDay[d];
                const isToday = d === cal.today;
                const isSpecial = hp?.isPurnima || hp?.isAmavasya;
                return (
                  <View
                    key={di}
                    style={[
                      styles.hinduDayCell,
                      isToday && styles.hinduDayTodayBg,
                      !isToday && hp?.isEkadashi && styles.hinduDayEkadashiBg,
                    ]}
                  >
                    <Text
                      style={[
                        styles.hinduGregText,
                        isToday && styles.hinduDayTodayText,
                      ]}
                    >
                      {d}
                    </Text>
                    <Text
                      style={[
                        styles.hinduTithiTag,
                        isToday
                          ? styles.hinduTithiTodayText
                          : isSpecial
                          ? styles.hinduTithiSpecialText
                          : hp?.isEkadashi
                          ? styles.hinduTithiEkadashiText
                          : null,
                      ]}
                    >
                      {hp?.tithiShort ?? ''}
                    </Text>
                  </View>
                );
              })}
            </View>
          ))}

          <View style={styles.panchangFooterRow}>
            <Text style={styles.panchangFooterHighlight} numberOfLines={1}>
              {todayPanchang.paksha} {todayPanchang.tithiName}
            </Text>
            <Text style={styles.panchangFooterMeta} numberOfLines={1}>
              {todayPanchang.nakshatra} · {todayPanchang.vara}
            </Text>
          </View>
        </View>

        {/* Right: Clock + Sunrise / Sunset / Moon Up / Moon Down directly below */}
        <View style={styles.hinduRightPanel}>
          <TouchableOpacity
            style={styles.hinduClockBlock}
            onPress={() => setHour12(!hour12)}
            activeOpacity={0.9}
          >
            <View style={styles.hinduClockLine}>
              <Text
                style={[
                  styles.hinduClockDigits,
                  {
                    color: foregroundHex,
                    fontFamily: fontOpt.fontFamily,
                    fontWeight: fontOpt.fontWeight,
                  },
                ]}
              >
                {parts.hh}:{parts.mm}
              </Text>
              {showSeconds ? (
                <Text style={styles.hinduClockSec}>:{parts.ss}</Text>
              ) : null}
              {parts.period ? (
                <Text style={styles.hinduClockPeriod}>{parts.period}</Text>
              ) : null}
            </View>
            <Text style={styles.hinduDateSub} numberOfLines={1}>
              {now.toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}{' '}
              · Shaka {todayPanchang.shakaSamvat} · {cityLabel}
            </Text>
          </TouchableOpacity>

          <View style={styles.sunMoonGrid}>
            {sunMoonItems.map((item) => (
              <View key={item.label} style={styles.sunMoonPill}>
                <View style={styles.sunMoonLabelRow}>
                  <Text style={styles.sunMoonIcon}>{item.icon}</Text>
                  <Text style={[styles.sunMoonLabel, { color: item.color }]}>
                    {item.label}
                  </Text>
                </View>
                <Text style={styles.sunMoonTime}>{item.value}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.moonPhaseCaption} numberOfLines={1}>
            🌒 {sunMoon.moonPhaseLabel} · {sunMoon.moonIllumPct}% Lit
          </Text>
        </View>
      </View>
    );
  }

  // Default subIndex === 0: Screenshot 01 Pastel Duo (Calendar + Connected Font/Color Clock)
  const useClassicPastel = foregroundHex === '#B49BF7';
  return (
    <View style={styles.rootRow}>
      <View style={styles.halfCalendar}>
        <Text style={[styles.calMonth, { color: foregroundHex }]}>{cal.monthName}</Text>
        <View style={styles.calRow}>
          {cal.headers.map((h, i) => (
            <Text key={i} style={styles.calHeaderCell}>{h}</Text>
          ))}
        </View>
        {cal.weeks.map((wk, wi) => (
          <View key={wi} style={styles.calRow}>
            {wk.map((d, di) => {
              const isToday = d === cal.today;
              return (
                <View key={di} style={[styles.calDayCell, isToday && { backgroundColor: foregroundHex }]}>
                  <Text style={[styles.calDayText, isToday && styles.calDayToday]}>{d ?? ''}</Text>
                </View>
              );
            })}
          </View>
        ))}
      </View>

      <TouchableOpacity style={styles.pastelClockBox} onPress={() => setHour12(!hour12)} activeOpacity={0.9}>
        <View style={styles.pastelDigitsRow}>
          <Text
            style={[
              styles.pastelDigit,
              {
                color: useClassicPastel ? '#F6BAC2' : foregroundHex,
                fontFamily: fontOpt.fontFamily,
                fontWeight: fontOpt.fontWeight,
                fontStyle: fontOpt.fontStyle,
              },
            ]}
          >
            {parts.hh}
          </Text>
          <Text style={[styles.pastelColon, { color: '#D1D5DB' }]}>:</Text>
          <Text
            style={[
              styles.pastelDigit,
              {
                color: useClassicPastel ? '#D5B8FA' : foregroundHex,
                fontFamily: fontOpt.fontFamily,
                fontWeight: fontOpt.fontWeight,
                fontStyle: fontOpt.fontStyle,
                opacity: useClassicPastel ? 1 : 0.88,
              },
            ]}
          >
            {parts.mm[0]}
          </Text>
          <Text
            style={[
              styles.pastelDigit,
              {
                color: useClassicPastel ? '#FCF28A' : foregroundHex,
                fontFamily: fontOpt.fontFamily,
                fontWeight: fontOpt.fontWeight,
                fontStyle: fontOpt.fontStyle,
                opacity: useClassicPastel ? 1 : 0.72,
              },
            ]}
          >
            {parts.mm[1]}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {showSeconds ? (
            <Text style={[styles.pastelAmPm, { color: foregroundHex }]}>:{parts.ss}</Text>
          ) : null}
          {parts.period ? <Text style={styles.pastelAmPm}>{parts.period}</Text> : null}
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  rootRow: {
    flex: 1,
    backgroundColor: '#000000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 32,
  },
  halfCalendar: {
    width: '40%',
    gap: 6,
  },
  halfCenter: {
    width: '44%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  halfLeft: {
    width: '50%',
    justifyContent: 'center',
    gap: 8,
  },
  calMonth: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  calRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calHeaderCell: {
    width: 32,
    textAlign: 'center',
    color: '#6B7280',
    fontSize: 13,
    fontWeight: '700',
  },
  calDayCell: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calTodayLavender: {
    backgroundColor: '#D0BCFF',
  },
  calDayText: {
    color: '#E5E7EB',
    fontSize: 13,
    fontWeight: '600',
  },
  calDayToday: {
    color: '#111827',
    fontWeight: '900',
  },
  pastelClockBox: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  pastelDigitsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pastelDigit: {
    fontSize: 122,
    fontWeight: '900',
    letterSpacing: -6,
    lineHeight: 128,
  },
  pastelColon: {
    fontSize: 96,
    fontWeight: '900',
    marginHorizontal: 2,
    marginTop: -8,
  },
  pastelAmPm: {
    color: '#9CA3AF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 2,
    marginTop: -6,
  },
  bigClock: {
    fontSize: 82,
    letterSpacing: -3,
  },
  amPmInline: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 1,
  },
  dateLine: {
    color: '#9CA3AF',
    fontSize: 17,
    fontWeight: '500',
  },
  pcCard: {
    width: '44%',
    backgroundColor: '#12131A',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 20,
    gap: 6,
  },
  pcHost: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  pcBigTemp: {
    fontSize: 56,
    fontWeight: '800',
  },
  pcSub: {
    color: '#D1D5DB',
    fontSize: 13,
  },
  hinduRoot: {
    flex: 1,
    backgroundColor: '#000000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 26,
    paddingVertical: 14,
    gap: 20,
  },
  hinduCalPanel: {
    width: '48%',
    backgroundColor: '#0B0908',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(253, 186, 116, 0.16)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  hinduHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  hinduTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  hinduOm: {
    color: '#FB923C',
    fontSize: 15,
    fontWeight: '800',
  },
  hinduMasaTitle: {
    color: '#FDBA74',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    flexShrink: 1,
  },
  samvatBadge: {
    backgroundColor: 'rgba(251, 146, 60, 0.15)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(251, 146, 60, 0.35)',
  },
  samvatBadgeText: {
    color: '#FDE68A',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  hinduHeaderCell: {
    width: 34,
    textAlign: 'center',
    color: '#78716C',
    fontSize: 11,
    fontWeight: '700',
  },
  hinduDayCell: {
    width: 34,
    height: 31,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hinduDayTodayBg: {
    backgroundColor: '#FB923C',
  },
  hinduDayEkadashiBg: {
    backgroundColor: 'rgba(251, 146, 60, 0.14)',
  },
  hinduGregText: {
    color: '#F5F5F4',
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 14,
  },
  hinduDayTodayText: {
    color: '#1C1917',
    fontWeight: '900',
  },
  hinduTithiTag: {
    color: '#A8A29E',
    fontSize: 8.5,
    fontWeight: '700',
    lineHeight: 10,
  },
  hinduTithiTodayText: {
    color: '#431407',
    fontWeight: '800',
  },
  hinduTithiSpecialText: {
    color: '#FDE047',
  },
  hinduTithiEkadashiText: {
    color: '#FDBA74',
  },
  panchangFooterRow: {
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.07)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  panchangFooterHighlight: {
    color: '#FDE68A',
    fontSize: 11,
    fontWeight: '800',
  },
  panchangFooterMeta: {
    color: '#D6D3D1',
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  hinduRightPanel: {
    width: '48%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  hinduClockBlock: {
    alignItems: 'center',
    gap: 2,
  },
  hinduClockLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  hinduClockDigits: {
    fontSize: 70,
    letterSpacing: -3,
    lineHeight: 74,
  },
  hinduClockSec: {
    color: '#9CA3AF',
    fontSize: 24,
    fontWeight: '700',
    marginLeft: 2,
  },
  hinduClockPeriod: {
    color: '#FDBA74',
    fontSize: 17,
    fontWeight: '800',
    marginLeft: 6,
    letterSpacing: 1,
  },
  hinduDateSub: {
    color: '#A8A29E',
    fontSize: 12,
    fontWeight: '600',
  },
  sunMoonGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  sunMoonPill: {
    width: '48%',
    backgroundColor: '#111015',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 2,
  },
  sunMoonLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sunMoonIcon: {
    fontSize: 11,
  },
  sunMoonLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  sunMoonTime: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  moonPhaseCaption: {
    color: '#A1A1AA',
    fontSize: 11,
    fontWeight: '600',
  },
});
