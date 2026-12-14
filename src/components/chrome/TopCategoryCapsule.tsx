import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { MODE_CATEGORIES } from '../../data/curatedMedia';
import { StandbyCategoryId, useStandbyStore } from '../../state/useStandbyStore';
import { STANDBY_COLORS } from '../../theme/standbyTokens';
import { HapticService } from '../../services/HapticService';

const GearSvg: React.FC<{ color: string }> = ({ color }) => (
  <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const PaletteSvg: React.FC<{ color: string }> = ({ color }) => (
  <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2C6.48 2 2 6.03 2 11c0 2.76 1.5 5 4.2 5 .95 0 1.47.48 1.47 1.18 0 .36-.12.73-.12 1.07C7.55 20.38 9.25 22 12 22c5.52 0 10-4.48 10-10S17.52 2 12 2Z"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx={7.5} cy={10.5} r={1.25} fill="#F26258" />
    <Circle cx={10.5} cy={7.2} r={1.25} fill="#F6E066" />
    <Circle cx={14.8} cy={7.8} r={1.25} fill="#94DF89" />
    <Circle cx={16.8} cy={11.5} r={1.25} fill="#6DAEF8" />
  </Svg>
);

const GridViewSvg: React.FC<{ color: string }> = ({ color }) => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Rect x={3} y={3} width={7.5} height={7.5} rx={2.2} stroke={color} strokeWidth={2} />
    <Rect x={13.5} y={3} width={7.5} height={7.5} rx={2.2} stroke={color} strokeWidth={2} />
    <Rect x={3} y={13.5} width={7.5} height={7.5} rx={2.2} stroke={color} strokeWidth={2} />
    <Rect x={13.5} y={13.5} width={7.5} height={7.5} rx={2.2} stroke={color} strokeWidth={2} />
  </Svg>
);

export const TopCategoryCapsule: React.FC = () => {
  const activeCategory = useStandbyStore((s) => s.activeCategory);
  const chromeVisible = useStandbyStore((s) => s.chromeVisible);
  const subIndex = useStandbyStore((s) => s.subIndexByCategory[s.activeCategory] ?? 0);
  const deskRoute = useStandbyStore((s) => s.deskRoute);

  const setActiveCategory = useStandbyStore((s) => s.setActiveCategory);
  const setOverviewOpen = useStandbyStore((s) => s.setOverviewOpen);
  const setSettingsOpen = useStandbyStore((s) => s.setSettingsOpen);
  const openCustomizationSheet = useStandbyStore((s) => s.openCustomizationSheet);

  if (!chromeVisible) return null;

  const handleSelect = (id: StandbyCategoryId) => {
    HapticService.trigger('tick');
    setActiveCategory(id);
  };

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View style={styles.leftBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <TouchableOpacity
            style={[styles.pill, styles.settingsPill]}
            onPress={() => {
              HapticService.trigger('tick');
              setSettingsOpen(true);
            }}
            activeOpacity={0.8}
          >
            <GearSvg color={STANDBY_COLORS.textSecondary} />
            <Text style={styles.pillText}>Settings</Text>
          </TouchableOpacity>

          {MODE_CATEGORIES.map((cat) => {
            const active = cat.id === activeCategory;
            const showCount = active && cat.subCount > 1;
            const suffix =
              cat.id === 'wifi' && deskRoute !== 'none'
                ? ` • ${deskRoute.toUpperCase()}`
                : showCount
                ? ` (${subIndex + 1}/${cat.subCount})`
                : cat.subCount > 1
                ? ` (${cat.subCount})`
                : '';

            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.pill, active && styles.pillActive]}
                onPress={() => handleSelect(cat.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {cat.shortLabel}
                  <Text style={styles.countText}>{suffix}</Text>
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.rightActions}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => {
            HapticService.trigger('tick');
            openCustomizationSheet(activeCategory === 'vibes' ? 'vibes' : 'foreground');
          }}
          activeOpacity={0.8}
        >
          <PaletteSvg color={STANDBY_COLORS.textPrimary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => {
            HapticService.trigger('tick');
            setOverviewOpen(true);
          }}
          activeOpacity={0.8}
        >
          <GridViewSvg color={STANDBY_COLORS.textPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    zIndex: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftBar: {
    flex: 1,
    backgroundColor: 'rgba(18, 19, 25, 0.84)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: STANDBY_COLORS.borderSubtle,
    paddingHorizontal: 6,
    paddingVertical: 5,
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: 'rgba(34, 36, 46, 0.7)',
  },
  settingsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillActive: {
    backgroundColor: STANDBY_COLORS.pillActive,
    borderWidth: 1,
    borderColor: STANDBY_COLORS.pillActiveBorder,
  },
  pillText: {
    color: STANDBY_COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  pillTextActive: {
    color: STANDBY_COLORS.accentLavender,
    fontWeight: '700',
  },
  countText: {
    fontSize: 11,
    opacity: 0.78,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(28, 30, 38, 0.9)',
    borderWidth: 1,
    borderColor: STANDBY_COLORS.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGlyph: {
    color: STANDBY_COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
});
