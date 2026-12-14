import React from 'react';
import {
  View,
  StyleSheet,
  requireNativeComponent,
  HostComponent,
  ViewProps,
} from 'react-native';

interface NativeDeskPanelProps extends ViewProps {}

const NativeDeskPanelView: HostComponent<NativeDeskPanelProps> =
  requireNativeComponent<NativeDeskPanelProps>('DeskPanelView');

/**
 * Full-screen PhoneBox panel slide. Swipe from the left edge (or press Back) to
 * slide smoothly back to the EMO desk pet.
 */
export const DeskPanelView: React.FC = () => {
  return (
    <View style={styles.container}>
      <NativeDeskPanelView style={styles.webview} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
  },
  webview: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
  },
});
