import AsyncStorage from '@react-native-async-storage/async-storage';
import { emptyPreferences, type Lang, type Preferences, type Project } from '@decor/scene';

/**
 * Everything stays on the phone (proposal §7: scans stay on the device
 * unless the user shares them). Only room shape and furniture are stored,
 * never camera images.
 */
const PROJECTS = 'decor.projects.v1';
const PREFS = 'decor.prefs.v1';
const LANG = 'decor.lang.v1';

export async function loadProjects(): Promise<Project[]> {
  const raw = await AsyncStorage.getItem(PROJECTS);
  return raw ? (JSON.parse(raw) as Project[]) : [];
}

export async function saveProjects(projects: Project[]): Promise<void> {
  await AsyncStorage.setItem(PROJECTS, JSON.stringify(projects));
}

export async function loadPrefs(): Promise<Preferences> {
  const raw = await AsyncStorage.getItem(PREFS);
  return raw ? { ...emptyPreferences(), ...(JSON.parse(raw) as Preferences) } : emptyPreferences();
}

export async function savePrefs(p: Preferences): Promise<void> {
  await AsyncStorage.setItem(PREFS, JSON.stringify(p));
}

export async function loadLang(): Promise<Lang> {
  return ((await AsyncStorage.getItem(LANG)) as Lang | null) ?? 'en';
}

export async function saveLang(l: Lang): Promise<void> {
  await AsyncStorage.setItem(LANG, l);
}
