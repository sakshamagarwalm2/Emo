import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, PanResponder } from 'react-native';
import Svg, { Ellipse, Path, Defs, RadialGradient, Stop } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withRepeat,
  Easing,
} from 'react-native-reanimated';
import { useEmoStore } from '../state/useEmoStore';
import { StandbyClock } from './StandbyClock';
import { VoiceService } from '../services/VoiceService';

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

const SPRING_CONFIG = {
  damping: 15,
  stiffness: 115,
  mass: 0.85,
};

/**
 * Cute, calm AMOLED desk pet face (inspired by open-source desk pets like Dasai Mochi / EMO):
 * - No corner logos, no text/reply clutter, no random vibrations or mood swings
 * - Passive "Hello Emo" / "OK Emo" wake-word standby; shows a blinking green dot in the
 *   corner ONLY while actively listening after wake-word activation
 * - Swipe left anywhere to slide smoothly into the PhoneBox panel; double-tap to toggle clock
 */
export const EyeDisplay: React.FC = () => {
  const emotion = useEmoStore((state) => state.emotion);
  const setEmotion = useEmoStore((state) => state.setEmotion);
  const setSurfaceView = useEmoStore((state) => state.setSurfaceView);
  const isActiveListening = useEmoStore((state) => state.isActiveListening);
  const [showStandbyClock, setShowStandbyClock] = useState<boolean>(false);
  const lastTapRef = useRef<number>(0);

  // Start "Hello Emo" / "OK Emo" wake-word standby automatically
  useEffect(() => {
    const voice = VoiceService.getInstance();
    let cleanup: (() => void) | undefined;
    let cancelled = false;

    voice.requestMobilePermissions().then((granted) => {
      if (granted && !cancelled) {
        cleanup = voice.startWakeWordStandby(() => {});
      }
    });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  // Eye shared animation values
  const eyeRy = useSharedValue(86);
  const eyeRx = useSharedValue(136);
  const eyeTranslateX = useSharedValue(0);
  const eyeTranslateY = useSharedValue(0);
  const leftAngle = useSharedValue(10);
  const rightAngle = useSharedValue(-10);

  // Blinking green listening indicator dot animation
  const greenDotOpacity = useSharedValue(0);

  useEffect(() => {
    if (isActiveListening) {
      greenDotOpacity.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 420, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.22, { duration: 420, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    } else {
      greenDotOpacity.value = withTiming(0, { duration: 200 });
    }
  }, [isActiveListening, greenDotOpacity]);

  const greenDotStyle = useAnimatedStyle(() => ({
    opacity: greenDotOpacity.value,
  }));

  useEffect(() => {
    if (isActiveListening) {
      // Attentive wide-eyed cute listening expression
      eyeRy.value = withSpring(98, SPRING_CONFIG);
      eyeRx.value = withSpring(144, SPRING_CONFIG);
      eyeTranslateX.value = withSpring(0, SPRING_CONFIG);
      eyeTranslateY.value = withSpring(-6, SPRING_CONFIG);
      leftAngle.value = withSpring(4, SPRING_CONFIG);
      rightAngle.value = withSpring(-4, SPRING_CONFIG);
      return;
    }

    switch (emotion) {
      case 'happy':
        eyeRy.value = withSpring(74, SPRING_CONFIG);
        eyeRx.value = withSpring(144, SPRING_CONFIG);
        eyeTranslateX.value = withSpring(0, SPRING_CONFIG);
        eyeTranslateY.value = withSpring(-8, SPRING_CONFIG);
        leftAngle.value = withSpring(6, SPRING_CONFIG);
        rightAngle.value = withSpring(-6, SPRING_CONFIG);
        break;

      case 'thinking':
        eyeRy.value = withSpring(52, SPRING_CONFIG);
        eyeRx.value = withSpring(126, SPRING_CONFIG);
        eyeTranslateX.value = withSpring(18, SPRING_CONFIG);
        eyeTranslateY.value = withSpring(-12, SPRING_CONFIG);
        leftAngle.value = withSpring(10, SPRING_CONFIG);
        rightAngle.value = withSpring(-10, SPRING_CONFIG);
        break;

      case 'concerned':
        eyeRy.value = withSpring(68, SPRING_CONFIG);
        eyeRx.value = withSpring(128, SPRING_CONFIG);
        eyeTranslateX.value = withSpring(0, SPRING_CONFIG);
        eyeTranslateY.value = withSpring(10, SPRING_CONFIG);
        leftAngle.value = withSpring(-16, SPRING_CONFIG);
        rightAngle.value = withSpring(16, SPRING_CONFIG);
        break;

      case 'alert':
        eyeRy.value = withSpring(104, SPRING_CONFIG);
        eyeRx.value = withSpring(148, SPRING_CONFIG);
        eyeTranslateX.value = withSpring(0, SPRING_CONFIG);
        eyeTranslateY.value = withSpring(-10, SPRING_CONFIG);
        leftAngle.value = withSpring(2, SPRING_CONFIG);
        rightAngle.value = withSpring(-2, SPRING_CONFIG);
        break;

      case 'idle':
      default: {
        eyeRy.value = withSpring(86, SPRING_CONFIG);
        eyeRx.value = withSpring(136, SPRING_CONFIG);
        eyeTranslateX.value = withSpring(0, SPRING_CONFIG);
        eyeTranslateY.value = withSpring(0, SPRING_CONFIG);
        leftAngle.value = withSpring(10, SPRING_CONFIG);
        rightAngle.value = withSpring(-10, SPRING_CONFIG);

        const blinkInterval = setInterval(() => {
          const isDoubleBlink = Math.random() > 0.78;
          if (isDoubleBlink) {
            eyeRy.value = withSequence(
              withTiming(5, { duration: 75, easing: Easing.quad }),
              withSpring(86, SPRING_CONFIG),
              withTiming(5, { duration: 65, easing: Easing.quad }),
              withSpring(86, SPRING_CONFIG)
            );
          } else {
            eyeRy.value = withSequence(
              withTiming(5, { duration: 85, easing: Easing.quad }),
              withSpring(86, SPRING_CONFIG)
            );
          }

          if (Math.random() > 0.55) {
            eyeTranslateX.value = withTiming((Math.random() - 0.5) * 44, {
              duration: 500,
              easing: Easing.inOut(Easing.ease),
            });
            eyeTranslateY.value = withTiming((Math.random() - 0.5) * 20, {
              duration: 500,
              easing: Easing.inOut(Easing.ease),
            });
          } else {
            eyeTranslateX.value = withSpring(0, SPRING_CONFIG);
            eyeTranslateY.value = withSpring(0, SPRING_CONFIG);
          }
        }, 4200);

        return () => clearInterval(blinkInterval);
      }
    }
  }, [emotion, isActiveListening, eyeRy, eyeRx, eyeTranslateX, eyeTranslateY, leftAngle, rightAngle]);

  const leftEyeProps = useAnimatedProps(() => ({
    ry: eyeRy.value,
    rx: eyeRx.value,
  }));

  const rightEyeProps = useAnimatedProps(() => ({
    ry: eyeRy.value,
    rx: eyeRx.value,
  }));

  const leftEyeAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: eyeTranslateX.value },
      { translateY: eyeTranslateY.value },
      { rotate: `${leftAngle.value}deg` },
    ],
  }));

  const rightEyeAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: eyeTranslateX.value },
      { translateY: eyeTranslateY.value },
      { rotate: `${rightAngle.value}deg` },
    ],
  }));

  const handlePetTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 320) {
      lastTapRef.current = 0;
      setShowStandbyClock((prev) => !prev);
      return;
    }
    lastTapRef.current = now;
    if (!showStandbyClock) {
      setEmotion('happy', true);
    }
  };

  // Horizontal swipe-left slides directly into the PhoneBox panel; tap pets EMO
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderRelease: (_, g) => {
        if (g.dx < -55 || g.vx < -0.5) {
          setSurfaceView('panel');
        } else if (Math.abs(g.dx) < 12 && Math.abs(g.dy) < 12) {
          handlePetTap();
        }
      },
    })
  ).current;

  const coreColor = isActiveListening ? '#39FF9C' : '#38E8FF';
  const auraColor = isActiveListening ? '#009E55' : '#0088B8';
  const stopColor = isActiveListening ? '#B9FFE0' : '#A6F6FF';

  return (
    <View style={styles.fullScreenContainer} {...panResponder.panHandlers}>
      {/* Blinking green corner LED dot: visible ONLY when "Hello Emo" / "OK Emo" activates listening */}
      <Animated.View style={[styles.listeningDotWrap, greenDotStyle]} pointerEvents="none">
        <View style={styles.listeningDotGlow} />
        <View style={styles.listeningDotCore} />
      </Animated.View>

      {showStandbyClock ? (
        <StandbyClock />
      ) : (
        <View style={styles.eyesStage}>
          {/* Left Cute Pet Eye */}
          <Animated.View style={[styles.singleEyeBox, leftEyeAnimStyle]}>
            <Svg height="260" width="330" viewBox="-165 -130 330 260">
              <Defs>
                <RadialGradient id="petGlowLeft" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%" stopColor={stopColor} stopOpacity="1" />
                  <Stop offset="50%" stopColor={coreColor} stopOpacity="0.96" />
                  <Stop offset="88%" stopColor={auraColor} stopOpacity="0.5" />
                  <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Ellipse cx="0" cy="0" rx="158" ry="108" fill="url(#petGlowLeft)" opacity={0.28} />
              {emotion === 'happy' && !isActiveListening ? (
                <Path d="M -88,24 Q 0,-74 88,24 Q 0,-26 -88,24 Z" fill="url(#petGlowLeft)" />
              ) : (
                <AnimatedEllipse cx="0" cy="0" animatedProps={leftEyeProps} fill="url(#petGlowLeft)" />
              )}
            </Svg>
          </Animated.View>

          {/* Right Cute Pet Eye */}
          <Animated.View style={[styles.singleEyeBox, rightEyeAnimStyle]}>
            <Svg height="260" width="330" viewBox="-165 -130 330 260">
              <Defs>
                <RadialGradient id="petGlowRight" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%" stopColor={stopColor} stopOpacity="1" />
                  <Stop offset="50%" stopColor={coreColor} stopOpacity="0.96" />
                  <Stop offset="88%" stopColor={auraColor} stopOpacity="0.5" />
                  <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Ellipse cx="0" cy="0" rx="158" ry="108" fill="url(#petGlowRight)" opacity={0.28} />
              {emotion === 'happy' && !isActiveListening ? (
                <Path d="M -88,24 Q 0,-74 88,24 Q 0,-26 -88,24 Z" fill="url(#petGlowRight)" />
              ) : (
                <AnimatedEllipse cx="0" cy="0" animatedProps={rightEyeProps} fill="url(#petGlowRight)" />
              )}
            </Svg>
          </Animated.View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  fullScreenContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  eyesStage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 36,
    width: 720,
    height: 280,
  },
  singleEyeBox: {
    width: 330,
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listeningDotWrap: {
    position: 'absolute',
    top: 22,
    right: 26,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 120,
  },
  listeningDotGlow: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0, 230, 118, 0.32)',
  },
  listeningDotCore: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#00E676',
  },
});
