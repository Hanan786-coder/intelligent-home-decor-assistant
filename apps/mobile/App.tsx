import { useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Alert, Keyboard, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';
import { demoProject, emptyPreferences, makeId, t, type Lang, type Preferences, type Project } from '@decor/scene';
import { deleteCloudProject } from '@decor/cloud';
import { CaptureScreen } from './src/CaptureScreen';
import { db, loadViewer } from './src/cloud';
import { EditorScreen } from './src/EditorScreen';
import { HomeScreen } from './src/HomeScreen';
import { loadLang, loadPrefs, loadProjects, saveLang, savePrefs, saveProjects } from './src/storage';
import { colors } from './src/ui';

export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [prefs, setPrefs] = useState<Preferences>(emptyPreferences());
  const [lang, setLang] = useState<Lang>('en');
  const [openId, setOpenId] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [typeSizes, setTypeSizes] = useState(0);
  const loaded = useRef(false);
  // In edge-to-edge mode Android can overlay the keyboard without resizing the window.
  const [keyboardTop, setKeyboardTop] = useState<number>();
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboardTop(e.endCoordinates.screenY));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardTop(undefined));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    Promise.all([
      loadProjects(),
      loadPrefs(),
      loadLang(),
      loadViewer().catch(() => Alert.alert('Viewer settings unavailable')),
    ]).then(([p, pr, l]) => {
      setProjects(p);
      setPrefs(pr);
      setLang(l);
      loaded.current = true;
    });
  }, []);

  // Save shortly after changes, not on every drag frame.
  useEffect(() => {
    if (!loaded.current) return;
    const h = setTimeout(() => saveProjects(projects), 400);
    return () => clearTimeout(h);
  }, [projects]);

  const updatePrefs = (p: Preferences) => {
    setPrefs(p);
    savePrefs(p);
  };
  const toggleLang = () => {
    const l = lang === 'en' ? 'ur' : 'en';
    setLang(l);
    saveLang(l);
  };
  const upsert = (p: Project) =>
    setProjects((list) => (list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [p, ...list]));

  const open = openId ? projects.find((p) => p.id === openId) : undefined;

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics} style={styles.root}>
      <SafeAreaView
        edges={keyboardTop ? ['top', 'left', 'right'] : ['top', 'left', 'bottom', 'right']}
        style={[styles.root, { maxHeight: keyboardTop, direction: lang === 'ur' ? 'rtl' : 'ltr' }]}
      >
        <StatusBar style="dark" />
        {scanning ? (
          <CaptureScreen
            lang={lang}
            prefs={prefs}
            onCancel={() => setScanning(false)}
            onTypeSizes={() => {
              setScanning(false);
              setTypeSizes((n) => n + 1);
            }}
            onDone={(p, squared) => {
              if (prefs.enabled) updatePrefs({ ...prefs, scans: (prefs.scans ?? 0) + 1 });
              upsert(p);
              setScanning(false);
              setOpenId(p.id);
              Alert.alert(p.name, `${squared ? t('squaredNote', lang) + '\n' : ''}${t('checkWithTape', lang)}`);
            }}
          />
        ) : open ? (
          <EditorScreen
            key={open.id}
            initial={open}
            lang={lang}
            prefs={prefs}
            onPrefs={updatePrefs}
            onChange={upsert}
            onLinkChange={(cloud) => setProjects(list => list.map(p => p.id === open.id ? { ...p, cloud } : p))}
            onBack={() => setOpenId(null)}
            onToggleLang={toggleLang}
          />
        ) : (
          <HomeScreen
            projects={projects}
            lang={lang}
            prefs={prefs}
            onOpen={(p) => {
              setTypeSizes(0);
              setOpenId(p.id);
            }}
            onCreate={(p) => {
              setTypeSizes(0);
              upsert(p);
              setOpenId(p.id);
            }}
            onScan={() => {
              setTypeSizes(0);
              setScanning(true);
            }}
            openNewForm={typeSizes}
            onDelete={async (id) => {
              // Deleting a project also deletes its shared copy and comments.
              const cloud = projects.find((p) => p.id === id)?.cloud;
              if (cloud) {
                try {
                  if (!db) throw Error();
                  await deleteCloudProject(db, cloud.id);
                } catch {
                  Alert.alert(
                    lang === 'ur'
                      ? 'حذف نہیں ہوا۔ سرور سے رابطہ کر کے دوبارہ کوشش کریں۔'
                      : 'Could not confirm cloud deletion. Your local copy is safe. Reconnect and try again.',
                  );
                  return;
                }
              }
              setProjects((list) => list.filter((p) => p.id !== id));
            }}
            onDemo={() => {
              setTypeSizes(0);
              const p = { ...demoProject(), id: makeId('p') };
              upsert(p);
              setOpenId(p.id);
            }}
            onPrefs={updatePrefs}
            onToggleLang={toggleLang}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
