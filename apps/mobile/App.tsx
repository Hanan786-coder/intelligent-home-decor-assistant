import { useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, StyleSheet } from 'react-native';
import { demoProject, emptyPreferences, makeId, type Lang, type Preferences, type Project } from '@decor/scene';
import { EditorScreen } from './src/EditorScreen';
import { HomeScreen } from './src/HomeScreen';
import { loadLang, loadPrefs, loadProjects, saveLang, savePrefs, saveProjects } from './src/storage';
import { colors } from './src/ui';

export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [prefs, setPrefs] = useState<Preferences>(emptyPreferences());
  const [lang, setLang] = useState<Lang>('en');
  const [openId, setOpenId] = useState<string | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    Promise.all([loadProjects(), loadPrefs(), loadLang()]).then(([p, pr, l]) => {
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
  const upsert = (p: Project) => setProjects((list) => (list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [p, ...list]));

  const open = openId ? projects.find((p) => p.id === openId) : undefined;

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="dark" />
      {open ? (
        <EditorScreen
          key={open.id}
          initial={open}
          lang={lang}
          prefs={prefs}
          onPrefs={updatePrefs}
          onChange={upsert}
          onBack={() => setOpenId(null)}
          onToggleLang={toggleLang}
        />
      ) : (
        <HomeScreen
          projects={projects}
          lang={lang}
          prefs={prefs}
          onOpen={(p) => setOpenId(p.id)}
          onCreate={(p) => {
            upsert(p);
            setOpenId(p.id);
          }}
          onDelete={(id) => setProjects((list) => list.filter((p) => p.id !== id))}
          onDemo={() => {
            const p = { ...demoProject(), id: makeId('p') };
            upsert(p);
            setOpenId(p.id);
          }}
          onPrefs={updatePrefs}
          onToggleLang={toggleLang}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingTop: 28 },
});
