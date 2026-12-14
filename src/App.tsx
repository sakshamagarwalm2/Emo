import React, { useEffect, useRef } from 'react';
import {
  BackHandler,
  PanResponder,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import KeepAwake from 'react-native-keep-awake';
import { AgentSocketServer } from './services/AgentSocketServer';
import { DeskPanelBridge } from './services/DeskPanelBridge';
import { TopCategoryCapsule } from './components/chrome/TopCategoryCapsule';
import { VerticalDotRail } from './components/chrome/VerticalDotRail';
import { OverviewGridDrawer } from './components/chrome/OverviewGridDrawer';
import { ThemeCustomizationSheet } from './components/chrome/ThemeCustomizationSheet';
import { SettingsView } from './components/SettingsView';
import { DuoModeView } from './components/modes/DuoModeView';
import { ClocksModeView } from './components/modes/ClocksModeView';
import { PhotoSlidesView } from './components/modes/PhotoSlidesView';
import { ToolsModeView } from './components/modes/ToolsModeView';
import { DashboardsView } from './components/modes/DashboardsView';
import { MediaPlayerModeView, WeatherModeView } from './components/modes/MediaWeatherView';
import { VibesYoutubeView } from './components/modes/VibesYoutubeView';
import { DeskPanelView } from './components/DeskPanelView';
import { WifiComputersView } from './components/WifiComputersView';
import { useStandbyStore } from './state/useStandbyStore';
import { STANDBY_COLORS } from './theme/standbyTokens';

export const App: React.FC = () => {
  const activeCategory = useStandbyStore((s) => s.activeCategory);
  const chromeVisible = useStandbyStore((s) => s.chromeVisible);
  const overviewOpen = useStandbyStore((s) => s.overviewOpen);
  const settingsOpen = useStandbyStore((s) => s.settingsOpen);
  const customizationSheetTab = useStandbyStore((s) => s.customizationSheetTab);
  const nightModeEnabled = useStandbyStore((s) => s.nightModeEnabled);
  const keepScreenAwake = useStandbyStore((s) => s.keepScreenAwake);

  const setChromeVisible = useStandbyStore((s) => s.setChromeVisible);
  const setOverviewOpen = useStandbyStore((s) => s.setOverviewOpen);
  const setSettingsOpen = useStandbyStore((s) => s.setSettingsOpen);
  const openCustomizationSheet = useStandbyStore((s) => s.openCustomizationSheet);
  const setActiveCategory = useStandbyStore((s) => s.setActiveCategory);

  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const wakeChrome = () => {
    setChromeVisible(true);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      const s = useStandbyStore.getState();
      if (!s.overviewOpen && !s.settingsOpen && !s.customizationSheetTab) {
        s.setChromeVisible(false);
      }
    }, 5500);
  };

  useEffect(() => {
    const server = AgentSocketServer.getInstance();
    server.startListener(8080);

    const bridge = DeskPanelBridge.getInstance();
    bridge.start();
    wakeChrome();

    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      server.stopListener();
      bridge.stop();
    };
  }, []);

  useEffect(() => {
    DeskPanelBridge.getInstance().setPanelVisible(activeCategory === 'pc_dock');
  }, [activeCategory]);

  useEffect(() => {
    if (keepScreenAwake) KeepAwake.activate();
    else KeepAwake.deactivate();
  }, [keepScreenAwake]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (settingsOpen) {
        setSettingsOpen(false);
        return true;
      }
      if (customizationSheetTab) {
        openCustomizationSheet(null);
        return true;
      }
      if (overviewOpen) {
        setOverviewOpen(false);
        return true;
      }
      if (activeCategory === 'wifi') {
        setActiveCategory('pc_dock');
        return true;
      }
      if (activeCategory !== 'duo') {
        setActiveCategory('duo');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [
    activeCategory,
    overviewOpen,
    settingsOpen,
    customizationSheetTab,
    setSettingsOpen,
    setOverviewOpen,
    openCustomizationSheet,
    setActiveCategory,
  ]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => {
        wakeChrome();
        return false;
      },
      onMoveShouldSetPanResponder: (_evt, g) => {
        const s = useStandbyStore.getState();
        if (s.overviewOpen || s.settingsOpen || s.customizationSheetTab) return false;
        // Let PhoneBox WebView & Wi-Fi tab handle their own horizontal swipes
        if (s.activeCategory === 'pc_dock' || s.activeCategory === 'wifi') return false;
        if (s.activeCategory === 'vibes' && s.vibesInteractions) return false;
        return Math.abs(g.dx) > 36 || Math.abs(g.dy) > 36;
      },
      onPanResponderRelease: (_evt, g) => {
        const s = useStandbyStore.getState();
        const absX = Math.abs(g.dx);
        const absY = Math.abs(g.dy);
        if (absX > absY && absX > 55) {
          s.stepCategory(g.dx < 0 ? 1 : -1);
        } else if (absY > absX && absY > 55) {
          s.stepSubIndex(g.dy < 0 ? 1 : -1);
        }
        wakeChrome();
      },
    })
  ).current;

  const renderActiveMode = () => {
    switch (activeCategory) {
      case 'duo':
        return <DuoModeView />;
      case 'clocks':
        return <ClocksModeView />;
      case 'photos':
        return <PhotoSlidesView />;
      case 'tools':
        return <ToolsModeView />;
      case 'dashboards':
        return <DashboardsView />;
      case 'media':
        return <MediaPlayerModeView />;
      case 'weather':
        return <WeatherModeView />;
      case 'vibes':
        return <VibesYoutubeView />;
      case 'pc_dock':
        return <DeskPanelView />;
      case 'wifi':
        return <WifiComputersView />;
      default:
        return <DuoModeView />;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar hidden barStyle="light-content" backgroundColor="#000000" />
      <View style={styles.viewport} {...panResponder.panHandlers}>
        {renderActiveMode()}

        <TopCategoryCapsule />
        <VerticalDotRail />

        {/* Bottom-right floating Settings gear FAB matching Screenshot 02 */}
        {chromeVisible && !overviewOpen && !settingsOpen && !customizationSheetTab && activeCategory !== 'pc_dock' && (
          <TouchableOpacity
            style={styles.fabSettings}
            onPress={() => setSettingsOpen(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.fabGlyph}>⚙</Text>
          </TouchableOpacity>
        )}

        <ThemeCustomizationSheet />
        <OverviewGridDrawer />
        <SettingsView />

        {nightModeEnabled && <View pointerEvents="none" style={styles.nightTintOverlay} />}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000000',
  },
  viewport: {
    flex: 1,
    backgroundColor: '#000000',
    position: 'relative',
  },
  fabSettings: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    zIndex: 28,
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: 'rgba(28, 30, 38, 0.88)',
    borderWidth: 1,
    borderColor: STANDBY_COLORS.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabGlyph: {
    color: '#F3F4F6',
    fontSize: 20,
  },
  nightTintOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 90,
    backgroundColor: 'rgba(180, 20, 10, 0.24)',
  },
});

export default App;
