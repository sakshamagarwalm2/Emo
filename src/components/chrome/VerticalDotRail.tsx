import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { MODE_CATEGORIES } from '../../data/curatedMedia';
import { useStandbyStore } from '../../state/useStandbyStore';
import { HapticService } from '../../services/HapticService';

export const VerticalDotRail: React.FC = () => {
  const activeCategory = useStandbyStore((s) => s.activeCategory);
  const subIndex = useStandbyStore((s) => s.subIndexByCategory[activeCategory] ?? 0);
  const setSubIndex = useStandbyStore((s) => s.setSubIndex);

  const meta = MODE_CATEGORIES.find((m) => m.id === activeCategory);
  const count = meta?.subCount ?? 1;
  if (count <= 1) return null;

  return (
    <View style={styles.rail} pointerEvents="box-none">
      {Array.from({ length: count }).map((_, idx) => {
        const active = idx === subIndex;
        return (
          <TouchableOpacity
            key={idx}
            hitSlop={{ top: 6, bottom: 6, left: 10, right: 10 }}
            onPress={() => {
              HapticService.trigger('tick');
              setSubIndex(activeCategory, idx);
            }}
            style={styles.dotHit}
          >
            <View style={[styles.dot, active ? styles.dotActive : null]} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  rail: {
    position: 'absolute',
    right: 10,
    top: '28%',
    zIndex: 25,
    alignItems: 'center',
    gap: 8,
  },
  dotHit: {
    padding: 2,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  dotActive: {
    height: 16,
    backgroundColor: '#FFFFFF',
  },
});
