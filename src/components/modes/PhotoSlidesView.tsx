import React, { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DeskPanelBridge } from '../../services/DeskPanelBridge';
import { formatClockParts, formatTemperature, getAllSlides, useStandbyStore } from '../../state/useStandbyStore';
import { CLOCK_FONTS, STANDBY_COLORS } from '../../theme/standbyTokens';

export const PhotoSlidesView: React.FC = () => {
  const subIndex = useStandbyStore((s) => s.subIndexByCategory.photos ?? 0);
  const customPhotos = useStandbyStore((s) => s.customPhotos);
  const hour12 = useStandbyStore((s) => s.hour12);
  const slideshowIntervalSec = useStandbyStore((s) => s.slideshowIntervalSec);
  const clockFontId = useStandbyStore((s) => s.clockFontId);
  const foregroundHex = useStandbyStore((s) => s.foregroundHex);
  const battery = useStandbyStore((s) => s.battery);
  const telemetry = useStandbyStore((s) => s.deskTelemetry);
  const tempUnit = useStandbyStore((s) => s.tempUnit);
  const chromeVisible = useStandbyStore((s) => s.chromeVisible);
  const openCustomizationSheet = useStandbyStore((s) => s.openCustomizationSheet);

  const slides = useMemo(() => getAllSlides(), [customPhotos]);
  const [slideIdx, setSlideIdx] = useState(0);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (slides.length <= 1) return;
    const t = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, Math.max(4, slideshowIntervalSec) * 1000);
    return () => clearInterval(t);
  }, [slides.length, slideshowIntervalSec]);

  const currentSlide = slides[slideIdx % slides.length] || slides[0];
  const parts = formatClockParts(now, hour12);
  const font = CLOCK_FONTS.find((f) => f.id === clockFontId) || CLOCK_FONTS[0];
  const pcTemp = telemetry.cpuTemp ?? telemetry.gpuTemp ?? null;

  if (subIndex === 1) {
    // Polaroid Multi-Photo Collage (Screenshot 03 Photo Slides #2)
    const picA = slides[0];
    const picB = slides[1 % slides.length];
    const picC = slides[2 % slides.length];
    return (
      <View style={styles.collageRoot}>
        <View style={[styles.polaroid, { transform: [{ rotate: '-8deg' }], left: 60 }]}>
          <Image source={{ uri: picB.uri }} style={styles.polaroidImg} resizeMode="cover" />
        </View>
        <View style={[styles.polaroid, { transform: [{ rotate: '6deg' }], right: 70 }]}>
          <Image source={{ uri: picC.uri }} style={styles.polaroidImg} resizeMode="cover" />
        </View>
        <View style={[styles.polaroid, styles.polaroidCenter]}>
          <Image source={{ uri: picA.uri }} style={styles.polaroidImg} resizeMode="cover" />
        </View>

        <View style={styles.collageCorner}>
          <Text style={[styles.collageClock, { color: foregroundHex }]}>
            {parts.hh}:{parts.mm} {parts.period}
          </Text>
          <Text style={styles.collageDate}>
            {now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </Text>
        </View>
      </View>
    );
  }

  // Sub-mode 0: Fullscreen Wallpaper Slideshow + Outlined Bottom-Left Clock (Screenshot 04)
  return (
    <View style={styles.fullRoot}>
      {currentSlide && (
        <Image source={{ uri: currentSlide.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      )}
      <View style={styles.bottomScrim} />

      <View style={styles.overlayBottom}>
        <View style={styles.clockGroup}>
          <Text
            style={[
              styles.outlineTime,
              {
                fontFamily: font.fontFamily,
                fontWeight: font.fontWeight,
              },
            ]}
          >
            {parts.hh}:{parts.mm}
            {parts.period ? <Text style={styles.outlinePeriod}> {parts.period}</Text> : null}
          </Text>
        </View>

        <View style={styles.metaGroup}>
          <Text style={styles.metaDate}>
            {now.toLocaleDateString('en-US', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </Text>
          <Text style={styles.metaBattery}>
            {battery.level}% {battery.plugged ? '(charging)' : '(on battery)'}
            {battery.watts != null ? ` • ${battery.watts}W` : ''}
            {pcTemp != null ? `  |  PC ${formatTemperature(pcTemp, tempUnit)}` : ''}
          </Text>
        </View>
      </View>

      {chromeVisible && (
        <View style={styles.photoControls}>
          <TouchableOpacity
            style={styles.photoBtn}
            onPress={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
          >
            <Text style={styles.photoBtnText}>Next Slide</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.photoBtn}
            onPress={() => DeskPanelBridge.getInstance().pickLocalPhotos()}
          >
            <Text style={styles.photoBtnText}>+ Gallery</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.photoBtn}
            onPress={() => openCustomizationSheet('options')}
          >
            <Text style={styles.photoBtnText}>URL / Pinterest</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  fullRoot: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'flex-end',
  },
  bottomScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '45%',
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
  },
  overlayBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 28,
    paddingBottom: 22,
    gap: 18,
  },
  clockGroup: {
    justifyContent: 'flex-end',
  },
  outlineTime: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 78,
    letterSpacing: -2,
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  outlinePeriod: {
    fontSize: 22,
    fontWeight: '700',
  },
  metaGroup: {
    paddingBottom: 10,
    gap: 3,
  },
  metaDate: {
    color: '#F3F4F6',
    fontSize: 15,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowRadius: 6,
  },
  metaBattery: {
    color: '#D1D5DB',
    fontSize: 13,
    fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowRadius: 6,
  },
  photoControls: {
    position: 'absolute',
    right: 28,
    bottom: 24,
    flexDirection: 'row',
    gap: 8,
  },
  photoBtn: {
    backgroundColor: 'rgba(20, 22, 30, 0.85)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: STANDBY_COLORS.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  photoBtnText: {
    color: '#F3F4F6',
    fontSize: 12,
    fontWeight: '600',
  },
  collageRoot: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  polaroid: {
    position: 'absolute',
    width: 240,
    height: 175,
    backgroundColor: '#F3F4F6',
    padding: 8,
    paddingBottom: 24,
    borderRadius: 6,
  },
  polaroidCenter: {
    zIndex: 4,
    transform: [{ rotate: '1.5deg' }],
  },
  polaroidImg: {
    width: '100%',
    height: '100%',
    borderRadius: 2,
  },
  collageCorner: {
    position: 'absolute',
    bottom: 20,
    right: 28,
    alignItems: 'flex-end',
    zIndex: 8,
  },
  collageClock: {
    fontSize: 38,
    fontWeight: '800',
  },
  collageDate: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
});
