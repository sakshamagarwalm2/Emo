import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DeskPanelBridge } from '../services/DeskPanelBridge';
import { HapticService } from '../services/HapticService';
import { TemperatureUnit, useStandbyStore, WeekStartDay } from '../state/useStandbyStore';
import { STANDBY_COLORS } from '../theme/standbyTokens';

type SettingsSection = 'general' | 'display' | 'photos' | 'pc';

export const SettingsView: React.FC = () => {
  const settingsOpen = useStandbyStore((s) => s.settingsOpen);
  const setSettingsOpen = useStandbyStore((s) => s.setSettingsOpen);
  const setActiveCategory = useStandbyStore((s) => s.setActiveCategory);

  const tempUnit = useStandbyStore((s) => s.tempUnit);
  const weekStart = useStandbyStore((s) => s.weekStart);
  const hour12 = useStandbyStore((s) => s.hour12);
  const showSeconds = useStandbyStore((s) => s.showSeconds);
  const nightModeEnabled = useStandbyStore((s) => s.nightModeEnabled);
  const keepScreenAwake = useStandbyStore((s) => s.keepScreenAwake);
  const customPhotos = useStandbyStore((s) => s.customPhotos);

  const setTempUnit = useStandbyStore((s) => s.setTempUnit);
  const setWeekStart = useStandbyStore((s) => s.setWeekStart);
  const setHour12 = useStandbyStore((s) => s.setHour12);
  const setShowSeconds = useStandbyStore((s) => s.setShowSeconds);
  const setNightModeEnabled = useStandbyStore((s) => s.setNightModeEnabled);
  const setKeepScreenAwake = useStandbyStore((s) => s.setKeepScreenAwake);

  const [section, setSection] = useState<SettingsSection>('general');

  if (!settingsOpen) return null;

  const tempChoices: Array<{ id: TemperatureUnit; label: string }> = [
    { id: 'celsius', label: 'Celsius' },
    { id: 'fahrenheit', label: 'Fahrenheit' },
    { id: 'kelvin', label: 'Kelvin' },
  ];

  const weekChoices: Array<{ id: WeekStartDay; label: string }> = [
    { id: 'saturday', label: 'Saturday' },
    { id: 'sunday', label: 'Sunday' },
    { id: 'monday', label: 'Monday' },
  ];

  return (
    <View style={styles.overlay}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => {
            HapticService.trigger('tick');
            setSettingsOpen(false);
          }}
        >
          <Text style={styles.backText}>←  Settings</Text>
        </TouchableOpacity>
        <View style={styles.proBadge}>
          <Text style={styles.proText}>EMO StandBy OS</Text>
        </View>
      </View>

      <View style={styles.bodyRow}>
        {/* Left Navigation Rail matching Screenshot 12 */}
        <View style={styles.rail}>
          {(
            [
              { id: 'general', icon: '⚙', label: 'General' },
              { id: 'display', icon: '☾', label: 'Night & Clock' },
              { id: 'photos', icon: '🖼', label: 'Photo Slides' },
              { id: 'pc', icon: '💻', label: 'PC & Wi-Fi' },
            ] as const
          ).map((item) => {
            const on = item.id === section;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.railItem, on && styles.railItemActive]}
                onPress={() => {
                  HapticService.trigger('tick');
                  setSection(item.id);
                }}
              >
                <Text style={[styles.railIcon, on && styles.railLabelActive]}>{item.icon}</Text>
                <Text style={[styles.railLabel, on && styles.railLabelActive]}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
          {section === 'general' && (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Temperature Unit</Text>
                <View style={styles.segmentedRow}>
                  {tempChoices.map((c) => {
                    const active = c.id === tempUnit;
                    return (
                      <TouchableOpacity
                        key={c.id}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                        onPress={() => setTempUnit(c.id)}
                      >
                        <Text style={[styles.segText, active && styles.segTextActive]}>{c.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Start of the Week</Text>
                <View style={styles.segmentedRow}>
                  {weekChoices.map((w) => {
                    const active = w.id === weekStart;
                    return (
                      <TouchableOpacity
                        key={w.id}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                        onPress={() => setWeekStart(w.id)}
                      >
                        <Text style={[styles.segText, active && styles.segTextActive]}>{w.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Clock Format</Text>
                <View style={styles.segmentedRow}>
                  <TouchableOpacity
                    style={[styles.segBtn, hour12 && styles.segBtnActive]}
                    onPress={() => setHour12(true)}
                  >
                    <Text style={[styles.segText, hour12 && styles.segTextActive]}>12-Hour (AM/PM)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.segBtn, !hour12 && styles.segBtnActive]}
                    onPress={() => setHour12(false)}
                  >
                    <Text style={[styles.segText, !hour12 && styles.segTextActive]}>24-Hour</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </>
          )}

          {section === 'display' && (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Seconds on Clocks</Text>
                <View style={styles.segmentedRow}>
                  <TouchableOpacity
                    style={[styles.segBtn, showSeconds && styles.segBtnActive]}
                    onPress={() => setShowSeconds(true)}
                  >
                    <Text style={[styles.segText, showSeconds && styles.segTextActive]}>Show Seconds</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.segBtn, !showSeconds && styles.segBtnActive]}
                    onPress={() => setShowSeconds(false)}
                  >
                    <Text style={[styles.segText, !showSeconds && styles.segTextActive]}>Hide Seconds</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Night Dimming Tint</Text>
                <View style={styles.segmentedRow}>
                  <TouchableOpacity
                    style={[styles.segBtn, nightModeEnabled && styles.segBtnActive]}
                    onPress={() => setNightModeEnabled(true)}
                  >
                    <Text style={[styles.segText, nightModeEnabled && styles.segTextActive]}>Warm Red Night ON</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.segBtn, !nightModeEnabled && styles.segBtnActive]}
                    onPress={() => setNightModeEnabled(false)}
                  >
                    <Text style={[styles.segText, !nightModeEnabled && styles.segTextActive]}>Full Color</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>StandBy Screen Always On</Text>
                <View style={styles.segmentedRow}>
                  <TouchableOpacity
                    style={[styles.segBtn, keepScreenAwake && styles.segBtnActive]}
                    onPress={() => setKeepScreenAwake(true)}
                  >
                    <Text style={[styles.segText, keepScreenAwake && styles.segTextActive]}>Keep Awake</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.segBtn, !keepScreenAwake && styles.segBtnActive]}
                    onPress={() => setKeepScreenAwake(false)}
                  >
                    <Text style={[styles.segText, !keepScreenAwake && styles.segTextActive]}>Allow Sleep</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </>
          )}

          {section === 'photos' && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Custom Slideshow Library ({customPhotos.length} added)</Text>
              <Text style={styles.hint}>
                Pick downloaded Pinterest images or wallpapers from your phone gallery to cycle inside Photo Slides.
              </Text>
              <View style={styles.segmentedRow}>
                <TouchableOpacity
                  style={[styles.segBtn, styles.segBtnActive]}
                  onPress={() => DeskPanelBridge.getInstance().pickLocalPhotos()}
                >
                  <Text style={styles.segTextActive}>Add Photos from Gallery</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {section === 'pc' && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Windows & Mac Mini — EMO Dock Agent</Text>
              <Text style={styles.hint}>
                Manage Wi-Fi computers, scan LAN for your Mac Mini, or open PhoneBridge notification settings.
              </Text>
              <View style={styles.segmentedRow}>
                <TouchableOpacity
                  style={[styles.segBtn, styles.segBtnActive]}
                  onPress={() => {
                    setSettingsOpen(false);
                    setActiveCategory('wifi');
                  }}
                >
                  <Text style={styles.segTextActive}>Open Wi-Fi Computers</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.segBtn}
                  onPress={() => DeskPanelBridge.getInstance().openBridgeSettings()}
                >
                  <Text style={styles.segText}>PhoneBridge Permissions</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 55,
    backgroundColor: '#000000',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  backText: {
    color: '#F3F4F6',
    fontSize: 19,
    fontWeight: '600',
  },
  proBadge: {
    backgroundColor: STANDBY_COLORS.accentLavender,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  proText: {
    color: STANDBY_COLORS.onAccent,
    fontSize: 12,
    fontWeight: '700',
  },
  bodyRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 14,
  },
  rail: {
    width: 112,
    gap: 6,
  },
  railItem: {
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 16,
    gap: 3,
  },
  railItemActive: {
    backgroundColor: '#242230',
  },
  railIcon: {
    color: '#9CA3AF',
    fontSize: 18,
  },
  railLabel: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '600',
  },
  railLabelActive: {
    color: STANDBY_COLORS.accentLavender,
    fontWeight: '700',
  },
  panel: {
    flex: 1,
  },
  panelContent: {
    gap: 10,
    paddingBottom: 24,
  },
  card: {
    backgroundColor: '#121218',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 14,
    gap: 10,
  },
  cardTitle: {
    color: '#F3F4F6',
    fontSize: 15,
    fontWeight: '700',
  },
  hint: {
    color: '#9CA3AF',
    fontSize: 12,
    lineHeight: 17,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 24,
    backgroundColor: '#1C1D25',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBtnActive: {
    backgroundColor: STANDBY_COLORS.accentLavender,
  },
  segText: {
    color: '#D1D5DB',
    fontSize: 13,
    fontWeight: '600',
  },
  segTextActive: {
    color: STANDBY_COLORS.onAccent,
    fontWeight: '700',
  },
});
