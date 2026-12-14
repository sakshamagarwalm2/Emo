import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { CURATED_WALLPAPERS, MODE_CATEGORIES } from '../../data/curatedMedia';
import { HapticService } from '../../services/HapticService';
import { StandbyCategoryId, useStandbyStore } from '../../state/useStandbyStore';
import { STANDBY_COLORS } from '../../theme/standbyTokens';

interface PreviewTile {
  category: StandbyCategoryId;
  subIndex: number;
  badge?: string;
}

const COLUMN_PREVIEWS: Record<StandbyCategoryId, PreviewTile[]> = {
  duo: [
    { category: 'duo', subIndex: 0 },
    { category: 'duo', subIndex: 1 },
    { category: 'duo', subIndex: 2 },
    { category: 'duo', subIndex: 3, badge: 'NEW' },
  ],
  clocks: [
    { category: 'clocks', subIndex: 0 },
    { category: 'clocks', subIndex: 1 },
    { category: 'clocks', subIndex: 2 },
    { category: 'clocks', subIndex: 3 },
    { category: 'clocks', subIndex: 4 },
    { category: 'clocks', subIndex: 5 },
  ],
  photos: [
    { category: 'photos', subIndex: 0 },
    { category: 'photos', subIndex: 1 },
  ],
  tools: [
    { category: 'tools', subIndex: 0 },
    { category: 'tools', subIndex: 1 },
    { category: 'tools', subIndex: 2, badge: 'NEW' },
    { category: 'tools', subIndex: 3, badge: 'NEW' },
  ],
  dashboards: [
    { category: 'dashboards', subIndex: 0, badge: 'NEW' },
    { category: 'dashboards', subIndex: 1, badge: 'NEW' },
    { category: 'dashboards', subIndex: 2, badge: 'NEW' },
  ],
  media: [{ category: 'media', subIndex: 0 }],
  weather: [
    { category: 'weather', subIndex: 0 },
    { category: 'weather', subIndex: 1 },
    { category: 'weather', subIndex: 2, badge: 'NEW' },
  ],
  vibes: [
    { category: 'vibes', subIndex: 0 },
    { category: 'vibes', subIndex: 1 },
  ],
  pc_dock: [{ category: 'pc_dock', subIndex: 0 }],
  wifi: [{ category: 'wifi', subIndex: 0 }],
};

const MiniAnalog: React.FC<{ bg?: string; hand?: string }> = ({ bg = '#F8FAFC', hand = '#EF4444' }) => (
  <Svg width={48} height={48} viewBox="0 0 48 48">
    <Circle cx={24} cy={24} r={22} fill={bg} stroke="rgba(255,255,255,0.22)" strokeWidth={1.5} />
    <Line x1={24} y1={24} x2={24} y2={11} stroke={bg === '#F8FAFC' ? '#0F172A' : '#F8FAFC'} strokeWidth={2.4} strokeLinecap="round" />
    <Line x1={24} y1={24} x2={34} y2={20} stroke={bg === '#F8FAFC' ? '#334155' : '#CBD5E1'} strokeWidth={2} strokeLinecap="round" />
    <Line x1={24} y1={24} x2={38} y2={26} stroke={hand} strokeWidth={1.3} strokeLinecap="round" />
    <Circle cx={24} cy={24} r={2} fill={hand} />
  </Svg>
);

const MiniTileArtwork: React.FC<{ category: StandbyCategoryId; subIndex: number }> = ({ category, subIndex }) => {
  // DUO
  if (category === 'duo' && subIndex === 0) {
    return (
      <View style={[m.fill, { backgroundColor: '#07070A', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 10 }]}>
        <View style={{ gap: 3 }}>
          <Text style={{ color: '#D0BCFF', fontSize: 6.5, fontWeight: '800' }}>DEC</Text>
          {[0, 1, 2, 3].map((r) => (
            <View key={r} style={{ flexDirection: 'row', gap: 3 }}>
              {[0, 1, 2, 3, 4, 5].map((c) => (
                <View
                  key={c}
                  style={{
                    width: 4,
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: r === 1 && c === 3 ? '#D0BCFF' : '#4B5563',
                  }}
                />
              ))}
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: '#F6BAC2', fontSize: 24, fontWeight: '900' }}>4:</Text>
          <Text style={{ color: '#D5B8FA', fontSize: 24, fontWeight: '900' }}>2</Text>
          <Text style={{ color: '#FCF28A', fontSize: 24, fontWeight: '900' }}>2</Text>
        </View>
      </View>
    );
  }
  if (category === 'duo' && subIndex === 1) {
    return (
      <View style={[m.fill, { backgroundColor: '#0A0B0F', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 8 }]}>
        <MiniAnalog bg="#F8FAFC" hand="#EF4444" />
        <View style={{ gap: 2.5 }}>
          <Text style={{ color: '#EF4444', fontSize: 6.5, fontWeight: '800' }}>APRIL</Text>
          {[0, 1, 2, 3].map((r) => (
            <View key={r} style={{ flexDirection: 'row', gap: 3 }}>
              {[0, 1, 2, 3, 4, 5].map((c) => (
                <View
                  key={c}
                  style={{
                    width: 4,
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: r === 2 && c === 4 ? '#EF4444' : '#6B7280',
                  }}
                />
              ))}
            </View>
          ))}
        </View>
      </View>
    );
  }
  if (category === 'duo' && subIndex === 2) {
    return (
      <View style={[m.fill, { backgroundColor: '#090D15', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 }]}>
        <Text style={{ color: '#E2E8F0', fontSize: 21, fontWeight: '800' }}>4:22</Text>
        <View style={{ backgroundColor: '#162032', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6, alignItems: 'center' }}>
          <Text style={{ color: '#6DAEF8', fontSize: 13, fontWeight: '800' }}>54°C</Text>
          <Text style={{ color: '#94A3B8', fontSize: 6.5 }}>CPU</Text>
        </View>
      </View>
    );
  }
  if (category === 'duo' && subIndex === 3) {
    return (
      <View style={[m.fill, { backgroundColor: '#120C07', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 }]}>
        <View style={{ gap: 2.5 }}>
          <Text style={{ color: '#FB923C', fontSize: 6.5, fontWeight: '800' }}>ॐ PANCHANG</Text>
          {[0, 1, 2].map((r) => (
            <View key={r} style={{ flexDirection: 'row', gap: 3 }}>
              {[0, 1, 2, 3, 4].map((c) => (
                <View
                  key={c}
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 1.5,
                    backgroundColor: r === 1 && c === 2 ? '#FB923C' : '#3F352C',
                  }}
                />
              ))}
            </View>
          ))}
        </View>
        <View style={{ alignItems: 'center', gap: 3 }}>
          <Text style={{ color: '#FDE68A', fontSize: 17, fontWeight: '800' }}>4:22</Text>
          <Text style={{ color: '#FDBA74', fontSize: 7, fontWeight: '700' }}>☀ 7:05 • ☾ 10:48</Text>
        </View>
      </View>
    );
  }

  // CLOCKS
  if (category === 'clocks' && subIndex === 0) {
    return (
      <View style={[m.fill, { backgroundColor: '#210A15', alignItems: 'center', justifyContent: 'center' }]}>
        <Text
          style={{
            color: '#FFF1F7',
            fontSize: 32,
            fontWeight: '200',
            textShadowColor: '#F48FB1',
            textShadowOffset: { width: 0, height: 0 },
            textShadowRadius: 10,
          }}
        >
          11:14
        </Text>
      </View>
    );
  }
  if (category === 'clocks' && subIndex === 1) {
    return (
      <View style={[m.fill, { backgroundColor: '#9AA869', alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: '#C8EE52', fontSize: 34, fontWeight: '900', letterSpacing: -1 }}>11:14</Text>
      </View>
    );
  }
  if (category === 'clocks' && subIndex === 2) {
    return (
      <View style={[m.fill, { backgroundColor: '#000000', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }]}>
        <View style={m.miniFlip}><Text style={m.miniFlipTxt}>11</Text></View>
        <View style={m.miniFlip}><Text style={m.miniFlipTxt}>14</Text></View>
      </View>
    );
  }
  if (category === 'clocks' && subIndex === 3) {
    return (
      <View style={[m.fill, { backgroundColor: '#06080D', alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: '#E2E8F0', fontSize: 28, fontWeight: '300', letterSpacing: 1 }}>4:26</Text>
      </View>
    );
  }
  if (category === 'clocks' && subIndex === 4) {
    return (
      <View style={[m.fill, { backgroundColor: '#101218', alignItems: 'center', justifyContent: 'center' }]}>
        <MiniAnalog bg="#0F172A" hand="#F87171" />
      </View>
    );
  }
  if (category === 'clocks' && subIndex === 5) {
    return (
      <View style={[m.fill, { backgroundColor: '#130F1E', alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: '#D0BCFF', fontFamily: 'serif', fontSize: 28, fontWeight: '700' }}>12:34</Text>
      </View>
    );
  }

  // PHOTOS
  if (category === 'photos' && subIndex === 0) {
    return (
      <View style={m.fill}>
        <Image source={CURATED_WALLPAPERS[0].source} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.22)' }]} />
        <Text style={{ position: 'absolute', right: 10, bottom: 6, color: '#FFFFFF', fontSize: 18, fontWeight: '800' }}>
          11:15
        </Text>
      </View>
    );
  }
  if (category === 'photos' && subIndex === 1) {
    return (
      <View style={[m.fill, { backgroundColor: '#0E0B10', alignItems: 'center', justifyContent: 'center' }]}>
        <View style={[m.miniPolaroid, { left: 18, transform: [{ rotate: '-9deg' }] }]}>
          <Image source={CURATED_WALLPAPERS[1].source} style={m.miniPolaroidImg} resizeMode="cover" />
        </View>
        <View style={[m.miniPolaroid, { right: 18, transform: [{ rotate: '8deg' }] }]}>
          <Image source={CURATED_WALLPAPERS[2].source} style={m.miniPolaroidImg} resizeMode="cover" />
        </View>
        <View style={[m.miniPolaroid, { zIndex: 3 }]}>
          <Image source={CURATED_WALLPAPERS[4].source} style={m.miniPolaroidImg} resizeMode="cover" />
        </View>
      </View>
    );
  }

  // TOOLS
  if (category === 'tools' && subIndex === 0) {
    return (
      <View style={[m.fill, { backgroundColor: '#0D0E13', padding: 9, justifyContent: 'space-between' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ color: '#E5E7EB', fontSize: 9, fontWeight: '800' }}>Thu 18</Text>
          <View style={{ flex: 1, height: 10, borderRadius: 4, backgroundColor: '#1E212B' }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ color: '#9CA3AF', fontSize: 9, fontWeight: '800' }}>Sat 20</Text>
          <View style={{ flex: 1, height: 18, borderRadius: 5, backgroundColor: '#252936', justifyContent: 'center', paddingHorizontal: 5 }}>
            <Text style={{ color: '#E5E7EB', fontSize: 7, fontWeight: '600' }}>StandBy Schedule</Text>
          </View>
        </View>
      </View>
    );
  }
  if (category === 'tools' && subIndex === 1) {
    return (
      <View style={[m.fill, { backgroundColor: '#111622', flexDirection: 'row' }]}>
        <View style={{ width: '74%', height: '100%', backgroundColor: '#48628D', justifyContent: 'flex-end', padding: 8 }}>
          <Text style={{ color: '#FFFFFF', fontSize: 9, fontWeight: '700' }}>⏸  ✕</Text>
        </View>
        <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'flex-end', padding: 8 }}>
          <Text style={{ color: '#F8FAFC', fontSize: 13, fontWeight: '800' }}>0:01</Text>
        </View>
      </View>
    );
  }
  if (category === 'tools' && subIndex === 2) {
    return (
      <View style={[m.fill, { backgroundColor: '#A9364C', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 }]}>
        <View style={{ width: 42, height: 42, borderRadius: 21, borderWidth: 2.5, borderColor: '#FCE7F3', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '800' }}>02:51</Text>
        </View>
        <View style={{ gap: 4 }}>
          <Text style={{ color: '#FCE7F3', fontSize: 8, fontWeight: '800' }}>LONG BREAK</Text>
          <View style={{ width: 58, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.28)' }} />
        </View>
      </View>
    );
  }
  if (category === 'tools' && subIndex === 3) {
    return (
      <View style={[m.fill, { backgroundColor: '#140F12', alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: '#F8FAFC', fontSize: 17, fontWeight: '800', fontFamily: 'monospace' }}>00:14.84</Text>
        <Text style={{ color: '#FB923C', fontSize: 7, fontWeight: '700', marginTop: 2 }}>LAP 1</Text>
      </View>
    );
  }

  // DASHBOARDS
  if (category === 'dashboards' && subIndex === 0) {
    return (
      <View style={[m.fill, { backgroundColor: '#0E121B', flexDirection: 'row', padding: 8, gap: 6 }]}>
        <View style={{ flex: 1, backgroundColor: '#192234', borderRadius: 10, padding: 6, justifyContent: 'space-between' }}>
          <Text style={{ color: '#E2E8F0', fontSize: 13, fontWeight: '800' }}>14°C</Text>
          <Text style={{ color: '#94A3B8', fontSize: 6.5 }}>Daylight</Text>
        </View>
        <View style={{ flex: 1, justifyContent: 'space-between' }}>
          <View style={m.miniDashPill} />
          <View style={m.miniDashPill} />
          <View style={m.miniDashPill} />
        </View>
      </View>
    );
  }
  if (category === 'dashboards' && subIndex === 1) {
    return (
      <View style={[m.fill, { backgroundColor: '#16080A', padding: 8, justifyContent: 'space-between' }]}>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: '#DC2626', width: '75%' }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: '#EF4444', fontSize: 17, fontWeight: '900', fontFamily: 'monospace' }}>13:49.56</Text>
          <View style={{ width: 28, height: 14, borderRadius: 4, backgroundColor: '#D97706' }} />
        </View>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: '#F59E0B', width: '90%' }} />
      </View>
    );
  }
  if (category === 'dashboards' && subIndex === 2) {
    return (
      <View style={[m.fill, { backgroundColor: '#050507', padding: 12, justifyContent: 'space-between' }]}>
        <Text style={{ color: '#F8FAFC', fontSize: 25, fontWeight: '300' }}>74<Text style={{ fontSize: 12 }}>%</Text></Text>
        <View style={{ height: 3, borderRadius: 2, backgroundColor: '#374151', overflow: 'hidden' }}>
          <View style={{ width: '74%', height: '100%', backgroundColor: '#F8FAFC' }} />
        </View>
      </View>
    );
  }

  // MEDIA PLAYER
  if (category === 'media') {
    return (
      <View style={[m.fill, { backgroundColor: '#1E2530', flexDirection: 'row', alignItems: 'center', padding: 10, gap: 10 }]}>
        <Image source={CURATED_WALLPAPERS[7].source} style={{ width: 52, height: 52, borderRadius: 8 }} resizeMode="cover" />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ height: 7, width: '80%', borderRadius: 3, backgroundColor: '#E2E8F0' }} />
          <View style={{ height: 5, width: '55%', borderRadius: 3, backgroundColor: '#94A3B8' }} />
          <Text style={{ color: '#F8FAFC', fontSize: 11, marginTop: 3 }}>⏮  ⏸  ⏭</Text>
        </View>
      </View>
    );
  }

  // WEATHER
  if (category === 'weather' && subIndex === 0) {
    return (
      <View style={[m.fill, { backgroundColor: '#0E1218', padding: 10, justifyContent: 'space-between' }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: '#94A3B8', fontSize: 9, fontWeight: '700' }}>⛅ Local</Text>
          <Text style={{ color: '#F8FAFC', fontSize: 22, fontWeight: '800' }}>18°</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {['14°', '13°', '12°', '12°'].map((t, i) => (
            <Text key={i} style={{ color: '#7DD3FC', fontSize: 8, fontWeight: '700' }}>{t}</Text>
          ))}
        </View>
      </View>
    );
  }
  if (category === 'weather' && subIndex === 1) {
    return (
      <View style={[m.fill, { backgroundColor: '#484D56', alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: '#E2E8F0', fontSize: 8, fontWeight: '700' }}>⛅ 18°</Text>
        <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '700' }}>11:16</Text>
      </View>
    );
  }
  if (category === 'weather' && subIndex === 2) {
    return (
      <View style={[m.fill, { backgroundColor: '#2E221C', alignItems: 'center', justifyContent: 'center', gap: 4 }]}>
        <Text style={{ color: '#FDBA74', fontSize: 20, fontWeight: '800' }}>17:30</Text>
        <Text style={{ color: '#D6D3D1', fontSize: 8 }}>↑31°  ↓17°  💻54°</Text>
      </View>
    );
  }

  // VIBES
  if (category === 'vibes' && subIndex === 0) {
    return (
      <View style={m.fill}>
        <Image source={CURATED_WALLPAPERS[2].source} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.28)', alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '800' }}>▶</Text>
        </View>
      </View>
    );
  }
  if (category === 'vibes' && subIndex === 1) {
    return (
      <View style={[m.fill, { backgroundColor: '#09090D', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 }]}>
        <Text style={{ color: '#E5E7EB', fontFamily: 'serif', fontSize: 8.5, textAlign: 'center' }}>
          “Quiet clarity outlasts constant hurry.”
        </Text>
      </View>
    );
  }

  // PC DOCK
  if (category === 'pc_dock') {
    return (
      <View style={[m.fill, { backgroundColor: '#0A101D', padding: 9, flexDirection: 'row', gap: 6 }]}>
        <View style={{ flex: 1, backgroundColor: '#162038', borderRadius: 10, padding: 6, justifyContent: 'center' }}>
          <Text style={{ color: '#38BDF8', fontSize: 14, fontWeight: '900' }}>PC</Text>
          <Text style={{ color: '#94A3B8', fontSize: 7 }}>Bento Dock</Text>
        </View>
        <View style={{ flex: 1, justifyContent: 'space-between' }}>
          <View style={m.miniDashPill} />
          <View style={m.miniDashPill} />
        </View>
      </View>
    );
  }

  // WI-FI
  return (
    <View style={[m.fill, { backgroundColor: '#081813', alignItems: 'center', justifyContent: 'center', gap: 4 }]}>
      <Text style={{ color: '#34D399', fontSize: 16, fontWeight: '900' }}>LAN</Text>
      <Text style={{ color: '#A7F3D0', fontSize: 8, fontWeight: '700' }}>Windows • Mac Mini</Text>
    </View>
  );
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
          style={styles.settingsPill}
          onPress={() => {
            HapticService.trigger('tick');
            setSettingsOpen(true);
          }}
        >
          <Text style={styles.settingsPillText}>Settings</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.donePill}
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
                        selected && styles.previewCardSelected,
                      ]}
                      onPress={() => pickTile(tile)}
                      activeOpacity={0.85}
                    >
                      <MiniTileArtwork category={tile.category} subIndex={tile.subIndex} />
                      {tile.badge && (
                        <View style={styles.newBadge}>
                          <Text style={styles.newBadgeText}>{tile.badge}</Text>
                        </View>
                      )}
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

const m = StyleSheet.create({
  fill: {
    width: '100%',
    height: '100%',
  },
  miniFlip: {
    width: 44,
    height: 52,
    borderRadius: 7,
    backgroundColor: '#121417',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniFlipTxt: {
    color: '#00E676',
    fontSize: 28,
    fontWeight: '900',
  },
  miniPolaroid: {
    position: 'absolute',
    width: 60,
    height: 46,
    backgroundColor: '#F3F4F6',
    padding: 3,
    paddingBottom: 7,
    borderRadius: 3,
  },
  miniPolaroidImg: {
    width: '100%',
    height: '100%',
    borderRadius: 1,
  },
  miniDashPill: {
    height: 18,
    borderRadius: 6,
    backgroundColor: '#1E2433',
  },
});

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 40,
    backgroundColor: 'rgba(10, 9, 15, 0.97)',
    paddingTop: 14,
    paddingBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  settingsPill: {
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#363248',
  },
  settingsPillText: {
    color: '#E6E2F0',
    fontSize: 13,
    fontWeight: '600',
  },
  donePill: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#DCC7FF',
  },
  donePillText: {
    color: '#2B1554',
    fontSize: 13,
    fontWeight: '700',
  },
  columnsRow: {
    paddingHorizontal: 20,
    gap: 14,
  },
  column: {
    width: 174,
    gap: 8,
  },
  columnTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  columnStack: {
    gap: 10,
    paddingBottom: 16,
  },
  previewCard: {
    width: 174,
    height: 86,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
    position: 'relative',
  },
  previewCardSelected: {
    borderColor: STANDBY_COLORS.accentLavender,
    borderWidth: 2.5,
  },
  newBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: STANDBY_COLORS.badgeNewBg,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  newBadgeText: {
    color: STANDBY_COLORS.badgeNewText,
    fontSize: 9,
    fontWeight: '900',
  },
});
