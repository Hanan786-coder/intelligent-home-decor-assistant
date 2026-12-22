import { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { getFinish, resetLearning, area, createProject, rectRoom, t, type Lang, type Preferences, type Project } from '@decor/scene';
import { WEB_URL, db, pairViewer } from './cloud';
import { Button, Row, colors } from './ui';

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

/**
 * Project list and "new room". Until the ARCore capture module lands
 * (slice 3), a room starts from typed dimensions; tape-measure correction
 * already works in the editor.
 */
export function HomeScreen({ projects, lang, prefs, onOpen, onCreate, onDelete, onDemo, onScan, openNewForm, onPrefs, onToggleLang }: Props) {
  const ur = lang === 'ur';
  const top = (scores: Record<string, number>) => Object.keys(scores).filter(k => scores[k]>0).sort((a,b)=>scores[b]-scores[a]).slice(0,3);
  const stylesUr: Record<string,string> = {modern:'جدید', traditional:'روایتی', carved:'نقاشی', minimal:'سادہ'};
  const [site, setSite] = useState<string | null>(null);
  const [form, setForm] = useState<{ name: string; w: string; l: string; h: string } | null>(null);
  useEffect(() => {
    if (openNewForm) setForm({ name: '', w: '4.5', l: '3.6', h: '2.9' });
  }, [openNewForm]);

  const create = () => {
    if (!form) return;
    const w = parseFloat(form.w);
    const l = parseFloat(form.l);
    const h = parseFloat(form.h);
    if (!(w >= 1.5 && w <= 20 && l >= 1.5 && l <= 20 && h >= 2 && h <= 6)) return;
    onCreate(createProject(form.name.trim() || t('newRoom', lang), rectRoom(w, l, h)));
    setForm(null);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Row>
        <Text style={styles.h1}>{t('appName', lang)}</Text>
        <Button label={t('language', lang)} onPress={onToggleLang} />
      </Row>

      {form ? (
        <View style={styles.card}>
          <Text style={styles.h2}>{t('newRoom', lang)}</Text>
          <Field label={t('roomName', lang)} value={form.name} onChange={(name) => setForm({ ...form, name })} />
          <Row>
            <Field label={t('width', lang)} value={form.w} numeric onChange={(w) => setForm({ ...form, w })} />
            <Field label={t('length', lang)} value={form.l} numeric onChange={(l) => setForm({ ...form, l })} />
          </Row>
          <Field label={t('height', lang)} value={form.h} numeric onChange={(h) => setForm({ ...form, h })} />
          <Row>
            <Button kind="primary" label={t('create', lang)} onPress={create} style={{ flex: 1 }} />
            <Button label={t('cancel', lang)} onPress={() => setForm(null)} style={{ flex: 1 }} />
          </Row>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Button kind="primary" icon="📷" label={t('scanRoom', lang)} onPress={onScan} />
          <Button label={ur ? 'تصویر کا تجزیہ اور تھری ڈی ماڈل' : 'Segment photo or generate 3D'} onPress={() =>
            Linking.openURL(WEB_URL + '/photo').catch(() => Alert.alert(ur ? 'ویب سائٹ نہیں کھلی' : 'Cannot open viewer'))} />
          <Row>
            <Button icon="📏" label={t('typeSizes', lang)} onPress={() => setForm({ name: '', w: '4.5', l: '3.6', h: '2.9' })} style={{ flex: 1 }} />
            <Button icon="🏠" label={t('openDemo', lang)} onPress={onDemo} style={{ flex: 1 }} />
          </Row>
        </View>
      )}

      <Text style={styles.h2}>{t('myRooms', lang)}</Text>
      {projects.length === 0 ? <Text style={styles.muted}>—</Text> : null}
      {projects.map((p) => (
        <View key={p.id} style={styles.card}>
          <Row>
            <View style={{ flex: 1 }}>
              <Text style={styles.projectName}>{p.name}</Text>
              <Text style={styles.muted}>
                {area(p.room.polygon).toFixed(1)} m² · {p.items.length} {t('furniture', lang)}
              </Text>
            </View>
            <Button kind="primary" label={ur ? 'کھولیں' : 'Open'} onPress={() => onOpen(p)} />
            <Button compact icon="🗑" label={t('delete', lang)} onPress={() => Alert.alert(t('delete',lang), p.name, [
              {text:t('cancel',lang),style:'cancel'}, {text:t('delete',lang),style:'destructive',onPress:()=>onDelete(p.id)}
            ])} />
          </Row>
        </View>
      ))}

      <View style={styles.card}>
        <Row>
          <Text style={[styles.projectName, { flex: 1 }]}>{t('learning', lang)}</Text>
          <Switch accessibilityLabel={t('learning', lang)} value={prefs.enabled} onValueChange={(enabled) => onPrefs({ ...prefs, enabled })} />
        </Row>
        <Text style={styles.muted}>{ur ? 'پسندیدہ انداز' : 'Favourite styles'} · {top(prefs.styles).map(s=>ur?stylesUr[s]:s).join(', ') || '—'}</Text>
        <Text style={styles.muted}>{ur ? 'پسندیدہ رنگ' : 'Favourite finishes'} · {top(prefs.finishes).map(s=>ur?getFinish(s).nameUr:getFinish(s).name).join(', ') || '—'}</Text>
        <Text style={styles.muted}>{ur ? 'اسکین' : 'Completed scans'} · {prefs.scans ?? 0}</Text>
        <Button label={t('resetLearning', lang)} onPress={() => onPrefs(resetLearning(prefs))} />
        {(['simple','lite','sound'] as const).map((key,i) => {
          const label = (ur ? ['سادہ انداز','سائے بند کریں','اسکین کی آواز'] : ['Simple mode','Low power · disable shadows','Scan sounds'])[i];
          return <Row key={key}><Text style={[styles.projectName,{flex:1}]}>{label}</Text>
            <Switch accessibilityLabel={label} value={prefs[key] ?? key==='sound'} onValueChange={value=>onPrefs({...prefs,[key]:value})}/></Row>;
        })}
      </View>
      <View style={styles.card}>
        <Button label={ur ? 'شیئرنگ کی ترتیبات' : 'Sharing settings'} onPress={() => setSite(site === null ? WEB_URL : null)} />
        {site !== null && <>
          <Text style={styles.muted}>{ur ? 'صرف اپنے قابل اعتماد سرور کا پتہ درج کریں۔' : 'Use only your trusted viewer. Shared rooms and AR requests go to this site.'}</Text>
          <TextInput autoCapitalize="none" autoCorrect={false} accessibilityLabel="HTTPS" style={styles.input} value={site} onChangeText={setSite}/>
          <Button label={ur ? 'رابطہ کریں' : 'Connect viewer'} onPress={async()=>{
            try {
              await pairViewer(site,projects.some(p=>p.cloud));
              setSite(null);
              Alert.alert(db ? (ur?'کلاؤڈ فعال ہے':'Cloud connected') : (ur?'لنک فعال ہے':'Viewer connected · link sharing only'));
            } catch(e) { Alert.alert(ur?'رابطہ نہیں ہوا':'Connection failed', String(e)); }
          }} />
        </>}
      </View>
    </ScrollView>
  );
}

function Field({ label, value, onChange, numeric }: { label: string; value: string; onChange(s: string): void; numeric?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={styles.muted}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={styles.input}
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  h1: { flex: 1, fontSize: 24, fontWeight: '800', color: colors.ink },
  h2: { fontSize: 18, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 14, color: colors.muted },
  projectName: { fontSize: 16, fontWeight: '700', color: colors.ink },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 14, gap: 10, borderWidth: 1, borderColor: colors.line },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, fontSize: 16, color: colors.ink, backgroundColor: '#fff' },
});
