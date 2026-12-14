import { Vibration, Platform } from 'react-native';

export type HapticKind = 'tick' | 'alert' | 'success';

/**
 * HapticService: Subtle tactile vibration feedback for StandBy mode switches and timer alerts.
 */
export class HapticService {
  private static instance: HapticService;

  public static getInstance(): HapticService {
    if (!HapticService.instance) {
      HapticService.instance = new HapticService();
    }
    return HapticService.instance;
  }

  public static trigger(kind: HapticKind = 'tick'): void {
    HapticService.getInstance().play(kind);
  }

  public play(kind: HapticKind = 'tick'): void {
    if (Platform.OS === 'web') return;
    try {
      if (kind === 'alert') {
        Vibration.vibrate([0, 90, 60, 90]);
      } else if (kind === 'success') {
        Vibration.vibrate([0, 40, 40, 60]);
      } else {
        Vibration.vibrate(14);
      }
    } catch {
      // Ignore if device denies vibration
    }
  }
}
