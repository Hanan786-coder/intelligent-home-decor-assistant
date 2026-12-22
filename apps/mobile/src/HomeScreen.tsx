import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import {
  getFinish,
  resetLearning,
  area,
  createProject,
  rectRoom,
  t,
  type Lang,
  type Preferences,
  type Project,
} from '@decor/scene';
import { WEB_URL, db, pairViewer } from './cloud';
import { Button, Field, Icon, Row, colors, common, useBack, useKeyboard } from './ui';
import { Lounge, FloorPlan } from './Artwork';

interface Props {
  projects: Project[];
  lang: Lang;
  prefs: Preferences;
  onOpen(p: Project): void;
  onCreate(p: Project): void;
  onDelete(id: string): void;
  onDemo(): void;
  onScan(): void;
  /** Changes when the scan screen asks to type sizes instead. */
  openNewForm?: number;
  onPrefs(p: Preferences): void;
  onToggleLang(): void;
}

const defaults = { name: '', w: '4.5', l: '3.6', h: '2.9' };

export function HomeScreen({
  projects,
  lang,
  prefs,
  onOpen,
  onCreate,
  onDelete,
  onDemo,
  onScan,
  openNewForm,
  onPrefs,
  onToggleLang,
}: Props) {
  const ur = lang === 'ur';
  const [page, setPage] = useState<'rooms' | 'settings' | 'create' | 'viewer'>(openNewForm ? 'create' : 'rooms');
  const [form, setForm] = useState(defaults);
  const [tried, setTried] = useState(false);
  const [site, setSite] = useState(WEB_URL);
  const [busy, setBusy] = useState(false);
  const top = (scores: Record<string, number>) =>
    Object.keys(scores)
      .filter((k) => scores[k] > 0)
      .sort((a, b) => scores[b] - scores[a])
      .slice(0, 3);
  const stylesUr: Record<string, string> = { modern: 'جدید', traditional: 'روایتی', carved: 'نقاشی', minimal: 'سادہ' };
  const back = () => setPage(page === 'viewer' ? 'settings' : 'rooms');
  useBack(() => {
    if (page === 'rooms') return false;
    back();
    return true;
  });
  const keyboard = useKeyboard();
  const settings = ur ? 'ترتیبات' : 'Settings';
  const sharing = ur ? 'شیئرنگ کی ترتیبات' : 'Sharing settings';
  const title = page === 'create' ? t('newRoom', lang) : page === 'settings' ? settings : sharing;
  const message = (s: string, ceiling = false) => {
    const value = Number(s);
    if (ceiling) return value >= 2 && value <= 6 ? undefined : ur ? '۲ سے ۶ میٹر' : 'Use 2–6 m';
    return value >= 1.5 && value <= 20 ? undefined : ur ? '۱٫۵ سے ۲۰ میٹر' : 'Use 1.5–20 m';
  };
  const create = () => {
    setTried(true);
    if (message(form.w) || message(form.l) || message(form.h, true)) return;
    onCreate(
      createProject(form.name.trim() || t('newRoom', lang), rectRoom(Number(form.w), Number(form.l), Number(form.h))),
    );
  };
  const confirmDelete = (p: Project) =>
    Alert.alert(
      ur ? 'کمرہ حذف کریں؟' : 'Delete room?',
      p.name +
        '\n' +
        (ur
          ? 'یہ کمرہ اور اس کی شیئر کردہ کاپی مستقل طور پر حذف ہو جائیں گے۔'
          : 'This permanently removes the room, including any shared copy and comments.'),
      [
        { text: t('cancel', lang), style: 'cancel' },
        { text: t('delete', lang), style: 'destructive', onPress: () => onDelete(p.id) },
      ],
    );
  const connect = async () => {
    setBusy(true);
    try {
      await pairViewer(
        site,
        projects.some((p) => p.cloud),
      );
      back();
      Alert.alert(db ? (ur ? 'کلاؤڈ فعال ہے' : 'Cloud connected') : ur ? 'لنک فعال ہے' : 'Viewer connected for links');
    } catch (e) {
      Alert.alert(ur ? 'رابطہ نہیں ہوا' : 'Connection failed', String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={common.grow}>
      <Row style={styles.header}>
        {page === 'rooms' ? (
          <>
            <View style={styles.mark}>
              <Icon name="home" color="#FFF5DE" size={23} />
            </View>
            <Text accessibilityRole="header" style={[styles.brand, common.grow]}>
              {t('appName', lang)}
            </Text>
          </>
        ) : (
          <>
            <Button compact icon={ur ? 'forward' : 'back'} kind="quiet" label={ur ? 'واپس' : 'Back'} onPress={back} />
            <Text accessibilityRole="header" style={[common.heading, common.grow]}>
              {title}
            </Text>
          </>
        )}
        <Button label={t('language', lang)} kind="quiet" onPress={onToggleLang} />
        {page === 'rooms' && (
          <Button compact icon="settings" kind="quiet" label={settings} onPress={() => setPage('settings')} />
        )}
      </Row>
      <ScrollView key={page} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        {page === 'rooms' && (
          <>
            <View style={{ gap: 10 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('scanRoom', lang)}
                onPress={onScan}
                style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
              >
                <View style={{ flex: 1.04, gap: 8 }}>
                  <Icon name="scan" size={29} color="#F6D3A8" />
                  <Text style={styles.heroTitle}>{t('scanRoom', lang)}</Text>
                  <Text style={styles.heroCopy}>
                    {ur ? 'کیمرے سے دیواریں اور کونے ناپیں۔' : 'Measure walls and corners with your camera.'}
                  </Text>
                </View>
                <View style={{ flex: 1, aspectRatio: 1.05, direction: 'ltr' }}>
                  <Lounge />
                </View>
              </Pressable>
              <Row style={common.pair}>
                <Button
                  icon="measure"
                  label={ur ? t('typeSizes', lang) : 'Enter sizes'}
                  onPress={() => {
                    setForm(defaults);
                    setTried(false);
                    setPage('create');
                  }}
                  style={common.grow}
                />
                <Button icon="cube" label={ur ? 'نمونہ کمرہ' : 'Demo room'} onPress={onDemo} style={common.grow} />
              </Row>
              <Button
                kind="tint"
                icon="photo"
                label={ur ? 'تصویر کا تجزیہ اور تھری ڈی ماڈل' : 'Segment photo or generate 3D'}
                onPress={() =>
                  Linking.openURL(WEB_URL + '/photo').catch(() =>
                    Alert.alert(ur ? 'ویب سائٹ نہیں کھلی' : 'Cannot open viewer'),
                  )
                }
              />
            </View>
            <Row style={{ marginTop: 10 }}>
              <Text accessibilityRole="header" style={common.title}>
                {t('myRooms', lang)}
              </Text>
              <Text style={styles.count}>{projects.length}</Text>
            </Row>
            {!projects.length && (
              <Text style={common.muted}>
                {ur
                  ? 'کمرہ اسکین کریں یا سائز لکھیں۔ آپ کے ڈیزائن یہاں محفوظ ہوں گے۔'
                  : 'Scan a room or enter its size. Your saved designs will appear here.'}
              </Text>
            )}
            {projects.map((p) => {
              const n = p.items.length;
              const meta =
                area(p.room.polygon).toFixed(1) + ' m²  ·  ' + n + (ur ? ' اشیا' : n === 1 ? ' item' : ' items');
              return (
                <Row key={p.id} style={styles.room}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={(ur ? 'کھولیں ' : 'Open ') + p.name + ', ' + meta}
                    onPress={() => onOpen(p)}
                    style={({ pressed }) => [styles.open, pressed && styles.pressed]}
                  >
                    <View style={styles.thumbnail}>
                      <FloorPlan project={p} />
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text numberOfLines={2} style={common.heading}>
                        {p.name}
                      </Text>
                      <Text style={common.muted}>{meta}</Text>
                    </View>
                    <Icon name={ur ? 'prev' : 'next'} color={colors.accent} size={18} />
                  </Pressable>
                  <View style={{ height: 25, width: 1, backgroundColor: colors.line }} />
                  <Button
                    compact
                    icon="trash"
                    label={t('delete', lang) + ' ' + p.name}
                    kind="quiet"
                    onPress={() => confirmDelete(p)}
                  />
                </Row>
              );
            })}
          </>
        )}
        {page === 'create' && (
          <>
            <View style={common.card}>
              <Field
                label={t('roomName', lang)}
                placeholder={t('newRoom', lang)}
                value={form.name}
                onChangeText={(name) => setForm({ ...form, name })}
              />
              <Row style={{ alignItems: 'flex-start' }}>
                {(['w', 'l'] as const).map((k) => (
                  <View key={k} style={common.grow}>
                    <Field
                      label={t(k === 'w' ? 'width' : 'length', lang)}
                      keyboardType="decimal-pad"
                      selectTextOnFocus
                      value={form[k]}
                      onChangeText={(s) => setForm({ ...form, [k]: s })}
                      error={tried ? message(form[k]) : undefined}
                    />
                  </View>
                ))}
              </Row>
              <Field
                label={t('height', lang)}
                keyboardType="decimal-pad"
                selectTextOnFocus
                value={form.h}
                onChangeText={(h) => setForm({ ...form, h })}
                error={tried ? message(form.h, true) : undefined}
              />
              {!keyboard && (
                <Text style={common.muted}>
                  {ur
                    ? 'چوڑائی اور لمبائی ۱٫۵ سے ۲۰ میٹر، اونچائی ۲ سے ۶ میٹر۔'
                    : 'Width and length can be 1.5–20 m. Ceiling height can be 2–6 m.'}
                </Text>
              )}
            </View>
            <Row style={common.pair}>
              <Button label={t('cancel', lang)} onPress={back} style={common.grow} />
              <Button kind="primary" label={t('create', lang)} onPress={create} style={common.grow} />
            </Row>
          </>
        )}
        {page === 'settings' && (
          <>
            <View style={common.card}>
              {(['simple', 'lite', 'sound'] as const).map((key, i) => {
                const label = (
                  ur
                    ? ['سادہ انداز', 'سائے بند کریں', 'اسکین کی آواز']
                    : ['Simple mode', 'Low power mode', 'Scan sounds']
                )[i];
                const hint = (
                  ur
                    ? ['کم اوزار دکھائیں', 'تھری ڈی سائے بند رکھیں', 'کونے اور مسائل کی اطلاع']
                    : ['Show fewer tools in the editor', 'Turn off shadows in 3D', 'Hear alerts while scanning']
                )[i];
                return (
                  <Row key={key}>
                    <View style={common.grow}>
                      <Text style={common.heading}>{label}</Text>
                      <Text style={common.muted}>{hint}</Text>
                    </View>
                    <Switch
                      accessibilityLabel={label}
                      trackColor={{ true: colors.accent }}
                      value={prefs[key] ?? key === 'sound'}
                      onValueChange={(value) => onPrefs({ ...prefs, [key]: value })}
                    />
                  </Row>
                );
              })}
            </View>
            <Button
              icon="share"
              label={sharing}
              onPress={() => {
                setSite(WEB_URL);
                setPage('viewer');
              }}
            />
            <View style={common.card}>
              <Row>
                <Text style={[common.heading, common.grow]}>{t('learning', lang)}</Text>
                <Switch
                  accessibilityLabel={t('learning', lang)}
                  trackColor={{ true: colors.accent }}
                  value={prefs.enabled}
                  onValueChange={(enabled) => onPrefs({ ...prefs, enabled })}
                />
              </Row>
              <Text style={common.muted}>
                {ur ? 'پسندیدہ انداز' : 'Favourite styles'} ·{' '}
                {top(prefs.styles)
                  .map((s) => (ur ? stylesUr[s] : s))
                  .join(', ') || '—'}
              </Text>
              <Text style={common.muted}>
                {ur ? 'پسندیدہ رنگ' : 'Favourite finishes'} ·{' '}
                {top(prefs.finishes)
                  .map((s) => (ur ? getFinish(s).nameUr : getFinish(s).name))
                  .join(', ') || '—'}
              </Text>
              <Text style={common.muted}>
                {ur ? 'اسکین' : 'Completed scans'} · {prefs.scans ?? 0}
              </Text>
              <Button
                label={t('resetLearning', lang)}
                onPress={() =>
                  Alert.alert(t('resetLearning', lang) + '?', undefined, [
                    { text: t('cancel', lang), style: 'cancel' },
                    {
                      text: ur ? 'مٹائیں' : 'Reset',
                      style: 'destructive',
                      onPress: () => onPrefs(resetLearning(prefs)),
                    },
                  ])
                }
              />
            </View>
          </>
        )}
        {page === 'viewer' && (
          <View style={common.card}>
            <Text style={common.muted}>
              {ur
                ? 'صرف اپنے قابل اعتماد سرور کا پتہ درج کریں۔'
                : 'Use a trusted viewer. Shared rooms and AR requests go to this address.'}
            </Text>
            <Field
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              label={ur ? 'ویور کا پتہ' : 'Viewer address (HTTPS)'}
              value={site}
              onChangeText={setSite}
            />
            <Button
              kind="primary"
              disabled={busy}
              label={busy ? '…' : ur ? 'رابطہ کریں' : 'Connect viewer'}
              onPress={connect}
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingStart: 14,
    paddingEnd: 8,
    paddingVertical: 8,
    gap: 4,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
  },
  brand: { fontSize: 18, letterSpacing: -0.55, fontWeight: '700', color: colors.ink },
  mark: {
    width: 34,
    height: 34,
    borderRadius: 11,
    marginEnd: 5,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 20,
    gap: 12,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
  },
  hero: {
    backgroundColor: '#154E45',
    borderRadius: 23,
    paddingStart: 19,
    paddingEnd: 6,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroTitle: { fontSize: 24, letterSpacing: -0.7, fontWeight: '700', color: '#FFFFFF' },
  heroCopy: { fontSize: 14, lineHeight: 20, color: '#DBEFE6' },
  count: {
    backgroundColor: '#DDEBE5',
    color: colors.accent,
    fontSize: 14,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  room: {
    gap: 0,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: 17,
    paddingEnd: 2,
  },
  thumbnail: { backgroundColor: '#E4EFEB', borderRadius: 11, direction: 'ltr' },
  open: { flex: 1, padding: 10, gap: 11, flexDirection: 'row', alignItems: 'center' },
  pressed: { opacity: 0.72 },
});
