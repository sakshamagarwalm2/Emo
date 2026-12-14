import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { formatClockParts, useStandbyStore } from '../../state/useStandbyStore';
import { CLOCK_FONTS } from '../../theme/standbyTokens';

export const ClocksModeView: React.FC = () => {
  const subIndex = useStandbyStore((s) => s.subIndexByCategory.clocks ?? 0);
  const hour12 = useStandbyStore((s) => s.hour12);
  const showSeconds = useStandbyStore((s) => s.showSeconds);
  const foregroundHex = useStandbyStore((s) => s.foregroundHex);
  const clockFontId = useStandbyStore((s) => s.clockFontId);
  const setHour12 = useStandbyStore((s) => s.setHour12);

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const parts = formatClockParts(now, hour12);
  const font = CLOCK_FONTS.find((f) => f.id === clockFontId) || CLOCK_FONTS[0];

  // Sub-mode 0: Neon Pink / Accent Brick Clock (Screenshot 02)
  if (subIndex === 0) {
    return (
      <TouchableOpacity
        style={[styles.centerRoot, { backgroundColor: '#0E070D' }]}
        onPress={() => setHour12(!hour12)}
        activeOpacity={0.95}
      >
        <View style={styles.neonRow}>
          <Text
            style={[
              styles.neonDigits,
              {
                color: '#FFF8FB',
                fontFamily: font.fontFamily,
                fontWeight: font.fontWeight,
                fontStyle: font.fontStyle,
                letterSpacing: font.letterSpacing ?? 4,
                textShadowColor: foregroundHex,
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: 24,
              },
            ]}
          >
            {parts.hh}:{parts.mm}
            {showSeconds ? <Text style={styles.neonAmPm}>:{parts.ss}</Text> : null}
          </Text>
          {parts.period ? (
            <Text
              style={[
                styles.neonAmPm,
                {
                  color: foregroundHex,
                  textShadowColor: foregroundHex,
                  textShadowRadius: 16,
                },
              ]}
            >
              {parts.period}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  }

  // Sub-mode 1: Olive-Mint Pastel Full Block Clock (Screenshot 03 row 2)
  if (subIndex === 1) {
    return (
      <TouchableOpacity
        style={[styles.centerRoot, { backgroundColor: '#98A869' }]}
        onPress={() => setHour12(!hour12)}
        activeOpacity={0.95}
      >
        <View style={styles.rowBaseline}>
          <Text
            style={[
              styles.sageDigits,
              {
                color: foregroundHex === '#B49BF7' ? '#D4F559' : foregroundHex,
                fontFamily: font.fontFamily,
                fontWeight: font.fontWeight,
                fontStyle: font.fontStyle,
              },
            ]}
          >
            {parts.hh}:{parts.mm}
            {showSeconds ? <Text style={styles.sagePeriod}>:{parts.ss}</Text> : null}
          </Text>
          {parts.period ? (
            <Text
              style={[
                styles.sagePeriod,
                { color: foregroundHex === '#B49BF7' ? '#E9FB96' : foregroundHex },
              ]}
            >
              {parts.period}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  }

  // Sub-mode 2: Retro Flip Card Clock (Screenshot 03 row 3)
  if (subIndex === 2) {
    return (
      <TouchableOpacity
        style={[styles.centerRoot, { backgroundColor: '#000000' }]}
        onPress={() => setHour12(!hour12)}
        activeOpacity={0.95}
      >
        <View style={styles.flipContainer}>
          <View style={styles.flipCard}>
            <Text
              style={[
                styles.flipText,
                {
                  color: foregroundHex,
                  fontFamily: font.fontFamily,
                  fontWeight: font.fontWeight,
                  fontStyle: font.fontStyle,
                },
              ]}
            >
              {parts.hh.padStart(2, '0')}
            </Text>
            <View style={styles.flipSplit} />
          </View>
          <View style={styles.flipCard}>
            <Text
              style={[
                styles.flipText,
                {
                  color: foregroundHex,
                  fontFamily: font.fontFamily,
                  fontWeight: font.fontWeight,
                  fontStyle: font.fontStyle,
                },
              ]}
            >
              {parts.mm}
            </Text>
            <View style={styles.flipSplit} />
          </View>
          <View style={{ justifyContent: 'flex-end', gap: 4 }}>
            {showSeconds ? (
              <Text style={[styles.flipPeriod, { color: foregroundHex, marginBottom: 2 }]}>:{parts.ss}</Text>
            ) : null}
            {parts.period ? <Text style={[styles.flipPeriod, { color: foregroundHex }]}>{parts.period}</Text> : null}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // Sub-mode 3: Clean Outline Minimal OLED Clock
  if (subIndex === 3) {
    return (
      <TouchableOpacity
        style={styles.centerRoot}
        onPress={() => setHour12(!hour12)}
        activeOpacity={0.95}
      >
        <Text
          style={[
            styles.minimalTime,
            {
              color: foregroundHex,
              fontFamily: font.fontFamily,
              fontWeight: font.fontWeight,
              fontStyle: font.fontStyle,
              letterSpacing: font.letterSpacing ?? -3,
            },
          ]}
        >
          {parts.hh}:{parts.mm}
          {showSeconds ? <Text style={styles.secInline}>:{parts.ss}</Text> : null}
          {parts.period ? <Text style={styles.periodInline}> {parts.period}</Text> : null}
        </Text>
        <Text style={styles.minimalDate}>
          {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        </Text>
      </TouchableOpacity>
    );
  }

  // Sub-mode 4: Classic Full-Height Analog Clock
  if (subIndex === 4) {
    const size = 270;
    const cx = size / 2;
    const r = size / 2 - 10;
    const sec = now.getSeconds();
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;
    const polar = (deg: number, len: number) => {
      const rad = ((deg - 90) * Math.PI) / 180;
      return { x: cx + Math.cos(rad) * len, y: cx + Math.sin(rad) * len };
    };
    const hPt = polar(hr * 30, r * 0.52);
    const mPt = polar(min * 6, r * 0.75);
    const sPt = polar(sec * 6, r * 0.85);

    return (
      <View style={styles.centerRoot}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Circle cx={cx} cy={cx} r={r} fill="#0D0F14" stroke={foregroundHex} strokeOpacity={0.35} strokeWidth={2.5} />
          {Array.from({ length: 12 }).map((_, i) => {
            const labelPos = polar((i + 1) * 30, r - 26);
            return (
              <SvgText
                key={i}
                x={labelPos.x}
                y={labelPos.y + 5}
                fill="#E5E7EB"
                fontSize="16"
                fontWeight="700"
                textAnchor="middle"
              >
                {i + 1}
              </SvgText>
            );
          })}
          <Line x1={cx} y1={cx} x2={hPt.x} y2={hPt.y} stroke="#F8FAFC" strokeWidth={7} strokeLinecap="round" />
          <Line x1={cx} y1={cx} x2={mPt.x} y2={mPt.y} stroke="#CBD5E1" strokeWidth={4.5} strokeLinecap="round" />
          <Line x1={cx} y1={cx} x2={sPt.x} y2={sPt.y} stroke={foregroundHex} strokeWidth={2} strokeLinecap="round" />
          <Circle cx={cx} cy={cx} r={5.5} fill={foregroundHex} />
        </Svg>
      </View>
    );
  }

  // Sub-mode 5: Studio Font Showcase Clock
  return (
    <TouchableOpacity
      style={[styles.centerRoot, { backgroundColor: '#0A0912' }]}
      onPress={() => setHour12(!hour12)}
      activeOpacity={0.95}
    >
      <Text
        style={[
          styles.studioClock,
          {
            color: foregroundHex,
            fontFamily: font.fontFamily,
            fontWeight: font.fontWeight,
            fontStyle: font.fontStyle,
            letterSpacing: font.letterSpacing ?? 0,
          },
        ]}
      >
        {parts.hh}:{parts.mm}
        {showSeconds ? <Text style={styles.secInline}>:{parts.ss}</Text> : null}
      </Text>
      <Text style={styles.studioMeta}>
        {font.label.toUpperCase()}  •  {parts.period || '24H'}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  centerRoot: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  neonRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 14,
  },
  neonDigits: {
    fontSize: 132,
    fontWeight: '200',
    letterSpacing: 4,
  },
  neonAmPm: {
    fontSize: 40,
    fontWeight: '300',
    letterSpacing: 2,
  },
  rowBaseline: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 12,
  },
  sageDigits: {
    color: '#D4F559',
    fontSize: 136,
    fontWeight: '900',
    letterSpacing: -5,
  },
  sagePeriod: {
    color: '#E9FB96',
    fontSize: 32,
    fontWeight: '800',
  },
  flipContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  flipCard: {
    width: 190,
    height: 210,
    borderRadius: 22,
    backgroundColor: '#121417',
    borderWidth: 1,
    borderColor: '#23272F',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  flipText: {
    fontSize: 126,
    fontWeight: '900',
    letterSpacing: -4,
  },
  flipSplit: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 3,
    backgroundColor: '#000000',
  },
  flipPeriod: {
    fontSize: 28,
    fontWeight: '800',
    alignSelf: 'flex-end',
    marginBottom: 18,
  },
  minimalTime: {
    fontSize: 112,
    letterSpacing: -3,
  },
  secInline: {
    fontSize: 44,
    opacity: 0.7,
  },
  periodInline: {
    fontSize: 28,
    fontWeight: '700',
  },
  minimalDate: {
    color: '#9CA3AF',
    fontSize: 18,
    marginTop: 6,
  },
  studioClock: {
    fontSize: 126,
  },
  studioMeta: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 2,
    marginTop: 8,
  },
});
