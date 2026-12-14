import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MODE_CATEGORIES } from '../../data/curatedMedia';
import { StandbyCategoryId, useStandbyStore } from '../../state/useStandbyStore';
import { STANDBY_COLORS } from '../../theme/standbyTokens';
import { HapticService } from '../../services/HapticService';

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
            style={styles.pill}
            onPress={() => {
              HapticService.trigger('tick');
              setSettingsOpen(true);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.pillText}>⚙ Settings</Text>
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
            openCustomizationSheet(activeCategory === 'vibes' ? 'vibes' : 'fonts');
          }}
          activeOpacity={0.8}
        >
          <Text style={styles.iconGlyph}>🎨</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => {
            HapticService.trigger('tick');
            setOverviewOpen(true);
          }}
          activeOpacity={0.8}
        >
          <Text style={styles.iconGlyph}>⊞</Text>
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
