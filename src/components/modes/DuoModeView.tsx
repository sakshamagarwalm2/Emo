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
  const setHour12 = useStandbyStore((s) => s.setHour12);
  const weekStart = useStandbyStore((s) => s.weekStart);
  const tempUnit = useStandbyStore((s) => s.tempUnit);
  const foregroundHex = useStandbyStore((s) => s.foregroundHex);
  const clockFontId = useStandbyStore((s) => s.clockFontId);
  const telemetry = useStandbyStore((s) => s.deskTelemetry);

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const cal = useMemo(() => buildMonthGrid(now, weekStart), [now.getDate(), now.getMonth(), weekStart]);
  const parts = formatClockParts(now, hour12);
  const fontOpt = CLOCK_FONTS.find((f) => f.id === clockFontId) || CLOCK_FONTS[0];

  const primaryPcTemp = telemetry.cpuTemp ?? telemetry.gpuTemp ?? telemetry.igpuTemp ?? null;

  if (subIndex === 1) {
    // Analog Dial + Clean Month Calendar (Image 03 Duo)
    return (
      <View style={styles.rootRow}>
        <View style={styles.halfCenter}>
          <AnalogDialSvg now={now} size={235} lightDial secondColor="#EF4444" />
        </View>
        <View style={styles.halfCalendar}>
          <Text style={[styles.calMonth, { color: '#EF4444' }]}>{cal.monthName}</Text>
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
                  <View key={di} style={[styles.calDayCell, isToday && { backgroundColor: '#EF4444' }]}>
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
          <Text style={[styles.bigClock, { color: foregroundHex, fontFamily: fontOpt.fontFamily, fontWeight: fontOpt.fontWeight }]}>
            {parts.hh}:{parts.mm}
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

  // Default subIndex === 0: Screenshot 01 exact Pastel Duo (Month Calendar + Chunky Multi-Pastel Clock)
  return (
    <View style={styles.rootRow}>
      <View style={styles.halfCalendar}>
        <Text style={[styles.calMonth, { color: '#D0BCFF' }]}>{cal.monthName}</Text>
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
                <View key={di} style={[styles.calDayCell, isToday && styles.calTodayLavender]}>
                  <Text style={[styles.calDayText, isToday && styles.calDayToday]}>{d ?? ''}</Text>
                </View>
              );
            })}
          </View>
        ))}
      </View>

      <TouchableOpacity style={styles.pastelClockBox} onPress={() => setHour12(!hour12)} activeOpacity={0.9}>
        <View style={styles.pastelDigitsRow}>
          <Text style={[styles.pastelDigit, { color: '#F6BAC2' }]}>{parts.hh}</Text>
          <Text style={[styles.pastelColon, { color: '#D1D5DB' }]}>:</Text>
          <Text style={[styles.pastelDigit, { color: '#D5B8FA' }]}>{parts.mm[0]}</Text>
          <Text style={[styles.pastelDigit, { color: '#FCF28A' }]}>{parts.mm[1]}</Text>
        </View>
        {parts.period ? <Text style={styles.pastelAmPm}>{parts.period}</Text> : null}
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
});
