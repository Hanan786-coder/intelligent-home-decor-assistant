import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, PermissionsAndroid, Platform, StyleSheet, Text, Vibration, View } from 'react-native';
import {
  coachFor,
  createProject,
  getWall,
  makeId,
  signedArea,
  isExperiencedScanner,
  roomFromCorners,
  t,
  type Lang,
  type Preferences,
  type Project,
} from '@decor/scene';
import {
  RoomCapture,
  RoomCaptureView,
  type FrameState,
  type RoomCaptureViewHandle,
  type ScreenPoint,
} from '../modules/room-capture';
import { Button, Row, Icon, Field, colors, common, useBack } from './ui';

interface Props {
  lang: Lang;
  prefs: Preferences;
  onDone(p: Project, squared: boolean): void;
  onCancel(): void;
  /** Fall back to typing the room size. */
  onTypeSizes(): void;
}

type Phase = 'checking' | 'no-module' | 'unsupported' | 'needs-install' | 'no-permission' | 'scanning' | 'naming';

/**
 * Room capture: walk to each floor corner, put the aiming dot on it and tap
 * "Add corner". Tips adapt to what ARCore reports (too dark, too fast…),
 * with a short vibration when a problem appears.
 */
export function CaptureScreen({ lang, prefs, onDone, onCancel, onTypeSizes }: Props) {
  const [ceiling, chooseCeiling] = useState<boolean | null>(null);
  const [retry, setRetry] = useState(0);
  const [detected, setDetected] = useState<NonNullable<FrameState['openings']>>([]);
  const ur = lang === 'ur';
  const [phase, setPhase] = useState<Phase>('checking');
  const [state, setState] = useState<FrameState | null>(null);
  const [name, setName] = useState('');
  const [height, setHeight] = useState('2.9');
  const [error, setError] = useState<string | null>(null);
  const view = useRef<RoomCaptureViewHandle>(null);
  const corners = useRef<{ x: number; z: number }[]>([]);
  const lastProblem = useRef<string | null>(null);

  useBack(() => {
    if (phase === 'naming') setPhase('scanning');
    else onCancel();
    return true;
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!RoomCapture || Platform.OS !== 'android') return setPhase('no-module');
      let a = await RoomCapture.checkAvailability();
      for (let i = 0; a === 'checking' && i < 10; i++) {
        await new Promise((r) => setTimeout(r, 300));
        a = await RoomCapture.checkAvailability();
      }
      if (cancelled) return;
      if (a === 'unsupported') return setPhase('unsupported');
      if (a === 'needs_install') return setPhase('needs-install');
      const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
        title: t('scanRoom', lang),
        message: t('cameraWhy', lang),
        buttonPositive: 'OK',
      });
      if (cancelled) return;
      setPhase(granted === PermissionsAndroid.RESULTS.GRANTED ? 'scanning' : 'no-permission');
    })().catch(() => {
      if (!cancelled) setPhase('unsupported');
    });
    return () => {
      cancelled = true;
    };
  }, [lang, retry]);

  const coach = state
    ? coachFor({
        tracking: state.tracking,
        reason: state.reason,
        floorFound: state.floorFound,
        hit: state.hit,
        corners: state.cornerCount,
      })
    : { key: 'coach_start' as const, problem: false };

  // A short buzz when a new problem appears, so the tip isn't missed.
  useEffect(() => {
    const p = coach.problem ? coach.key : null;
    if (p && p !== lastProblem.current) {
      Vibration.vibrate(60);
      if (prefs.sound !== false) RoomCapture?.sound(true).catch(() => {});
    }
    lastProblem.current = p;
  }, [coach.key, coach.problem, prefs.sound]);

  const addCorner = async () => {
    const n = (await view.current?.addCorner()) ?? -1;
    if (n > 0) {
      Vibration.vibrate(25);
      if (prefs.sound !== false) RoomCapture?.sound(false).catch(() => {});
    }
  };

  const finish = async () => {
    corners.current = (await view.current?.getCorners()) ?? [];
    setDetected(state?.openings ?? []);
    if (corners.current.length >= 3) setPhase('naming');
  };

  const create = () => {
    const h = Number(height);
    if (!(h >= 2 && h <= 6))
      return setError(ur ? 'اونچائی ۲ سے ۶ میٹر ہونی چاہیے۔' : 'Enter a ceiling height of 2–6 m.');
    try {
      const { room, squared } = roomFromCorners(corners.current, h);
      const count = room.polygon.length;
      const reversed = signedArea(corners.current) < 0;
      if (count === corners.current.length)
        for (const o of detected) {
          if (o.wallIndex >= count || o.sill + o.height >= h) continue;
          const wallIndex = reversed ? (2 * count - 2 - o.wallIndex) % count : o.wallIndex;
          const len = getWall(room, wallIndex).length;
          const offset = reversed ? len - o.offset - o.width : o.offset;
          if (offset >= 0 && offset + o.width <= len) room.openings.push({ ...o, id: makeId('o'), wallIndex, offset });
        }
      onDone(createProject(name.trim() || t('newRoom', lang), room), squared);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
  };

  if (phase !== 'scanning' && phase !== 'naming') {
    const msg =
      phase === 'checking'
        ? '…'
        : phase === 'no-module'
          ? t('scanNeedsBuild', lang)
          : phase === 'unsupported'
            ? lang === 'ur'
              ? 'یہ فون اے آر کور کو سپورٹ نہیں کرتا۔'
              : "This phone doesn't support ARCore."
            : phase === 'needs-install'
              ? lang === 'ur'
                ? 'اسکین کے لیے "گوگل پلے سروسز فار اے آر" درکار ہے۔'
                : 'Scanning needs "Google Play Services for AR".'
              : t('cameraWhy', lang);
    return (
      <View style={[styles.screen, styles.center]}>
        <Icon name="scan" size={42} color={colors.accent} />
        <Text style={common.title}>{t('scanRoom', lang)}</Text>
        <Text style={styles.message}>{msg}</Text>
        {phase === 'needs-install' ? (
          <Button
            kind="primary"
            label={ur ? 'انسٹال کریں' : 'Install'}
            onPress={() =>
              RoomCapture?.requestInstall()
                .then(() => {
                  setPhase('checking');
                  setRetry((i) => i + 1);
                })
                .catch(() => setPhase('unsupported'))
            }
          />
        ) : null}
        <Row style={common.pair}>
          <Button style={common.grow} kind="primary" label={t('typeSizes', lang)} onPress={onTypeSizes} />
          <Button style={common.grow} label={t('cancel', lang)} onPress={onCancel} />
        </Row>
      </View>
    );
  }

  if (ceiling === null)
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.panelTitle}>{ur ? 'کونے کہاں لگائیں؟' : 'Which corners can you see?'}</Text>
        <Button
          style={{ width: '100%' }}
          kind="primary"
          label={ur ? 'فرش کے کونے' : 'Floor corners'}
          onPress={() => chooseCeiling(false)}
        />
        <Button
          style={{ width: '100%' }}
          label={ur ? 'چھت کے کونے' : 'Ceiling corners'}
          onPress={() => chooseCeiling(true)}
        />
        <Text style={styles.message}>
          {ur
            ? 'اگر فرنیچر راستے میں ہے تو چھت استعمال کریں۔ دیواریں سیدھی اور چھت ہموار ہونی چاہیے۔ اونچائی خود لکھیں۔'
            : 'Furniture in the way? Use a flat ceiling with vertical walls. Follow the outer edges, avoid false ceilings and enter the height separately.'}
        </Text>
        <Button style={{ width: '100%' }} label={t('cancel', lang)} onPress={onCancel} />
      </View>
    );
  const guidance = state?.tracking === 'tracking' ? state.guidance : '';
  const tip = guidance
    ? {
        angle: ceiling
          ? ur
            ? 'فون اوپر کریں'
            : 'Aim higher at the ceiling.'
          : ur
            ? 'فون نیچے کریں'
            : 'Aim down at the floor.',
        range: ur ? 'کونے کے قریب آئیں۔' : 'Move closer to the corner.',
        steady: ur ? 'پیلا نقطہ آنے تک فون ساکن رکھیں۔' : 'Hold still until the dot turns yellow.',
        level: ur ? 'پہلی سطح کو دوبارہ دکھائیں۔' : 'Different level detected. Return to the original surface.',
        edge: ur ? 'کنارے کا اندازہ ہے۔ ٹیپ سے چیک کریں۔' : 'Estimated edge. Verify with a tape.',
        map: ur ? 'کونے کے قریب سطح کو آہستہ اسکین کریں۔' : 'Sweep slowly across the surface near the corner.',
      }[guidance]
    : ceiling && ['coach_find_floor', 'coach_aim_floor', 'coach_first_corner'].includes(coach.key)
      ? state?.hit
        ? ur
          ? 'چھت کا کونا لگائیں۔'
          : 'Tap Add corner at the ceiling edge.'
        : ur
          ? 'فون اوپر کر کے چھت اور دیوار آہستہ اسکین کریں۔'
          : 'Aim up and slowly scan the ceiling and wall junction.'
      : t(coach.key, lang);
  const short =
    !ceiling && !guidance && isExperiencedScanner(prefs) && !coach.problem && coach.key !== 'coach_first_corner';

  const pts = state?.corners ?? [];
  const n = state?.cornerCount ?? 0;

  return (
    <View style={[styles.screen, { direction: 'ltr' }]}>
      <RoomCaptureView
        ceiling={ceiling}
        ref={view}
        style={StyleSheet.absoluteFill}
        onFrameState={(e) => {
          if (e.nativeEvent.error) setPhase('unsupported');
          else setState(e.nativeEvent);
        }}
      />

      {/* Outline so far, the live edge to the aiming dot, and the dot itself. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {pts.map((p, i) => (i > 0 ? <Segment key={`s${i}`} a={pts[i - 1]} b={p} color="#ffd23f" /> : null))}
        {pts.map((p, i) =>
          p.visible ? <View key={`c${i}`} style={[styles.corner, { left: p.x - 9, top: p.y - 9 }]} /> : null,
        )}
        <Center>
          {(center) => (
            <>
              {state?.hit && pts.length ? (
                <Segment a={pts[pts.length - 1]} b={{ ...center, visible: true }} color="#ffffff" dashed />
              ) : null}
              <View
                style={[
                  styles.reticle,
                  { left: center.x - 14, top: center.y - 14 },
                  state?.hit ? styles.reticleOn : styles.reticleOff,
                ]}
              >
                {state?.hit && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#ffd23f' }} />}
              </View>
              {state && state.liveDistance > 0 ? (
                <View style={[styles.liveLabel, { left: center.x - 50, top: center.y + 22 }]}>
                  <Text style={styles.liveText}>{(state.liveDistance * 100).toFixed(0)} cm</Text>
                </View>
              ) : null}
            </>
          )}
        </Center>
      </View>

      {phase === 'scanning' && !short ? (
        <View accessibilityLiveRegion="polite" style={[styles.coach, coach.problem && styles.coachProblem]}>
          <Icon name={coach.problem ? 'alert' : 'scan'} color={coach.problem ? colors.warn : colors.accent} />
          <Text style={styles.coachText}>{tip}</Text>
        </View>
      ) : null}

      {phase === 'naming' ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={[styles.panel, { direction: ur ? 'rtl' : 'ltr' }]}
          contentContainerStyle={{ padding: 16, gap: 12 }}
        >
          <Text style={styles.panelTitle}>
            {n} {lang === 'ur' ? 'کونے' : 'corners'}
          </Text>
          {!!detected.length && (
            <Text style={styles.muted}>
              {ur
                ? 'اندازے چیک کریں۔ غلط نتائج ہٹا دیں۔'
                : 'Check the estimates. Tap any incorrect detection to remove it.'}
            </Text>
          )}
          <View style={{ gap: 6 }}>
            {detected.map((o, i) => (
              <Button
                key={i}
                label={
                  '× ' +
                  t(o.kind, lang) +
                  ' · ' +
                  t('wall', lang) +
                  ' ' +
                  (o.wallIndex + 1) +
                  ' · ' +
                  Math.round(o.width * 100) +
                  ' × ' +
                  Math.round(o.height * 100) +
                  ' cm'
                }
                onPress={() => setDetected((d) => d.filter((_, j) => j !== i))}
              />
            ))}
          </View>
          <Field label={t('roomName', lang)} placeholder={t('newRoom', lang)} value={name} onChangeText={setName} />
          <Field
            label={t('height', lang)}
            keyboardType="decimal-pad"
            selectTextOnFocus
            value={height}
            onChangeText={setHeight}
          />
          {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
          <Row style={common.pair}>
            <Button kind="primary" label={t('create', lang)} onPress={create} style={{ flex: 1 }} />
            <Button label={t('cancel', lang)} onPress={() => setPhase('scanning')} style={{ flex: 1 }} />
          </Row>
        </ScrollView>
      ) : (
        <ScrollView
          style={[styles.controls, { direction: ur ? 'rtl' : 'ltr' }]}
          contentContainerStyle={{ padding: 12, gap: 9 }}
        >
          <Text style={{ color: '#fff', fontSize: 14, lineHeight: 20, textAlign: 'center' }}>
            {ceiling ? (
              ur ? (
                'چھت · اونچائی خود لکھیں'
              ) : (
                'Ceiling · enter height separately'
              )
            ) : (
              <>
                {state?.surfaceType && '◎ ' + t(state.surfaceType, lang) + ' · '}
                {n === 0 &&
                  (ur ? 'چار دیواریں اسکین کریں یا کونے منتخب کریں۔ ' : 'Pan across four walls or tap corners. ')}
                {ur ? 'دیواریں' : 'Wall patches'} {state?.wallCount ?? 0} ·{' '}
                {ur ? 'ممکنہ دروازے اور کھڑکیاں' : 'Possible openings'} {state?.openings?.length ?? 0}
                {n >= 2 ? (ur ? ' • ہر دیوار کو مکمل دکھائیں' : ' · Step back to frame each wall') : ''}
              </>
            )}
          </Text>
          {state?.rectangle && n === 0 && (
            <Button
              label={ur ? 'چار دیواروں کا اندازہ استعمال کریں' : 'Use four detected walls'}
              onPress={() => view.current?.useRectangle()}
            />
          )}
          <Row style={common.pair}>
            <Button style={common.grow} icon="close" label={t('cancel', lang)} onPress={onCancel} />
            <Button
              style={common.grow}
              icon="undo"
              label={t('undo', lang)}
              onPress={() => view.current?.undoCorner()}
              disabled={!n}
            />
          </Row>
          <Row style={common.pair}>
            <Button
              style={common.grow}
              kind="primary"
              icon="plus"
              label={t('addCorner', lang)}
              onPress={addCorner}
              disabled={!state?.hit}
            />
            <Button
              style={common.grow}
              kind="tint"
              icon="check"
              label={t('finish_scan', lang) + ' (' + n + ')'}
              onPress={finish}
              disabled={n < 3}
            />
          </Row>
        </ScrollView>
      )}
    </View>
  );
}

/** Gives children the centre of the screen area, where the aiming dot is. */
function Center({ children }: { children(c: { x: number; y: number }): ReactNode }) {
  const [c, setC] = useState({ x: 0, y: 0 });
  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setC({ x: e.nativeEvent.layout.width / 2, y: e.nativeEvent.layout.height / 2 })}
    >
      {c.x > 0 ? children(c) : null}
    </View>
  );
}

/** A straight line between two screen points, drawn as a rotated thin view. */
function Segment({ a, b, color, dashed }: { a: ScreenPoint; b: ScreenPoint; color: string; dashed?: boolean }) {
  if (!a.visible || !b.visible) return null;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  return (
    <View
      style={{
        position: 'absolute',
        left: (a.x + b.x) / 2 - len / 2,
        top: (a.y + b.y) / 2 - 1.5,
        width: len,
        height: 3,
        backgroundColor: dashed ? 'transparent' : color,
        borderColor: color,
        borderTopWidth: dashed ? 3 : 0,
        borderStyle: dashed ? 'dashed' : 'solid',
        transform: [{ rotate: `${angle}rad` }],
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: colors.bg },
  message: { fontSize: 16, color: colors.ink, textAlign: 'center' },
  coach: {
    position: 'absolute',
    top: 16,
    left: 12,
    right: 12,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 14,
    padding: 12,
  },
  coachProblem: { backgroundColor: '#fff4d6' },
  coachText: { flex: 1, fontSize: 16, color: colors.ink, fontWeight: '600' },
  controls: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    maxHeight: '44%',
    borderRadius: 20,
    backgroundColor: 'rgba(12,33,31,0.90)',
  },
  reticle: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 3,
  },
  reticleOn: { borderColor: '#ffd23f', backgroundColor: 'rgba(255,210,63,0.25)' },
  reticleOff: { borderColor: 'rgba(255,255,255,0.6)' },
  corner: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#ffd23f',
    borderWidth: 2,
    borderColor: '#fff',
  },
  liveLabel: { position: 'absolute', width: 100, alignItems: 'center' },
  liveText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  panel: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    maxHeight: '96%',
    backgroundColor: colors.surface,
    borderRadius: 18,
  },
  panelTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 14, color: colors.muted },
});
