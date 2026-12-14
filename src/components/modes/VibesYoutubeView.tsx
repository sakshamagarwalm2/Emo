import React, { useEffect, useMemo, useState } from 'react';
import {
  HostComponent,
  requireNativeComponent,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
  ViewProps,
} from 'react-native';
import { DAILY_QUOTES } from '../../data/curatedMedia';
import { HapticService } from '../../services/HapticService';
import { formatClockParts, useStandbyStore } from '../../state/useStandbyStore';
import { CLOCK_FONTS, STANDBY_COLORS } from '../../theme/standbyTokens';

interface NativeAmbientVideoProps extends ViewProps {
  sourceConfig: string;
}

const NativeAmbientVideoView: HostComponent<NativeAmbientVideoProps> =
  requireNativeComponent<NativeAmbientVideoProps>('AmbientVideoView');

export const VibesYoutubeView: React.FC = () => {
  const subIndex = useStandbyStore((s) => s.subIndexByCategory.vibes ?? 0);
  const activeVibe = useStandbyStore((s) => s.activeVibe);
  const vibesMuted = useStandbyStore((s) => s.vibesMuted);
  const vibesPlaying = useStandbyStore((s) => s.vibesPlaying);
  const vibesInteractions = useStandbyStore((s) => s.vibesInteractions);
  const hour12 = useStandbyStore((s) => s.hour12);
  const showSeconds = useStandbyStore((s) => s.showSeconds);
  const clockFontId = useStandbyStore((s) => s.clockFontId);
  const foregroundHex = useStandbyStore((s) => s.foregroundHex);
  const chromeVisible = useStandbyStore((s) => s.chromeVisible);

  const setVibesMuted = useStandbyStore((s) => s.setVibesMuted);
  const setVibesPlaying = useStandbyStore((s) => s.setVibesPlaying);
  const setVibesInteractions = useStandbyStore((s) => s.setVibesInteractions);
  const openCustomizationSheet = useStandbyStore((s) => s.openCustomizationSheet);

  const [now, setNow] = useState(() => new Date());
  const [quoteIdx, setQuoteIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const parts = formatClockParts(now, hour12);
  const font = CLOCK_FONTS.find((f) => f.id === clockFontId) || CLOCK_FONTS[0];

  const sourceConfig = useMemo(
    () =>
      JSON.stringify({
        kind: activeVibe.kind,
        videoId: activeVibe.videoId || '',
        audioPreset: activeVibe.audioPreset || 'rain',
        muted: vibesMuted,
        playing: vibesPlaying,
        interactive: vibesInteractions,
      }),
    [activeVibe, vibesMuted, vibesPlaying, vibesInteractions]
  );

  // Sub-mode 1: Calm Quotes Card (Screenshot 11 Relax & Inspire #2)
  if (subIndex === 1) {
    const q = DAILY_QUOTES[quoteIdx % DAILY_QUOTES.length];
    return (
      <TouchableOpacity
        style={styles.quoteRoot}
        activeOpacity={0.95}
        onPress={() => setQuoteIdx((i) => i + 1)}
      >
        <Text style={styles.bigMark}>“</Text>
        <Text style={styles.inspireQuote}>{q.text}</Text>
        <Text style={[styles.inspireAuthor, { color: foregroundHex }]}>— {q.author}</Text>
      </TouchableOpacity>
    );
  }

  // Default Sub-mode 0: Fullscreen YouTube Video / Audio Ambient Mode (Screenshots 06 & 07)
  return (
    <View style={styles.root}>
      <NativeAmbientVideoView sourceConfig={sourceConfig} style={StyleSheet.absoluteFill} />
      <View style={styles.scrim} pointerEvents="none" />

      {/* Center Clock + Track Name + Mute Button matching Screenshot 06 */}
      <View style={styles.centerOverlay} pointerEvents="box-none">
        <Text
          style={[
            styles.vibeClock,
            {
              color: foregroundHex,
              fontFamily: font.fontFamily,
              fontWeight: font.fontWeight,
              fontStyle: font.fontStyle,
              letterSpacing: font.letterSpacing ?? -2,
            },
          ]}
        >
          {parts.hh}:{parts.mm}
          {showSeconds ? <Text style={styles.vibePeriod}>:{parts.ss}</Text> : null}
          {parts.period ? <Text style={styles.vibePeriod}> {parts.period}</Text> : null}
        </Text>

        <Text style={styles.vibeTitle}>{activeVibe.title}</Text>
        <Text style={styles.vibeSub}>{activeVibe.subtitle}</Text>

        <View style={styles.audioRow}>
          <TouchableOpacity
            style={styles.soundBtn}
            onPress={() => {
              HapticService.trigger('tick');
              setVibesMuted(!vibesMuted);
            }}
          >
            <Text style={styles.soundBtnText}>{vibesMuted ? '🔇' : '🔊'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.soundBtn}
            onPress={() => {
              HapticService.trigger('tick');
              setVibesPlaying(!vibesPlaying);
            }}
          >
            <Text style={styles.soundBtnText}>{vibesPlaying ? '⏸' : '▶'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Bottom-left Interactions Pill (Screenshot 07) & Bottom Customize Pill (Screenshot 08) */}
      {chromeVisible && (
        <View style={styles.bottomRow} pointerEvents="box-none">
          <View style={styles.interactionsPill}>
            <Text style={styles.interactionsLabel}>Interactions</Text>
            <Switch
              value={vibesInteractions}
              onValueChange={(v) => {
                HapticService.trigger('tick');
                setVibesInteractions(v);
              }}
              trackColor={{ false: '#3E3A54', true: STANDBY_COLORS.accentLavenderStrong }}
              thumbColor={vibesInteractions ? '#FFFFFF' : '#CBD5E1'}
            />
          </View>

          <TouchableOpacity
            style={styles.customizePill}
            onPress={() => {
              HapticService.trigger('tick');
              openCustomizationSheet('vibes');
            }}
          >
            <Text style={styles.customizeText}>Vibes • Fonts • Colors</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  centerOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 24,
  },
  vibeClock: {
    fontSize: 78,
    letterSpacing: -1,
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
  },
  vibePeriod: {
    fontSize: 22,
    fontWeight: '700',
  },
  vibeTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginTop: 6,
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowRadius: 8,
  },
  vibeSub: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 13,
    marginTop: 2,
    textDecorationLine: 'underline',
  },
  audioRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  soundBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(15, 16, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundBtnText: {
    color: '#FFFFFF',
    fontSize: 18,
  },
  bottomRow: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  interactionsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(24, 24, 32, 0.86)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  interactionsLabel: {
    color: '#F3F4F6',
    fontSize: 13,
    fontWeight: '600',
  },
  customizePill: {
    backgroundColor: 'rgba(34, 31, 48, 0.9)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: STANDBY_COLORS.pillActiveBorder,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  customizeText: {
    color: STANDBY_COLORS.accentLavender,
    fontSize: 13,
    fontWeight: '700',
  },
  quoteRoot: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 64,
  },
  bigMark: {
    color: 'rgba(255,255,255,0.2)',
    fontSize: 64,
    fontFamily: 'serif',
    marginBottom: -14,
  },
  inspireQuote: {
    color: '#F9FAFB',
    fontSize: 28,
    fontFamily: 'serif',
    textAlign: 'center',
    lineHeight: 38,
  },
  inspireAuthor: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 14,
  },
});
