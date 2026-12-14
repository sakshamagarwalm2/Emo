import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MODE_CATEGORIES } from '../../data/curatedMedia';
import { StandbyCategoryId, useStandbyStore } from '../../state/useStandbyStore';
import { STANDBY_COLORS } from '../../theme/standbyTokens';
import { HapticService } from '../../services/HapticService';

interface PreviewTile {
  category: StandbyCategoryId;
  subIndex: number;
  title: string;
  badge?: string;
  bg: string;
  accent: string;
  previewText: string;
  previewSub: string;
}

const COLUMN_PREVIEWS: Record<StandbyCategoryId, PreviewTile[]> = {
  duo: [
    { category: 'duo', subIndex: 0, title: 'Pastel Duo', bg: '#09090D', accent: '#F6E066', previewText: '4:22', previewSub: 'Calendar + Pastel' },
    { category: 'duo', subIndex: 1, title: 'Analog + Cal', bg: '#111318', accent: '#F26258', previewText: '🕒 14', previewSub: 'Dial + Month' },
    { category: 'duo', subIndex: 2, title: 'Clock + PC', bg: '#0D131D', accent: '#6DAEF8', previewText: '54°C', previewSub: 'Dual Telemetry' },
    { category: 'duo', subIndex: 3, title: 'Hindu Panchang', badge: 'NEW', bg: '#1A1109', accent: '#FDBA74', previewText: 'ॐ ☀ ☾', previewSub: 'Tithi + Sun & Moon' },
  ],
  clocks: [
    { category: 'clocks', subIndex: 0, title: 'Neon Brick', bg: '#1F0F1C', accent: '#F48FB1', previewText: '4:24 PM', previewSub: 'Neon Glow' },
    { category: 'clocks', subIndex: 1, title: 'Pastel Block', bg: '#9AA863', accent: '#B8F255', previewText: '11:14', previewSub: 'Bold Material' },
    { category: 'clocks', subIndex: 2, title: 'Flip Emerald', bg: '#0B1210', accent: '#00E676', previewText: '11 14', previewSub: 'Retro Cards' },
    { category: 'clocks', subIndex: 3, title: 'Outline OLED', bg: '#080A0F', accent: '#E2E8F0', previewText: '4:26', previewSub: 'Minimal Stroke' },
    { category: 'clocks', subIndex: 4, title: 'Swiss Analog', bg: '#121318', accent: '#F87171', previewText: '◔', previewSub: 'Clean Hands' },
    { category: 'clocks', subIndex: 5, title: 'Studio Serif', bg: '#14111D', accent: '#D0BCFF', previewText: '12:34', previewSub: 'Custom Font' },
  ],
  photos: [
    { category: 'photos', subIndex: 0, title: 'Wallpaper Slide', bg: '#0B1E30', accent: '#93C5FD', previewText: '4:26', previewSub: 'Curated & Gallery' },
    { category: 'photos', subIndex: 1, title: 'Polaroid Collage', bg: '#181410', accent: '#FDE68A', previewText: '🖼', previewSub: 'Multi Frame' },
  ],
  tools: [
    { category: 'tools', subIndex: 0, title: 'Agenda', bg: '#14151B', accent: '#94A3B8', previewText: 'Thu 18', previewSub: 'Upcoming Events' },
    { category: 'tools', subIndex: 1, title: 'Visual Timer', bg: '#2B4268', accent: '#FFFFFF', previewText: '05:00', previewSub: 'Full Fill Bar' },
    { category: 'tools', subIndex: 2, title: 'Pomodoro Focus', badge: 'NEW', bg: '#6E223A', accent: '#FDA4AF', previewText: '25:00', previewSub: 'Focus Sessions' },
    { category: 'tools', subIndex: 3, title: 'Stopwatch', badge: 'NEW', bg: '#1A1315', accent: '#F97316', previewText: '00:14.8', previewSub: 'Lap Counter' },
  ],
  dashboards: [
    { category: 'dashboards', subIndex: 0, title: 'Material Split', badge: 'NEW', bg: '#1E1A36', accent: '#D0BCFF', previewText: 'Daylight', previewSub: 'Quote • Media • Bat' },
    { category: 'dashboards', subIndex: 1, title: 'Master System', badge: 'NEW', bg: '#230D0D', accent: '#F87171', previewText: 'SYSTEM', previewSub: 'LCARS PC Telemetry' },
    { category: 'dashboards', subIndex: 2, title: 'Power HUD', badge: 'NEW', bg: '#0A0B0E', accent: '#FFFFFF', previewText: '74%', previewSub: 'Wattage & Charge' },
  ],
  media: [
    { category: 'media', subIndex: 0, title: 'Album Blur Player', bg: '#1E2530', accent: '#E2E8F0', previewText: '▶ ⏸', previewSub: 'Phone & PC Music' },
  ],
  weather: [
    { category: 'weather', subIndex: 0, title: 'Detailed Card', bg: '#0F131A', accent: '#7DD3FC', previewText: '24°C', previewSub: 'Hourly + Feels Like' },
    { category: 'weather', subIndex: 1, title: 'Glass Weather', bg: '#373C44', accent: '#FFFFFF', previewText: '11:16', previewSub: 'Minimal Overlay' },
    { category: 'weather', subIndex: 2, title: 'Warm Card', badge: 'NEW', bg: '#2D211B', accent: '#FDBA74', previewText: '17:30', previewSub: 'Rain & Hi/Lo' },
  ],
  vibes: [
    { category: 'vibes', subIndex: 0, title: 'Relax & Vibes', bg: '#181E38', accent: '#A5B4FC', previewText: 'Raining', previewSub: 'YouTube & Radios' },
    { category: 'vibes', subIndex: 1, title: 'Inspire Quotes', bg: '#0B0B0F', accent: '#E2E8F0', previewText: '“...”', previewSub: 'Calm Typography' },
  ],
  pc_dock: [
    { category: 'pc_dock', subIndex: 0, title: 'PhoneBox Dock', bg: '#090F17', accent: '#38BDF8', previewText: 'PC', previewSub: '163 Widgets & Temps' },
  ],
  wifi: [
    { category: 'wifi', subIndex: 0, title: 'Wi-Fi Computers', bg: '#0A1914', accent: '#34D399', previewText: 'LAN', previewSub: 'Windows & Mac Mini' },
  ],
};

export const OverviewGridDrawer: React.FC = () => {
  const overviewOpen = useStandbyStore((s) => s.overviewOpen);
  const activeCategory = useStandbyStore((s) => s.activeCategory);
  const activeSubIndex = useStandbyStore((s) => s.subIndexByCategory[activeCategory] ?? 0);

  const setOverviewOpen = useStandbyStore((s) => s.setOverviewOpen);
  const setSettingsOpen = useStandbyStore((s) => s.setSettingsOpen);
  const setActiveCategory = useStandbyStore((s) => s.setActiveCategory);
  const setSubIndex = useStandbyStore((s) => s.setSubIndex);

  if (!overviewOpen) return null;

  const pickTile = (tile: PreviewTile) => {
    HapticService.trigger('tick');
    setSubIndex(tile.category, tile.subIndex);
    setActiveCategory(tile.category);
  };

  return (
    <View style={styles.overlay}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerPill}
          onPress={() => {
            HapticService.trigger('tick');
            setSettingsOpen(true);
          }}
        >
          <Text style={styles.headerPillText}>⚙ Settings</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>All StandBy Modes</Text>

        <TouchableOpacity
          style={[styles.headerPill, styles.donePill]}
          onPress={() => {
            HapticService.trigger('tick');
            setOverviewOpen(false);
          }}
        >
          <Text style={styles.donePillText}>Done</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.columnsRow}
      >
        {MODE_CATEGORIES.map((cat) => {
          const tiles = COLUMN_PREVIEWS[cat.id] || [];
          return (
            <View key={cat.id} style={styles.column}>
              <Text style={styles.columnTitle} numberOfLines={1}>
                {cat.label}
              </Text>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.columnStack}>
                {tiles.map((tile) => {
                  const selected =
                    tile.category === activeCategory && tile.subIndex === activeSubIndex;
                  return (
                    <TouchableOpacity
                      key={`${tile.category}-${tile.subIndex}`}
                      style={[
                        styles.previewCard,
                        { backgroundColor: tile.bg },
                        selected && styles.previewCardSelected,
                      ]}
                      onPress={() => pickTile(tile)}
                      activeOpacity={0.82}
                    >
                      {tile.badge && (
                        <View style={styles.newBadge}>
                          <Text style={styles.newBadgeText}>{tile.badge}</Text>
                        </View>
                      )}
                      <Text style={[styles.previewMain, { color: tile.accent }]} numberOfLines={1}>
                        {tile.previewText}
                      </Text>
                      <Text style={styles.previewTitle} numberOfLines={1}>
                        {tile.title}
                      </Text>
                      <Text style={styles.previewSub} numberOfLines={1}>
                        {tile.previewSub}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 50,
    backgroundColor: 'rgba(8, 8, 12, 0.96)',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerPill: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: '#2E2F3D',
  },
  headerPillText: {
    color: STANDBY_COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  headerTitle: {
    color: STANDBY_COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  donePill: {
    backgroundColor: STANDBY_COLORS.accentLavender,
  },
  donePillText: {
    color: STANDBY_COLORS.onAccent,
    fontSize: 13,
    fontWeight: '700',
  },
  columnsRow: {
    flexDirection: 'row',
    gap: 14,
    paddingRight: 16,
  },
  column: {
    width: 174,
    height: '100%',
  },
  columnTitle: {
    color: '#F3F4F6',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
  },
  columnStack: {
    gap: 10,
    paddingBottom: 24,
  },
  previewCard: {
    height: 92,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    padding: 10,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  previewCardSelected: {
    borderColor: STANDBY_COLORS.accentLavender,
    borderWidth: 2,
  },
  newBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: STANDBY_COLORS.badgeNewBg,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  newBadgeText: {
    color: STANDBY_COLORS.badgeNewText,
    fontSize: 9,
    fontWeight: '800',
  },
  previewMain: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  previewTitle: {
    color: '#F3F4F6',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  previewSub: {
    color: '#9CA3AF',
    fontSize: 10,
  },
});
