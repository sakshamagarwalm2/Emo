import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { MOCK_AGENDA_EVENTS } from '../../data/curatedMedia';
import { HapticService } from '../../services/HapticService';
import { useStandbyStore } from '../../state/useStandbyStore';

export const ToolsModeView: React.FC = () => {
  const subIndex = useStandbyStore((s) => s.subIndexByCategory.tools ?? 0);

  // Visual Countdown Timer (Sub-mode 1)
  const [timerDuration, setTimerDuration] = useState(5 * 60);
  const [timerLeft, setTimerLeft] = useState(5 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Pomodoro Focus (Sub-mode 2)
  const [pomoDuration, setPomoDuration] = useState(25 * 60);
  const [pomoLeft, setPomoLeft] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoMode, setPomoMode] = useState<'focus' | 'short' | 'long'>('focus');

  // Stopwatch (Sub-mode 3)
  const [swMs, setSwMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerLeft((v) => {
        if (v <= 1) {
          setTimerRunning(false);
          HapticService.trigger('alert');
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!pomoRunning) return;
    const id = setInterval(() => {
      setPomoLeft((v) => {
        if (v <= 1) {
          setPomoRunning(false);
          HapticService.trigger('alert');
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [pomoRunning]);

  useEffect(() => {
    if (!swRunning) return;
    const id = setInterval(() => {
      setSwMs((v) => v + 50);
    }, 50);
    return () => clearInterval(id);
  }, [swRunning]);

  const fmtMMSS = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Sub-mode 0: Agenda Timeline (Screenshot 03 Col 4 Top)
  if (subIndex === 0) {
    return (
      <View style={styles.agendaRoot}>
        <Text style={styles.sectionTitle}>Upcoming Agenda</Text>
        <ScrollView contentContainerStyle={styles.agendaList}>
          {MOCK_AGENDA_EVENTS.map((ev, i) => (
            <View key={i} style={styles.agendaRow}>
              <View style={styles.agendaDayCol}>
                <Text style={styles.agendaDay}>{ev.dayLabel}</Text>
                <Text style={styles.agendaNum}>{ev.dateNum}</Text>
              </View>
              <View style={[styles.agendaCard, ev.muted && styles.agendaCardMuted]}>
                <Text style={styles.agendaCardTitle}>{ev.title}</Text>
                {ev.time ? <Text style={styles.agendaCardTime}>{ev.time}</Text> : null}
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  }

  // Sub-mode 1: Visual Sweep Fill Timer (Screenshot 03 Col 4 Second)
  if (subIndex === 1) {
    const pct = timerDuration > 0 ? Math.max(0, Math.min(1, timerLeft / timerDuration)) : 0;
    return (
      <View style={styles.timerRoot}>
        <View style={[styles.timerFill, { width: `${pct * 100}%` }]} />
        <View style={styles.timerOverlay}>
          <View style={styles.presetChips}>
            {[1, 5, 10, 15, 30].map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.chip, timerDuration === m * 60 && styles.chipActive]}
                onPress={() => {
                  setTimerRunning(false);
                  setTimerDuration(m * 60);
                  setTimerLeft(m * 60);
                }}
              >
                <Text style={styles.chipText}>{m}m</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.timerBottom}>
            <View style={styles.timerBtns}>
              <TouchableOpacity
                style={styles.circleBtn}
                onPress={() => setTimerRunning((r) => !r)}
              >
                <Text style={styles.circleBtnText}>{timerRunning ? '⏸' : '▶'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.circleBtn}
                onPress={() => {
                  setTimerRunning(false);
                  setTimerLeft(timerDuration);
                }}
              >
                <Text style={styles.circleBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.remainingLabel}>Time remaining</Text>
              <Text style={styles.bigTimer}>{fmtMMSS(timerLeft)}</Text>
            </View>
          </View>
        </View>
      </View>
    );
  }

  // Sub-mode 2: Vibrant Coral/Magenta Pomodoro Focus (Screenshot 03 Col 4 Third)
  if (subIndex === 2) {
    const size = 190;
    const stroke = 10;
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const progress = pomoDuration > 0 ? pomoLeft / pomoDuration : 0;
    return (
      <View style={styles.pomoRoot}>
        <View style={styles.pomoLeft}>
          <Svg width={size} height={size}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.2)" strokeWidth={stroke} fill="none" />
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke="#FFFFFF"
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={`${c}`}
              strokeDashoffset={`${c * (1 - progress)}`}
              strokeLinecap="round"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          </Svg>
          <View style={styles.pomoCenterText}>
            <Text style={styles.pomoTime}>{fmtMMSS(pomoLeft)}</Text>
            <TouchableOpacity style={styles.pomoPlayPill} onPress={() => setPomoRunning((x) => !x)}>
              <Text style={styles.pomoPlayText}>{pomoRunning ? '⏸ Pause' : '▶ Focus'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.pomoRight}>
          <Text style={styles.pomoTitle}>
            {pomoMode === 'focus' ? 'FOCUS SESSION' : pomoMode === 'short' ? 'SHORT BREAK' : 'LONG BREAK'}
          </Text>
          <View style={styles.presetChips}>
            {(
              [
                { id: 'focus', label: '25m Focus', sec: 25 * 60 },
                { id: 'short', label: '5m Break', sec: 5 * 60 },
                { id: 'long', label: '15m Break', sec: 15 * 60 },
              ] as const
            ).map((opt) => (
              <TouchableOpacity
                key={opt.id}
                style={[styles.pomoPill, pomoMode === opt.id && styles.pomoPillActive]}
                onPress={() => {
                  setPomoRunning(false);
                  setPomoMode(opt.id);
                  setPomoDuration(opt.sec);
                  setPomoLeft(opt.sec);
                }}
              >
                <Text style={styles.pomoPillText}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.pomoDots}>✓ ✓ ○ ○   •   2/4 POMODOROS</Text>
        </View>
      </View>
    );
  }

  // Sub-mode 3: Stopwatch with Lap Counter (Screenshot 03 Col 4 Bottom)
  const totalSec = Math.floor(swMs / 1000);
  const cs = Math.floor((swMs % 1000) / 10);
  return (
    <View style={styles.swRoot}>
      <Text style={styles.swTime}>
        {fmtMMSS(totalSec)}
        <Text style={styles.swCs}>.{String(cs).padStart(2, '0')}</Text>
      </Text>
      <View style={styles.swActions}>
        <TouchableOpacity
          style={[styles.swBtn, { backgroundColor: swRunning ? '#EA580C' : '#10B981' }]}
          onPress={() => setSwRunning((x) => !x)}
        >
          <Text style={styles.swBtnText}>{swRunning ? 'Pause' : 'Start'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.swBtnDark}
          onPress={() => swRunning && setLaps((l) => [swMs, ...l].slice(0, 4))}
        >
          <Text style={styles.swBtnDarkText}>Lap</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.swBtnDark}
          onPress={() => {
            setSwRunning(false);
            setSwMs(0);
            setLaps([]);
          }}
        >
          <Text style={styles.swBtnDarkText}>Reset</Text>
        </TouchableOpacity>
      </View>
      {laps.length > 0 && (
        <View style={styles.lapRow}>
          {laps.map((lp, idx) => (
            <Text key={idx} style={styles.lapTag}>
              Lap {laps.length - idx}: {fmtMMSS(Math.floor(lp / 1000))}.{String(Math.floor((lp % 1000) / 10)).padStart(2, '0')}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  agendaRoot: {
    flex: 1,
    backgroundColor: '#09090D',
    paddingHorizontal: 32,
    paddingTop: 64,
  },
  sectionTitle: {
    color: '#D1D5DB',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  agendaList: {
    gap: 12,
  },
  agendaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  agendaDayCol: {
    width: 48,
    alignItems: 'center',
  },
  agendaDay: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '700',
  },
  agendaNum: {
    color: '#F3F4F6',
    fontSize: 22,
    fontWeight: '800',
  },
  agendaCard: {
    flex: 1,
    backgroundColor: '#1E202B',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  agendaCardMuted: {
    backgroundColor: '#13141B',
  },
  agendaCardTitle: {
    color: '#F3F4F6',
    fontSize: 15,
    fontWeight: '700',
  },
  agendaCardTime: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 2,
  },
  timerRoot: {
    flex: 1,
    backgroundColor: '#0D131D',
    position: 'relative',
  },
  timerFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#45628F',
  },
  timerOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 32,
    paddingTop: 68,
    paddingBottom: 26,
  },
  presetChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: '#FFFFFF',
  },
  chipText: {
    color: '#E5E7EB',
    fontWeight: '700',
    fontSize: 12,
  },
  timerBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  timerBtns: {
    flexDirection: 'row',
    gap: 12,
  },
  circleBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtnText: {
    color: '#1E293B',
    fontSize: 20,
    fontWeight: '800',
  },
  remainingLabel: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 13,
    fontWeight: '600',
  },
  bigTimer: {
    color: '#FFFFFF',
    fontSize: 78,
    fontWeight: '800',
    letterSpacing: -2,
  },
  pomoRoot: {
    flex: 1,
    backgroundColor: '#6E1E38',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 28,
    paddingTop: 48,
  },
  pomoLeft: {
    width: 190,
    height: 190,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pomoCenterText: {
    position: 'absolute',
    alignItems: 'center',
    gap: 8,
  },
  pomoTime: {
    color: '#FFFFFF',
    fontSize: 38,
    fontWeight: '800',
  },
  pomoPlayPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  pomoPlayText: {
    color: '#881337',
    fontSize: 12,
    fontWeight: '800',
  },
  pomoRight: {
    width: '48%',
    gap: 14,
  },
  pomoTitle: {
    color: '#FFE4E6',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  pomoPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pomoPillActive: {
    backgroundColor: '#FFFFFF',
  },
  pomoPillText: {
    color: '#FCE7F3',
    fontSize: 12,
    fontWeight: '700',
  },
  pomoDots: {
    color: '#FECDD3',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  swRoot: {
    flex: 1,
    backgroundColor: '#120C0E',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  swTime: {
    color: '#FFFFFF',
    fontSize: 88,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  swCs: {
    fontSize: 40,
    color: '#FB923C',
  },
  swActions: {
    flexDirection: 'row',
    gap: 12,
  },
  swBtn: {
    borderRadius: 22,
    paddingHorizontal: 26,
    paddingVertical: 11,
  },
  swBtnText: {
    color: '#0B0F14',
    fontSize: 14,
    fontWeight: '800',
  },
  swBtnDark: {
    backgroundColor: '#231C20',
    borderRadius: 22,
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  swBtnDarkText: {
    color: '#F3F4F6',
    fontSize: 14,
    fontWeight: '700',
  },
  lapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  lapTag: {
    color: '#FDBA74',
    backgroundColor: 'rgba(251, 146, 60, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    fontSize: 12,
    fontWeight: '600',
  },
});
