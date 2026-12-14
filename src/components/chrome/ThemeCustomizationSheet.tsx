import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AUDIO_RADIOS, extractYoutubeId, VIDEO_RADIOS, VibeChannel } from '../../data/curatedMedia';
import { DeskPanelBridge } from '../../services/DeskPanelBridge';
import { HapticService } from '../../services/HapticService';
import { CustomizationTab, useStandbyStore } from '../../state/useStandbyStore';
import { CLOCK_FONTS, FOREGROUND_SWATCHES, STANDBY_COLORS } from '../../theme/standbyTokens';

const SHEET_TABS: Array<{ id: CustomizationTab; label: string }> = [
  { id: 'vibes', label: 'Vibes' },
  { id: 'radios', label: 'My Radios' },
  { id: 'clock', label: 'Clock' },
  { id: 'fonts', label: 'Fonts' },
  { id: 'foreground', label: 'Foreground' },
  { id: 'options', label: 'Options' },
];

export const ThemeCustomizationSheet: React.FC = () => {
  const activeTab = useStandbyStore((s) => s.customizationSheetTab);
  const openCustomizationSheet = useStandbyStore((s) => s.openCustomizationSheet);

  const activeVibe = useStandbyStore((s) => s.activeVibe);
  const customRadios = useStandbyStore((s) => s.customRadios);
  const clockFontId = useStandbyStore((s) => s.clockFontId);
  const foregroundHex = useStandbyStore((s) => s.foregroundHex);
  const hour12 = useStandbyStore((s) => s.hour12);
  const showSeconds = useStandbyStore((s) => s.showSeconds);

  const setActiveVibe = useStandbyStore((s) => s.setActiveVibe);
  const addCustomRadio = useStandbyStore((s) => s.addCustomRadio);
  const setClockFontId = useStandbyStore((s) => s.setClockFontId);
  const setForegroundHex = useStandbyStore((s) => s.setForegroundHex);
  const setHour12 = useStandbyStore((s) => s.setHour12);
  const setShowSeconds = useStandbyStore((s) => s.setShowSeconds);
  const setActiveCategory = useStandbyStore((s) => s.setActiveCategory);

  const [ytInput, setYtInput] = useState('');
  const [ytTitle, setYtTitle] = useState('');
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [sheetMsg, setSheetMsg] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(true);

  if (!activeTab) return null;

  const isCompact = activeTab === 'foreground' && !expanded;

  const pickVibe = (v: VibeChannel) => {
    HapticService.trigger('tick');
    setActiveVibe(v);
    setActiveCategory('vibes');
  };

  const handleAddYoutube = () => {
    const id = extractYoutubeId(ytInput);
    if (!id) {
      setSheetMsg('Enter a valid YouTube URL or 11-character video ID.');
      return;
    }
    const item: VibeChannel = {
      id: `custom-yt-${id}`,
      title: ytTitle.trim() || 'Custom YouTube Stream',
      subtitle: 'My Radio Stream',
      kind: 'youtube',
      videoId: id,
      thumbColor: '#2A233A',
    };
    addCustomRadio(item);
    setActiveCategory('vibes');
    setYtInput('');
    setYtTitle('');
    setSheetMsg('Added and playing in Relax & Inspire!');
  };

  const handleDownloadWallpaper = async () => {
    if (!photoUrlInput.trim()) return;
    setSheetMsg('Downloading wallpaper...');
    try {
      await DeskPanelBridge.getInstance().downloadWallpaper(photoUrlInput.trim(), 'StandBy');
      setPhotoUrlInput('');
      setSheetMsg('Saved to Photo Slides!');
    } catch (err: any) {
      setSheetMsg(err?.message || 'Could not download image URL.');
    }
  };

  return (
    <View style={[styles.container, isCompact ? styles.containerCompact : null]}>
      {/* Top Bar matching Images 08 / 09 / 10 */}
      <View style={styles.tabRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScroll}>
          {SHEET_TABS.map((tab) => {
            const on = tab.id === activeTab;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tabPill, on && styles.tabPillActive]}
                onPress={() => {
                  HapticService.trigger('tick');
                  openCustomizationSheet(tab.id);
                }}
              >
                <Text style={[styles.tabText, on && styles.tabTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.windowActions}>
          <TouchableOpacity style={styles.winBtn} onPress={() => setExpanded((e) => !e)}>
            <Text style={styles.winBtnText}>{expanded ? '↙' : '↗'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.winBtn} onPress={() => openCustomizationSheet(null)}>
            <Text style={styles.winBtnText}>✕</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        {activeTab === 'vibes' && (
          <View style={styles.sectionStack}>
            <Text style={styles.groupHeading}>Video radios (YouTube Fullscreen)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRow}>
              {VIDEO_RADIOS.map((v) => {
                const selected = v.id === activeVibe.id;
                return (
                  <TouchableOpacity
                    key={v.id}
                    style={[
                      styles.mediaCard,
                      { backgroundColor: v.thumbColor },
                      selected && styles.cardSelected,
                    ]}
                    onPress={() => pickVibe(v)}
                  >
                    {v.thumbSource && (
                      <Image
                        source={v.thumbSource}
                        style={[StyleSheet.absoluteFill, { borderRadius: 12, opacity: 0.48 }]}
                        resizeMode="cover"
                      />
                    )}
                    <Text style={styles.mediaPlayTag}>▶</Text>
                    <Text style={styles.mediaTitle} numberOfLines={2}>
                      {v.title}
                    </Text>
                    <Text style={styles.mediaSub} numberOfLines={1}>
                      {v.subtitle}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.groupHeading}>Audio radios (Offline Soundscapes)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRow}>
              {AUDIO_RADIOS.map((a) => {
                const selected = a.id === activeVibe.id;
                return (
                  <TouchableOpacity
                    key={a.id}
                    style={[
                      styles.mediaCard,
                      { backgroundColor: a.thumbColor },
                      selected && styles.cardSelected,
                    ]}
                    onPress={() => pickVibe(a)}
                  >
                    <Text style={styles.mediaPlayTag}>∿</Text>
                    <Text style={styles.mediaTitle} numberOfLines={1}>
                      {a.title}
                    </Text>
                    <Text style={styles.mediaSub} numberOfLines={1}>
                      {a.subtitle}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {activeTab === 'radios' && (
          <View style={styles.sectionStack}>
            <Text style={styles.groupHeading}>Add Custom YouTube Ambient Stream</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={[styles.input, { flex: 1.5 }]}
                placeholder="YouTube URL or Video ID (e.g. jfKfPfyJRdk)"
                placeholderTextColor="#6B7280"
                value={ytInput}
                onChangeText={setYtInput}
                autoCapitalize="none"
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Label (optional)"
                placeholderTextColor="#6B7280"
                value={ytTitle}
                onChangeText={setYtTitle}
              />
              <TouchableOpacity style={styles.actionBtn} onPress={handleAddYoutube}>
                <Text style={styles.actionBtnText}>Play</Text>
              </TouchableOpacity>
            </View>
            {sheetMsg && <Text style={styles.msgText}>{sheetMsg}</Text>}
            {customRadios.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRow}>
                {customRadios.map((r) => (
                  <TouchableOpacity
                    key={r.id}
                    style={[styles.mediaCard, { backgroundColor: r.thumbColor }, r.id === activeVibe.id && styles.cardSelected]}
                    onPress={() => pickVibe(r)}
                  >
                    <Text style={styles.mediaTitle} numberOfLines={2}>{r.title}</Text>
                    <Text style={styles.mediaSub}>{r.videoId}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        )}

        {activeTab === 'foreground' && (
          <View style={styles.sectionStack}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.swatchRow}>
              {FOREGROUND_SWATCHES.map((sw) => {
                const selected = sw.hex.toLowerCase() === foregroundHex.toLowerCase();
                return (
                  <TouchableOpacity
                    key={sw.id}
                    style={[
                      styles.swatchDot,
                      { backgroundColor: sw.hex },
                      selected && styles.swatchSelected,
                    ]}
                    onPress={() => {
                      HapticService.trigger('tick');
                      setForegroundHex(sw.hex);
                    }}
                  />
                );
              })}
            </ScrollView>
          </View>
        )}

        {activeTab === 'fonts' && (
          <View style={styles.sectionStack}>
            {(['sans', 'serif', 'display'] as const).map((group) => {
              const list = CLOCK_FONTS.filter((f) => f.category === group);
              const heading =
                group === 'sans'
                  ? `Sans-serif • ${list.length} fonts`
                  : group === 'serif'
                  ? `Serif • ${list.length} fonts`
                  : `Display • ${list.length} fonts`;
              return (
                <View key={group} style={{ gap: 8 }}>
                  <Text style={styles.groupHeading}>{heading}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRow}>
                    {list.map((f) => {
                      const selected = f.id === clockFontId;
                      return (
                        <TouchableOpacity
                          key={f.id}
                          style={[styles.fontCard, selected && styles.cardSelected]}
                          onPress={() => {
                            HapticService.trigger('tick');
                            setClockFontId(f.id);
                          }}
                        >
                          <Text
                            style={[
                              styles.fontSample,
                              {
                                fontFamily: f.fontFamily,
                                fontWeight: f.fontWeight,
                                letterSpacing: f.letterSpacing ?? 0,
                              },
                            ]}
                          >
                            12:34
                          </Text>
                          <View style={styles.fontLabelRow}>
                            <Text style={styles.fontLabel} numberOfLines={1}>{f.label}</Text>
                            {f.isNew && (
                              <View style={styles.newPill}>
                                <Text style={styles.newPillText}>NEW</Text>
                              </View>
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              );
            })}
          </View>
        )}

        {activeTab === 'clock' && (
          <View style={styles.sectionStack}>
            <Text style={styles.groupHeading}>Clock Format & Seconds</Text>
            <View style={styles.optionRow}>
              <TouchableOpacity
                style={[styles.toggleBtn, hour12 && styles.toggleBtnActive]}
                onPress={() => setHour12(true)}
              >
                <Text style={[styles.toggleText, hour12 && styles.toggleTextActive]}>12-Hour (AM/PM)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, !hour12 && styles.toggleBtnActive]}
                onPress={() => setHour12(false)}
              >
                <Text style={[styles.toggleText, !hour12 && styles.toggleTextActive]}>24-Hour</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, showSeconds && styles.toggleBtnActive]}
                onPress={() => setShowSeconds(!showSeconds)}
              >
                <Text style={[styles.toggleText, showSeconds && styles.toggleTextActive]}>
                  {showSeconds ? 'Seconds: ON' : 'Seconds: OFF'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {activeTab === 'options' && (
          <View style={styles.sectionStack}>
            <Text style={styles.groupHeading}>Photo Slides (Gallery / Pinterest Direct Image URL)</Text>
            <View style={styles.inputRow}>
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => DeskPanelBridge.getInstance().pickLocalPhotos()}
              >
                <Text style={styles.actionBtnText}>Pick Gallery Photos</Text>
              </TouchableOpacity>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Direct image URL (.jpg / .png / pinimg)"
                placeholderTextColor="#6B7280"
                value={photoUrlInput}
                onChangeText={setPhotoUrlInput}
                autoCapitalize="none"
              />
              <TouchableOpacity style={styles.actionBtn} onPress={handleDownloadWallpaper}>
                <Text style={styles.actionBtnText}>Save Slide</Text>
              </TouchableOpacity>
            </View>
            {sheetMsg && <Text style={styles.msgText}>{sheetMsg}</Text>}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
    maxHeight: '62%',
    zIndex: 45,
    backgroundColor: 'rgba(20, 19, 27, 0.96)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    padding: 14,
  },
  containerCompact: {
    maxHeight: 132,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  tabScroll: {
    flexDirection: 'row',
    gap: 6,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
  },
  tabPillActive: {
    backgroundColor: STANDBY_COLORS.pillActive,
  },
  tabText: {
    color: STANDBY_COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#F4F4F9',
    fontWeight: '700',
  },
  windowActions: {
    flexDirection: 'row',
    gap: 8,
    marginLeft: 8,
  },
  winBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  winBtnText: {
    color: '#E5E7EB',
    fontSize: 15,
    fontWeight: '700',
  },
  body: {
    flexGrow: 0,
  },
  sectionStack: {
    gap: 12,
    paddingBottom: 6,
  },
  groupHeading: {
    color: '#E5E7EB',
    fontSize: 13,
    fontWeight: '700',
  },
  cardRow: {
    flexDirection: 'row',
    gap: 10,
  },
  mediaCard: {
    width: 150,
    height: 90,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 10,
    justifyContent: 'flex-end',
    position: 'relative',
  },
  cardSelected: {
    borderColor: STANDBY_COLORS.accentLavender,
    borderWidth: 2,
  },
  mediaPlayTag: {
    position: 'absolute',
    top: 8,
    left: 10,
    color: 'rgba(255,255,255,0.72)',
    fontSize: 13,
    fontWeight: '700',
  },
  mediaTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  mediaSub: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 11,
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  swatchDot: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchSelected: {
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.08 }],
  },
  fontCard: {
    width: 140,
    height: 74,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  fontSample: {
    color: '#F3F4F6',
    fontSize: 22,
  },
  fontLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  fontLabel: {
    color: '#9CA3AF',
    fontSize: 11,
  },
  newPill: {
    backgroundColor: '#E11D74',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  newPillText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  toggleBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#222430',
  },
  toggleBtnActive: {
    backgroundColor: STANDBY_COLORS.accentLavender,
  },
  toggleText: {
    color: '#E5E7EB',
    fontSize: 13,
    fontWeight: '600',
  },
  toggleTextActive: {
    color: STANDBY_COLORS.onAccent,
    fontWeight: '700',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: '#0A0B0F',
    color: '#F9FAFB',
    paddingHorizontal: 10,
    fontSize: 12,
  },
  actionBtn: {
    backgroundColor: STANDBY_COLORS.accentLavender,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  actionBtnText: {
    color: STANDBY_COLORS.onAccent,
    fontSize: 12,
    fontWeight: '700',
  },
  msgText: {
    color: STANDBY_COLORS.accentLavender,
    fontSize: 12,
  },
});
