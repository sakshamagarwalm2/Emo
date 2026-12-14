import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  DeskPanelBridge,
  WifiComputerEntry,
  WifiStateSnapshot,
} from '../services/DeskPanelBridge';
import { useStandbyStore } from '../state/useStandbyStore';
import { STANDBY_COLORS } from '../theme/standbyTokens';

/**
 * Last StandBy tab: lists paired PCs/Macs and live agents discovered on the phone's
 * Wi-Fi network so the user can scan, pair, and switch hosts seamlessly.
 */
export const WifiComputersView: React.FC = () => {
  const activeCategory = useStandbyStore((s) => s.activeCategory);
  const setActiveCategory = useStandbyStore((s) => s.setActiveCategory);
  const deskRoute = useStandbyStore((s) => s.deskRoute);

  const [state, setState] = useState<WifiStateSnapshot>({
    route: 'none',
    usbConnected: false,
    pcs: [],
  });
  const [scanned, setScanned] = useState<WifiComputerEntry[]>([]);
  const [scanning, setScanning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pairInput, setPairInput] = useState('');
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairTargetName, setPairTargetName] = useState<string | null>(null);
  const pairFieldRef = useRef<TextInput | null>(null);

  const loadSnapshot = useCallback(async () => {
    try {
      const snap = await DeskPanelBridge.getInstance().getWifiState();
      setState(snap);
    } catch {
      // Ignore transient bridge errors
    }
  }, []);

  const handleScanWifi = useCallback(async () => {
    if (scanning) return;
    setScanning(true);
    setStatusMsg('Scanning Wi-Fi subnet for Windows & Mac agents...');
    try {
      const [found] = await Promise.all([
        DeskPanelBridge.getInstance().scanWifiComputers(),
        loadSnapshot(),
      ]);
      await loadSnapshot();
      setScanned(found);
      if (found.length === 0) {
        setStatusMsg(
          'No EMO Dock Agents found on this Wi-Fi. Enable Wi-Fi access in Settings (http://127.0.0.1:8765) on your Mac/PC and restart EMO Dock Agent.'
        );
      } else {
        setStatusMsg(`Found ${found.length} computer${found.length === 1 ? '' : 's'} on this Wi-Fi network.`);
      }
    } catch (err: any) {
      setStatusMsg(err?.message || 'Wi-Fi scan failed.');
    } finally {
      setScanning(false);
    }
  }, [scanning, loadSnapshot]);

  useEffect(() => {
    if (activeCategory === 'wifi') {
      loadSnapshot();
      handleScanWifi();
    }
  }, [activeCategory]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, g) =>
        g.dx > 34 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
      onPanResponderRelease: (_evt, g) => {
        if (g.dx > 70 && Math.abs(g.dx) > Math.abs(g.dy)) {
          useStandbyStore.getState().setActiveCategory('pc_dock');
        }
      },
    })
  ).current;

  const mergedComputers = useMemo(() => {
    const byId = new Map<string, WifiComputerEntry & { discoveredIp?: string }>();
    for (const pc of state.pcs) {
      byId.set(pc.id.toLowerCase(), {
        ...pc,
        paired: true,
        discoveredIp: pc.foundHost || pc.hosts?.[0],
      });
    }
    for (const hit of scanned) {
      const key = hit.id.toLowerCase();
      const existing = byId.get(key);
      if (existing) {
        byId.set(key, {
          ...existing,
          host: hit.host,
          discoveredIp: hit.host,
          port: hit.port,
          check: hit.check,
        });
      } else {
        byId.set(key, {
          ...hit,
          discoveredIp: hit.host,
        });
      }
    }
    return Array.from(byId.values());
  }, [state.pcs, scanned]);

  const handleSelectPc = async (pc: WifiComputerEntry & { discoveredIp?: string }) => {
    const ok = await DeskPanelBridge.getInstance().selectWifiComputer(
      pc.id,
      pc.host || pc.discoveredIp || null
    );
    if (ok) {
      await loadSnapshot();
      setStatusMsg(`Switched active Wi-Fi PC to ${pc.name}.`);
      setActiveCategory('pc_dock');
    } else {
      setStatusMsg(`Could not switch to ${pc.name}.`);
    }
  };

  const handleForgetPc = (pc: WifiComputerEntry) => {
    Alert.alert(`Remove ${pc.name}?`, 'This removes saved Wi-Fi credentials for this computer.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await DeskPanelBridge.getInstance().forgetWifiComputer(pc.id);
          await loadSnapshot();
          setStatusMsg(`Removed ${pc.name}.`);
        },
      },
    ]);
  };

  const submitPairingLink = async (raw?: string) => {
    const url = (raw ?? pairInput).trim();
    if (!url) {
      setStatusMsg('Paste a phonebox://pair, emo://pair, or pairing QR link first.');
      return;
    }
    setPairingBusy(true);
    try {
      await DeskPanelBridge.getInstance().pairWithLink(url);
      setPairInput('');
      setPairTargetName(null);
      await loadSnapshot();
      setStatusMsg('Paired successfully! Switched PC Dock to the new computer.');
      setActiveCategory('pc_dock');
    } catch (err: any) {
      setStatusMsg(err?.message || 'Pairing failed. Check Wi-Fi and pairing link.');
    } finally {
      setPairingBusy(false);
    }
  };

  const handlePasteFromClipboard = async () => {
    const clip = (await DeskPanelBridge.getInstance().getClipboardText()).trim();
    if (!clip) {
      setStatusMsg('Clipboard is empty. Copy the pairing link from http://127.0.0.1:8765 on your Mac/PC first.');
      return;
    }
    setPairInput(clip);
    if (clip.includes('pair')) {
      await submitPairingLink(clip);
    }
  };

  const effectiveRoute = deskRoute !== 'none' ? deskRoute : state.route;

  return (
    <View style={styles.root} {...panResponder.panHandlers}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => setActiveCategory('pc_dock')}
          activeOpacity={0.75}
        >
          <Text style={styles.backBtnText}>{'← PC Dock'}</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Wi-Fi Computers</Text>

        <View style={styles.headerRight}>
          <View
            style={[
              styles.routeBadge,
              effectiveRoute === 'usb'
                ? styles.routeUsb
                : effectiveRoute === 'wifi'
                ? styles.routeWifi
                : styles.routeOff,
            ]}
          >
            <Text style={styles.routeBadgeText}>{effectiveRoute.toUpperCase()}</Text>
          </View>
          <TouchableOpacity
            style={styles.scanBtn}
            onPress={handleScanWifi}
            disabled={scanning}
            activeOpacity={0.75}
          >
            {scanning ? (
              <ActivityIndicator size="small" color={STANDBY_COLORS.accentLavender} />
            ) : (
              <Text style={styles.scanBtnText}>Scan Wi-Fi</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {state.usbConnected && (
          <View style={styles.bannerUsb}>
            <Text style={styles.bannerText}>
              USB cable is active and overrides Wi-Fi. Unplug USB when you want to switch between Windows & Mac over Wi-Fi.
            </Text>
          </View>
        )}

        {statusMsg && <Text style={styles.statusMsg}>{statusMsg}</Text>}

        <Text style={styles.sectionLabel}>PCs & MACS ON WI-FI</Text>

        {mergedComputers.length === 0 && !scanning ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No PCs or Macs paired yet</Text>
            <Text style={styles.emptySub}>
              Tap Scan Wi-Fi or paste the pairing link from http://127.0.0.1:8765 on your Mac Mini or PC.
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {mergedComputers.map((pc) => {
              const onlineOnLan = !!pc.host;
              const ipLabel = pc.host || pc.discoveredIp || 'No Wi-Fi IP yet';
              return (
                <View key={pc.id} style={[styles.card, pc.active && pc.paired ? styles.cardActive : null]}>
                  <View style={styles.cardTop}>
                    <View style={styles.cardTitleRow}>
                      <Text style={styles.cardEmoji}>{pc.icon || '💻'}</Text>
                      <View style={styles.cardTitleWrap}>
                        <Text style={styles.cardName} numberOfLines={1}>
                          {pc.name || 'Computer'}
                        </Text>
                        <Text style={styles.cardMeta} numberOfLines={1}>
                          {ipLabel}
                          {pc.port ? `:${pc.port}` : ''}
                          {pc.check ? ` • ${pc.check}` : ''}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.statePill,
                        pc.active && pc.paired
                          ? styles.pillActive
                          : onlineOnLan
                          ? styles.pillOnline
                          : styles.pillOffline,
                      ]}
                    >
                      <Text style={styles.statePillText}>
                        {pc.active && pc.paired
                          ? 'SELECTED'
                          : pc.paired
                          ? onlineOnLan
                            ? 'ONLINE'
                            : 'PAIRED'
                          : 'NEW ON WI-FI'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardActions}>
                    {pc.paired ? (
                      <>
                        <TouchableOpacity
                          style={[styles.primaryBtn, pc.active ? styles.primaryBtnMuted : null]}
                          onPress={() => handleSelectPc(pc)}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.primaryBtnText, pc.active && { color: STANDBY_COLORS.accentLavender }]}>
                            {pc.active ? 'Reconnect' : 'Connect'}
                          </Text>
                        </TouchableOpacity>

                        {pc.hasMacs && (
                          <TouchableOpacity
                            style={styles.secondaryBtn}
                            onPress={() => DeskPanelBridge.getInstance().wakeWifiComputer(pc.id)}
                            activeOpacity={0.8}
                          >
                            <Text style={styles.secondaryBtnText}>Wake</Text>
                          </TouchableOpacity>
                        )}

                        <TouchableOpacity
                          style={styles.dangerBtn}
                          onPress={() => handleForgetPc(pc)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.dangerBtnText}>Remove</Text>
                        </TouchableOpacity>
                      </>
                    ) : (
                      <TouchableOpacity
                        style={styles.primaryBtn}
                        onPress={() => {
                          setPairTargetName(pc.name);
                          setStatusMsg(
                            `Open http://127.0.0.1:8765 on ${pc.name} -> Settings -> Wi-Fi -> Copy pairing link, then tap Paste & Pair below.`
                          );
                          pairFieldRef.current?.focus();
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.primaryBtnText}>Pair {pc.name}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.pairBox}>
          <Text style={styles.sectionLabel}>
            {pairTargetName ? `PAIR ${pairTargetName.toUpperCase()} OVER WI-FI` : 'PAIR A MAC OR PC ON WI-FI'}
          </Text>
          <Text style={styles.pairHelp}>
            On your Mac Mini or PC: enable Wi-Fi in Settings (http://127.0.0.1:8765), restart EMO Dock Agent, copy the Wi-Fi pairing link, or plug USB in once.
          </Text>
          <View style={styles.pairRow}>
            <TextInput
              ref={pairFieldRef}
              style={styles.input}
              placeholder="Paste phonebox://pair?... or https://... link"
              placeholderTextColor="#6B7280"
              value={pairInput}
              onChangeText={setPairInput}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={handlePasteFromClipboard}
              disabled={pairingBusy}
              activeOpacity={0.8}
            >
              <Text style={styles.secondaryBtnText}>Paste</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => submitPairingLink()}
              disabled={pairingBusy}
              activeOpacity={0.8}
            >
              {pairingBusy ? (
                <ActivityIndicator size="small" color={STANDBY_COLORS.onAccent} />
              ) : (
                <Text style={styles.primaryBtnText}>Pair</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
    paddingHorizontal: 18,
    paddingTop: 58,
    paddingBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  backBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#181822',
    borderWidth: 1,
    borderColor: STANDBY_COLORS.borderSubtle,
  },
  backBtnText: {
    color: STANDBY_COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  title: {
    color: '#F3F6FA',
    fontSize: 18,
    fontWeight: '700',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  routeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  routeUsb: {
    backgroundColor: '#12241A',
    borderColor: '#25603D',
  },
  routeWifi: {
    backgroundColor: '#1E1A33',
    borderColor: STANDBY_COLORS.pillActiveBorder,
  },
  routeOff: {
    backgroundColor: '#18181D',
    borderColor: '#2F333C',
  },
  routeBadgeText: {
    color: '#E5E7EB',
    fontSize: 11,
    fontWeight: '700',
  },
  scanBtn: {
    minWidth: 94,
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#26213B',
    borderWidth: 1,
    borderColor: STANDBY_COLORS.pillActiveBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanBtnText: {
    color: STANDBY_COLORS.accentLavender,
    fontSize: 12,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
    gap: 10,
  },
  bannerUsb: {
    backgroundColor: '#1B192B',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: STANDBY_COLORS.pillActiveBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  bannerText: {
    color: STANDBY_COLORS.accentLavender,
    fontSize: 12,
  },
  statusMsg: {
    color: '#9FB0C3',
    fontSize: 12,
  },
  sectionLabel: {
    color: '#7B8796',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  card: {
    minWidth: 260,
    flexGrow: 1,
    flexBasis: '47%',
    backgroundColor: '#111218',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: STANDBY_COLORS.borderSubtle,
    padding: 12,
    gap: 10,
  },
  cardActive: {
    borderColor: STANDBY_COLORS.accentLavender,
    backgroundColor: '#1B1829',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  cardEmoji: {
    fontSize: 22,
  },
  cardTitleWrap: {
    flex: 1,
  },
  cardName: {
    color: '#F2F5F9',
    fontSize: 15,
    fontWeight: '700',
  },
  cardMeta: {
    color: '#8E98A8',
    fontSize: 12,
    marginTop: 2,
  },
  statePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pillActive: {
    backgroundColor: '#362D59',
  },
  pillOnline: {
    backgroundColor: '#132B3A',
  },
  pillOffline: {
    backgroundColor: '#1C1E26',
  },
  statePillText: {
    color: '#E9D5FF',
    fontSize: 10,
    fontWeight: '700',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryBtn: {
    backgroundColor: STANDBY_COLORS.accentLavender,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnMuted: {
    backgroundColor: '#242038',
    borderWidth: 1,
    borderColor: STANDBY_COLORS.pillActiveBorder,
  },
  primaryBtnText: {
    color: STANDBY_COLORS.onAccent,
    fontSize: 12,
    fontWeight: '800',
  },
  secondaryBtn: {
    backgroundColor: '#1B1C24',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  secondaryBtnText: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '600',
  },
  dangerBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#231318',
    borderWidth: 1,
    borderColor: '#4A1D29',
  },
  dangerBtnText: {
    color: '#FDA4AF',
    fontSize: 12,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: '#111218',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: STANDBY_COLORS.borderSubtle,
    padding: 14,
  },
  emptyTitle: {
    color: '#E2E8F0',
    fontSize: 14,
    fontWeight: '700',
  },
  emptySub: {
    color: '#8490A0',
    fontSize: 12,
    marginTop: 4,
  },
  pairBox: {
    backgroundColor: '#101117',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: STANDBY_COLORS.borderSubtle,
    padding: 12,
    gap: 8,
    marginTop: 4,
  },
  pairHelp: {
    color: '#8E98A8',
    fontSize: 12,
  },
  pairRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: '#060709',
    color: '#F1F5F9',
    paddingHorizontal: 10,
    fontSize: 12,
  },
});
