import React, { useEffect } from 'react';
import {
  SafeAreaView,
  View,
  StyleSheet,
  StatusBar,
  BackHandler,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { EyeDisplay } from './components/EyeDisplay';
import { DeskPanelView } from './components/DeskPanelView';
import { WifiComputersView } from './components/WifiComputersView';
import { AgentSocketServer } from './services/AgentSocketServer';
import { DeskPanelBridge } from './services/DeskPanelBridge';
import { LocalLLMService } from './services/LocalLLMService';
import { WhisperService } from './services/WhisperService';
import { useEmoStore } from './state/useEmoStore';

export const App: React.FC = () => {
  const surfaceView = useEmoStore((s) => s.surfaceView);
  const setSurfaceView = useEmoStore((s) => s.setSurfaceView);
  const { width, height } = useWindowDimensions();

  const slideX = useSharedValue(0);

  useEffect(() => {
    const server = AgentSocketServer.getInstance();
    server.startListener(8080);

    const bridge = DeskPanelBridge.getInstance();
    bridge.start();

    // Warm up on-device Whisper STT + GGUF tiny LLM in background
    LocalLLMService.getInstance().ensureModelReady(true);
    WhisperService.getInstance().ensureModelReady(true);

    return () => {
      server.stopListener();
      bridge.stop();
    };
  }, []);

  useEffect(() => {
    DeskPanelBridge.getInstance().setPanelVisible(surfaceView === 'panel');
    const targetX = surfaceView === 'wifi' ? -width * 2 : surfaceView === 'panel' ? -width : 0;
    slideX.value = withSpring(targetX, {
      damping: 20,
      stiffness: 180,
      mass: 0.85,
    });
  }, [surfaceView, width, slideX]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (surfaceView === 'wifi') {
        setSurfaceView('panel');
        return true;
      }
      if (surfaceView === 'panel') {
        setSurfaceView('eyes');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [surfaceView, setSurfaceView]);

  const sliderStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slideX.value }],
  }));

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar hidden barStyle="light-content" backgroundColor="#000000" />
      <View style={styles.viewport}>
        <Animated.View style={[styles.sliderTrack, { width: width * 3, height }, sliderStyle]}>
          {/* Slide 0: Clean Cute EMO Desk Pet */}
          <View style={[styles.slidePage, { width, height }]}>
            <EyeDisplay />
          </View>

          {/* Slide 1: Full PhoneBox Desk Panel (163 widgets, 33 templates) */}
          <View style={[styles.slidePage, { width, height }]}>
            <DeskPanelView />
          </View>

          {/* Slide 2 (Last Tab): Wi-Fi Computers Scanner & Switcher */}
          <View style={[styles.slidePage, { width, height }]}>
            <WifiComputersView />
          </View>
        </Animated.View>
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
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  sliderTrack: {
    flexDirection: 'row',
    backgroundColor: '#000000',
  },
  slidePage: {
    backgroundColor: '#000000',
  },
});

export default App;
