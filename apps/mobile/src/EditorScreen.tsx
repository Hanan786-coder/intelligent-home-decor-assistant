import { useEffect, useMemo, useRef, useState } from 'react';
import { RoomCapture } from '../modules/room-capture';
import {
  AppState,
  Alert,
  Keyboard,
  FlatList,
  useWindowDimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  CATALOG,
  FLOOR_FINISHES,
  WALL_PAINTS,
  createHistory,
  findEntry,
  findIssues,
  getEntry,
  getFinish,
  issueText,
  newItem,
  normalizeAngle,
  pushHistory,
  learnPosition,
  rankCatalog,
  rankFinishes,
  recordPreference,
  redo,
  replacePresent,
  snapRotation,
  snapToWall,
  suggestPlacements,
  t,
  undo,
  centroid,
  type History,
  type Lang,
  type PinComment,
  type Preferences,
  type Project,
  type Suggestion,
} from '@decor/scene';
import { DesignCanvas, type DesignCanvasHandle } from './DesignCanvas';
import { listComments } from '@decor/cloud';
import { db } from './cloud';
import { SharePanel } from './SharePanel';
import { Button, Icon, Row, colors, common, useBack, useKeyboard, type Glyph } from './ui';

import { Piece } from './Artwork';
import { MeasurePanel, OpeningsPanel, openingConflict } from './RoomTools';

type Panel = 'furniture' | 'finishes' | 'measure' | 'openings' | 'share';
const PANELS: Panel[] = ['furniture', 'finishes', 'measure', 'openings', 'share'];

interface Props {
  initial: Project;
  lang: Lang;
  prefs: Preferences;
  onPrefs(p: Preferences): void;
  onChange(p: Project): void;
  onLinkChange(cloud: Project['cloud']): void;
  onBack(): void;
  onToggleLang(): void;
}

export function EditorScreen({ initial, lang, prefs, onPrefs, onChange, onLinkChange, onBack, onToggleLang }: Props) {
  const [history, setHistory] = useState<History<Project>>(() => createHistory(initial));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>('furniture');
  const ur = lang === 'ur';
  const [search, setSearch] = useState('');
  const [lighting, setLighting] = useState<'morning' | 'day' | 'dusk'>('day');
  const [more, setMore] = useState(false);
  const simple = prefs.simple && !more;
  const tools = PANELS.filter((p) => !simple || ['furniture', 'measure', 'share'].includes(p));
  const [finishType, setFinishType] = useState<'walls' | 'floor'>('walls');
  const keyboard = useKeyboard();
  const [fabric, setFabric] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const columns = Math.max(2, Math.floor((width - 19) / (105 * Math.max(1, fontScale))));
  const cardWidth = (width - 28 - (columns - 1) * 9) / columns;
  const [editing, setEditing] = useState<number | null>(null);
  const tabLabel = (p: Panel) =>
    p === 'finishes' ? (ur ? 'رنگ' : 'Finishes') : p === 'openings' ? (ur ? 'دروازے' : 'Openings') : t(p, lang);
  const entries = useMemo(
    () =>
      rankCatalog(CATALOG, prefs).filter((e) =>
        [e.name, e.nameUr, e.category, e.style, Math.round(e.width * 100) + 'cm', Math.round(e.depth * 100) + 'cm']
          .join(' ')
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
      ),
    [search, prefs],
  );
  const [placing, setPlacing] = useState<{ catalogId: string; suggestions: Suggestion[]; photoFinish?: string } | null>(
    null,
  );
  const [comments, setComments] = useState<PinComment[]>([]);
  const [focusComment, setFocusComment] = useState<string | null>(null);
  const dragOrigin = useRef<Project | null>(null);
  const canvas = useRef<DesignCanvasHandle>(null);
  // The cloud link is kept outside the undo history: undoing an edit must not unshare the project.
  const [cloud, setCloudState] = useState(initial.cloud);
  const cloudRef = useRef(initial.cloud);
  const save = (p: Project) => onChange({ ...p, cloud: cloudRef.current });

  const project = useMemo(() => ({ ...history.present, cloud }), [history.present, cloud]);
  const issues = useMemo(() => findIssues(project.room, project.items), [project.room, project.items]);
  const selected = project.items.find((i) => i.id === selectedId) ?? null;
  const selectedEntry = selected ? findEntry(selected.catalogId) : undefined;
  const name = (e: { name: string; nameUr: string }) => (lang === 'ur' ? e.nameUr : e.name);
  const itemName = (id: string) => {
    const it = project.items.find((i) => i.id === id);
    const e = it ? findEntry(it.catalogId) : undefined;
    return e ? name(e) : '?';
  };

  const commit = (next: Project) => {
    const stamped = { ...next, updatedAt: Date.now() };
    setHistory((h) => pushHistory(h, stamped));
    save(stamped);
  };

  const updateSelected = (patch: Partial<(typeof project.items)[number]>) => {
    if (!selected) return;
    commit({ ...project, items: project.items.map((i) => (i.id === selected.id ? { ...i, ...patch } : i)) });
  };

  // ----- Drag: live updates don't add undo steps; release adds one. -----
  const onDragStart = () => {
    dragOrigin.current = project;
  };
  const onMoveItem = (id: string, x: number, z: number, final: boolean) => {
    const h = history;
    const items = h.present.items.map((i) => (i.id === id ? { ...i, x, z } : i));
    let next: Project = { ...h.present, items };
    if (!final) {
      setHistory(replacePresent(h, next));
      return;
    }
    const moved = items.find((i) => i.id === id);
    if (!moved) return;
    const snapped = snapToWall(next.room, moved);
    next = { ...next, items: items.map((i) => (i.id === id ? snapped : i)), updatedAt: Date.now() };
    const origin = dragOrigin.current ?? h.present;
    dragOrigin.current = null;
    setHistory({ past: [...h.past, origin], present: next, future: [] });
    save(next);
    const bounds = project.room.polygon;
    if (prefs.enabled)
      onPrefs(
        learnPosition(
          prefs,
          getEntry(snapped.catalogId).category,
          snapped.x / Math.max(...bounds.map((p) => p.x)),
          snapped.z / Math.max(...bounds.map((p) => p.z)),
        ),
      );
  };

  // ----- Adding furniture via suggestions (predictive) -----
  const photoMatch = async (category: 'sofa' | 'chair' | 'wardrobe' | 'table') => {
    try {
      const photo = await RoomCapture?.pickFurniture();
      if (!photo) return;
      const candidates = CATALOG.filter((e) => e.category === category);
      const difference = (e: (typeof candidates)[number]) => Math.abs(e.width / e.height - photo.aspect);
      const match = candidates.sort((a, b) => difference(a) - difference(b))[0];
      const distance = (id: string) => {
        const rgb = parseInt(getFinish(id).color.slice(1), 16);
        return Math.hypot((rgb >> 16) - photo.red, ((rgb >> 8) & 255) - photo.green, (rgb & 255) - photo.blue);
      };
      const finish = [...(match.fabrics ?? match.finishes)].sort((a, b) => distance(a) - distance(b))[0];
      startPlacing(match.id, finish);
    } catch {
      Alert.alert(ur ? 'سادہ پس منظر والی تصویر منتخب کریں' : 'Choose a clear front view on a plain background.');
    }
  };
  const choosePhoto = () =>
    Alert.alert(
      ur ? 'تصویر سے ملتا جلتا ماڈل' : 'Match a photo to a 3D model',
      ur
        ? 'سادہ پس منظر میں سامنے کی تصویر لیں۔ سائز کی تصدیق کریں۔'
        : 'Choose a front view on a plain background. The closest shape and finish use catalogue dimensions. Check the size.',
      [
        {
          text: ur ? 'نشست' : 'Seating',
          onPress: () =>
            Alert.alert(
              ur ? 'نشست' : 'Seating',
              undefined,
              [
                { text: ur ? 'صوفہ' : 'Sofa', onPress: () => photoMatch('sofa') },
                { text: ur ? 'کرسی' : 'Chair', onPress: () => photoMatch('chair') },
              ],
              { cancelable: true },
            ),
        },
        { text: ur ? 'الماری' : 'Wardrobe', onPress: () => photoMatch('wardrobe') },
        { text: ur ? 'میز' : 'Table', onPress: () => photoMatch('table') },
      ],
      { cancelable: true },
    );
  const startPlacing = (catalogId: string, photoFinish?: string) => {
    setSelectedId(null);
    setPlacing({
      catalogId,
      photoFinish,
      suggestions: suggestPlacements(project.room, project.items, catalogId, 3, prefs),
    });
  };
  const place = (s: Suggestion | null) => {
    if (!placing) return;
    const c = centroid(project.room.polygon);
    const item = s ? newItem(placing.catalogId, s.x, s.z, s.rotation) : newItem(placing.catalogId, c.x, c.z, 0);
    const entry = getEntry(item.catalogId);
    if (prefs.enabled) {
      const finish = rankFinishes(entry.finishes, prefs)[0];
      if (prefs.finishes[finish]) item.finish = finish;
      const fabric = entry.fabrics && rankFinishes(entry.fabrics, prefs)[0];
      if (fabric && prefs.finishes[fabric]) item.fabric = fabric;
    }
    if (placing.photoFinish) {
      if (entry.fabrics) item.fabric = placing.photoFinish;
      else item.finish = placing.photoFinish;
    }
    commit({ ...project, items: [...project.items, item] });
    onPrefs(recordPreference(prefs, { type: 'add', entry: getEntry(placing.catalogId) }));
    setPlacing(null);
    setFabric(false);
    setSelectedId(item.id);
  };

  const removeSelected = () => {
    if (!selected) return;
    commit({ ...project, items: project.items.filter((i) => i.id !== selected.id) });
    onPrefs(recordPreference(prefs, { type: 'remove', entry: getEntry(selected.catalogId) }));
    setSelectedId(null);
  };

  const setCloud = (next: Project['cloud']) => {
    cloudRef.current = next;
    setCloudState(next);
    // An upload may finish after another edit. Merge only its link into the latest saved project.
    onLinkChange(next);
  };

  const stepHistory = (fn: typeof undo) => {
    setEditing(null);
    const h = fn(history);
    setPlacing(null);
    setSelectedId(null);
    setHistory(h);
    save(h.present);
  };

  // Clients' comments, shown as pins as soon as the editor opens.
  useEffect(() => {
    const client = db;
    const id = cloud?.id;
    if (!client || !id) return;
    let alive = true;
    let busy = false;
    const refresh = async () => {
      if (busy || AppState.currentState !== 'active') return;
      busy = true;
      try {
        const next = await listComments(client, id);
        if (alive) setComments(next);
      } catch {
        /* Keep pins on transient errors. Manual refresh reports errors. */
      } finally {
        busy = false;
      }
    };
    void refresh();
    const resume = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh();
    });
    const timer = setInterval(refresh, 5000);
    return () => {
      alive = false;
      resume.remove();
      clearInterval(timer);
    };
  }, [cloud?.id]);

  const pins = useMemo(
    () =>
      placing
        ? placing.suggestions.map((s, i) => ({
            id: 'spot-' + i,
            n: i + 1,
            point: { x: s.x, y: 0.03, z: s.z },
            active: false,
          }))
        : comments.map((c, i) => ({ id: c.id, n: i + 1, point: c.point, active: c.id === focusComment })),
    [placing, comments, focusComment],
  );

  // ----- Status banner: issues for the selected piece, else for the room -----
  const shown = selected ? issues.filter((i) => i.itemId === selected.id) : issues;
  const firstError = shown.find((i) => i.severity === 'error');
  const clash = openingConflict(project.room);
  const warning =
    clash !== undefined
      ? (ur ? 'دروازے یا کھڑکیاں ایک دوسرے پر ہیں۔ دیوار ' : 'Openings overlap on wall ') + (clash + 1)
      : shown.length
        ? issueText(firstError ?? shown[0], lang, itemName) + (shown.length > 1 ? ' (+' + (shown.length - 1) + ')' : '')
        : '';
  const problem = !!firstError || clash !== undefined;
  const changeTab = (p: Panel) => {
    Keyboard.dismiss();
    setEditing(null);
    setPanel(p);
  };
  const leaveTool = () => {
    if (placing) setPlacing(null);
    else if (selected) setSelectedId(null);
    else if (editing !== null) setEditing(null);
    else if (panel !== 'furniture') setPanel('furniture');
    else if (search) setSearch('');
    else onBack();
    return true;
  };
  useBack(leaveTool);
  const lightLabel = (
    ur ? { day: 'دن', morning: 'صبح', dusk: 'شام' } : { day: 'Day', morning: 'Morning', dusk: 'Dusk' }
  )[lighting];
  const lightIcon: Glyph = lighting === 'day' ? 'sun' : lighting === 'dusk' ? 'moon' : 'dawn';
  const largePanel = !!selected || !!placing || panel === 'openings' || panel === 'measure' || panel === 'share';

  const viewState = useMemo(
    () => ({
      project,
      issues,
      selectedId,
      suggestions: placing?.suggestions,
      suggestionFor: placing?.catalogId,
      measurements: true,
      lighting,
    }),
    [project, issues, selectedId, placing, lighting],
  );

  return (
    <View style={styles.screen}>
      <Row style={styles.header}>
        <Button
          kind="quiet"
          compact
          icon={ur ? 'forward' : 'back'}
          label={ur ? 'میرے کمرے' : 'My rooms'}
          onPress={onBack}
        />
        <Text accessibilityRole="header" numberOfLines={1} style={[common.heading, common.grow]}>
          {project.name}
        </Text>
        <Button
          kind="quiet"
          compact
          icon="undo"
          label={t('undo', lang)}
          onPress={() => stepHistory(undo)}
          disabled={!history.past.length}
        />
        <Button
          kind="quiet"
          compact
          icon="redo"
          label={t('redo', lang)}
          onPress={() => stepHistory(redo)}
          disabled={!history.future.length}
        />
        <Button kind="quiet" label={t('language', lang)} onPress={onToggleLang} />
      </Row>
      <View style={styles.canvas}>
        <DesignCanvas
          ref={canvas}
          shadows={!prefs.lite}
          state={viewState}
          pins={pins}
          onSelect={(id) => {
            Keyboard.dismiss();
            setEditing(null);
            setPlacing(null);
            setFabric(false);
            setSelectedId(id);
          }}
          onDragStart={onDragStart}
          onMoveItem={onMoveItem}
        />
        {!keyboard && (
          <View style={styles.views}>
            <Button
              kind="quiet"
              compact
              icon="top"
              label={ur ? 'اوپر سے' : 'Top view'}
              onPress={() => canvas.current?.topView()}
            />
            <Button
              kind="quiet"
              compact
              icon="reset"
              label={t('resetView', lang)}
              onPress={() => canvas.current?.resetCamera()}
            />
            {!simple && (
              <Button
                kind="quiet"
                compact
                icon={lightIcon}
                label={(ur ? 'روشنی ' : 'Lighting ') + lightLabel}
                onPress={() => setLighting(lighting === 'day' ? 'dusk' : lighting === 'dusk' ? 'morning' : 'day')}
              />
            )}
          </View>
        )}
        {!keyboard && !warning && (
          <Row pointerEvents="none" style={styles.clear}>
            <Icon name="check" color={colors.ok} size={16} />
            <Text style={styles.clearLabel}>{t('allClear', lang)}</Text>
          </Row>
        )}
      </View>
      {!!warning && !keyboard && (
        <View
          accessibilityLiveRegion="polite"
          style={[styles.banner, { backgroundColor: problem ? colors.errorBg : colors.warnBg }]}
        >
          <Icon name="alert" color={problem ? colors.error : colors.warn} size={18} />
          <Text style={[common.label, common.grow, { color: problem ? colors.error : colors.warn }]}>{warning}</Text>
        </View>
      )}
      <View
        style={[
          styles.sheet,
          { maxHeight: keyboard ? '75%' : largePanel ? '42%' : '35%' },
          panel === 'openings' && !placing && !selected && { height: '42%' },
        ]}
      >
        <ScrollView
          key={placing ? 'place' : (selected?.id ?? panel)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          style={{ flexGrow: 0 }}
        >
          {placing ? (
            <PlacingPanel
              lang={lang}
              placing={placing}
              onPlace={place}
              onCancel={() => setPlacing(null)}
              entryName={name(getEntry(placing.catalogId))}
            />
          ) : selected && selectedEntry ? (
            <View style={{ gap: 12 }}>
              <Row>
                <View style={common.grow}>
                  <Text style={common.heading}>{name(selectedEntry)}</Text>
                  <Text style={common.muted}>
                    {[selectedEntry.width, selectedEntry.depth, selectedEntry.height]
                      .map((n) => Math.round(n * 100))
                      .join(' × ')}{' '}
                    cm
                  </Text>
                </View>
                <Button
                  kind="primary"
                  label={t('done', lang)}
                  style={{ minWidth: 76 }}
                  onPress={() => setSelectedId(null)}
                />
              </Row>
              <Row style={common.pair}>
                {[15, -15, -90].map((deg) => (
                  <Button
                    key={deg}
                    icon={deg > 0 ? 'undo' : 'redo'}
                    label={Math.abs(deg) + '°'}
                    hint={(deg > 0 ? (ur ? 'بائیں ' : 'Left ') : ur ? 'دائیں ' : 'Right ') + Math.abs(deg) + '°'}
                    style={[common.grow, { paddingHorizontal: 3 }]}
                    onPress={() =>
                      updateSelected({
                        rotation: snapRotation(normalizeAngle(selected.rotation + (deg * Math.PI) / 180)),
                      })
                    }
                  />
                ))}
                <Button compact icon="trash" kind="danger" label={t('delete', lang)} onPress={removeSelected} />
              </Row>
              {!!selectedEntry.fabrics && (
                <Row style={common.pair}>
                  {(['finish', 'fabric'] as const).map((k) => (
                    <Button
                      key={k}
                      style={common.grow}
                      label={t(k, lang)}
                      kind={fabric === (k === 'fabric') ? 'tint' : 'plain'}
                      selected={fabric === (k === 'fabric')}
                      onPress={() => setFabric(k === 'fabric')}
                    />
                  ))}
                </Row>
              )}
              {(!fabric || !selectedEntry.fabrics) && (
                <Swatches
                  title={selectedEntry.fabrics ? '' : t('finish', lang)}
                  ids={rankFinishes(selectedEntry.finishes, prefs)}
                  value={selected.finish}
                  lang={lang}
                  onPick={(id) => {
                    updateSelected({ finish: id });
                    onPrefs(recordPreference(prefs, { type: 'finish', finishId: id }));
                  }}
                />
              )}
              {fabric && selectedEntry.fabrics ? (
                <Swatches
                  title=""
                  ids={rankFinishes(selectedEntry.fabrics, prefs)}
                  value={selected.fabric ?? selectedEntry.defaultFabric ?? ''}
                  lang={lang}
                  onPick={(id) => {
                    updateSelected({ fabric: id });
                    onPrefs(recordPreference(prefs, { type: 'finish', finishId: id }));
                  }}
                />
              ) : null}
            </View>
          ) : panel === 'furniture' ? (
            <>
              <Row>
                <Row style={styles.search}>
                  <Icon name="search" color={colors.muted} size={20} />
                  <TextInput
                    accessibilityLabel={ur ? 'فرنیچر تلاش کریں' : 'Find furniture'}
                    style={styles.input}
                    placeholderTextColor={colors.muted}
                    placeholder={ur ? 'نام یا انداز تلاش کریں' : 'Search by name or style'}
                    value={search}
                    onChangeText={setSearch}
                    autoCorrect={false}
                    returnKeyType="search"
                  />
                  {!!search && (
                    <Button
                      compact
                      kind="quiet"
                      icon="close"
                      label={ur ? 'تلاش صاف کریں' : 'Clear search'}
                      onPress={() => setSearch('')}
                    />
                  )}
                </Row>
                {!simple && RoomCapture && (
                  <Button compact icon="photo" label={ur ? 'تصویر سے ماڈل' : 'Match photo'} onPress={choosePhoto} />
                )}
              </Row>
              {entries.length ? (
                <FlatList
                  horizontal
                  key={lang + search}
                  keyboardShouldPersistTaps="handled"
                  data={entries}
                  keyExtractor={(entry) => entry.id}
                  initialNumToRender={6}
                  windowSize={3}
                  maxToRenderPerBatch={6}
                  snapToInterval={cardWidth + 9}
                  decelerationRate="fast"
                  showsHorizontalScrollIndicator
                  persistentScrollbar
                  ItemSeparatorComponent={Separator}
                  contentContainerStyle={{ paddingBottom: 6 }}
                  renderItem={({ item: e }) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        name(e) + ', ' + Math.round(e.width * 100) + ' × ' + Math.round(e.depth * 100) + ' cm'
                      }
                      onPress={() => {
                        Keyboard.dismiss();
                        startPlacing(e.id);
                      }}
                      style={({ pressed }) => [
                        styles.piece,
                        { width: cardWidth },
                        pressed && { backgroundColor: colors.tint },
                      ]}
                    >
                      <Piece category={e.category} color={getFinish(e.defaultFabric ?? e.defaultFinish).color} />
                      <Text style={styles.pieceName}>{name(e).split(' · ')[0]}</Text>
                      <Text style={styles.size}>
                        {Math.round(e.width * 100)} × {Math.round(e.depth * 100)} cm
                      </Text>
                    </Pressable>
                  )}
                />
              ) : (
                <Text accessibilityLiveRegion="polite" style={[common.muted, { minHeight: 114, paddingTop: 15 }]}>
                  {ur ? 'کوئی نتیجہ نہیں۔ دوسرا نام آزمائیں۔' : 'No matches. Try a shorter name.'}
                </Text>
              )}
            </>
          ) : panel === 'finishes' ? (
            <>
              <Row style={common.pair}>
                {(['walls', 'floor'] as const).map((k) => (
                  <Button
                    key={k}
                    kind={finishType === k ? 'primary' : 'plain'}
                    label={t(k, lang)}
                    style={common.grow}
                    selected={finishType === k}
                    onPress={() => setFinishType(k)}
                  />
                ))}
              </Row>
              <Swatches
                key={finishType}
                title={ur ? 'رنگ منتخب کریں' : 'Choose a finish'}
                ids={rankFinishes(finishType === 'walls' ? WALL_PAINTS : FLOOR_FINISHES, prefs)}
                value={finishType === 'walls' ? project.wallPaint : project.floorFinish}
                lang={lang}
                onPick={(id) => {
                  commit({ ...project, [finishType === 'walls' ? 'wallPaint' : 'floorFinish']: id });
                  onPrefs(recordPreference(prefs, { type: 'finish', finishId: id }));
                }}
              />
            </>
          ) : panel === 'measure' ? (
            <MeasurePanel project={project} lang={lang} onApply={commit} editing={editing} setEditing={setEditing} />
          ) : panel === 'openings' ? (
            <OpeningsPanel project={project} lang={lang} onApply={commit} />
          ) : (
            <SharePanel
              project={project}
              lang={lang}
              onCloud={setCloud}
              comments={comments}
              onComments={setComments}
              onFocusComment={(c) => {
                setFocusComment(c.id);
                if (c.itemId) setSelectedId(c.itemId);
              }}
            />
          )}
        </ScrollView>
      </View>
      {!placing && !selected && !keyboard && (
        <Row style={styles.nav}>
          {tools.map((p) => (
            <Tab
              key={p}
              icon={p}
              label={tabLabel(p)}
              active={panel === p}
              hint={p === 'openings' ? t('openings', lang) : tabLabel(p)}
              onPress={() => changeTab(p)}
            />
          ))}
          {prefs.simple && (
            <Tab
              icon="more"
              label={more ? (ur ? 'سادہ' : 'Less') : ur ? 'مزید' : 'More'}
              active={false}
              onPress={() => {
                setMore(!more);
                changeTab('furniture');
              }}
            />
          )}
        </Row>
      )}
    </View>
  );
}

function Separator() {
  return <View style={{ width: 9 }} />;
}

function Tab({
  icon,
  label,
  hint,
  active,
  onPress,
}: {
  icon: Glyph;
  label: string;
  hint?: string;
  active: boolean;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={hint ?? label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.tab, (active || pressed) && { backgroundColor: colors.tint }]}
      onPress={onPress}
    >
      <Icon name={icon} color={active ? colors.accent : colors.muted} size={22} />
      <Text style={[styles.tabLabel, active && { color: colors.accent, fontWeight: '700' }]}>{label}</Text>
    </Pressable>
  );
}

function PlacingPanel({
  lang,
  placing,
  onPlace,
  onCancel,
  entryName,
}: {
  lang: Lang;
  placing: { suggestions: Suggestion[] };
  onPlace(s: Suggestion | null): void;
  onCancel(): void;
  entryName: string;
}) {
  const ur = lang === 'ur';
  return (
    <View style={{ gap: 9 }}>
      <Row>
        <Text style={[common.heading, common.grow]}>
          {t('add', lang)} · {entryName}
        </Text>
        <Button label={t('cancel', lang)} kind="quiet" onPress={onCancel} />
      </Row>
      {!!placing.suggestions.length && (
        <Text style={common.muted}>
          {ur ? 'نیلے نشان والی جگہ چنیں۔' : 'Choose a suggested spot in blue or place in the middle.'}
        </Text>
      )}
      <View style={styles.options}>
        {placing.suggestions.map((s, i) => (
          <Button
            key={i}
            kind="tint"
            style={styles.option}
            label={i + 1 + '. ' + t(('reason_' + s.reason.replace(/-/g, '_')) as Parameters<typeof t>[0], lang)}
            onPress={() => onPlace(s)}
          />
        ))}
        <Button
          label={ur ? 'درمیان میں رکھیں' : 'Place in middle'}
          style={styles.option}
          onPress={() => onPlace(null)}
        />
      </View>
    </View>
  );
}

function Swatches({
  title,
  ids,
  value,
  lang,
  onPick,
}: {
  title: string;
  ids: string[];
  value: string;
  lang: Lang;
  onPick(id: string): void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const columns = Math.min(ids.length, Math.max(3, Math.floor((width - 19) / (67 * Math.max(1, fontScale)))));
  const tile = (width - 28 - (columns - 1) * 9) / Math.max(1, columns);
  return (
    <View style={{ gap: 8 }}>
      {!!title && <Text style={common.label}>{title}</Text>}
      <ScrollView
        horizontal
        key={lang}
        contentContainerStyle={styles.catalog}
        snapToInterval={tile + 9}
        decelerationRate="fast"
        persistentScrollbar
      >
        {ids.map((id) => {
          const f = getFinish(id),
            active = value === id,
            label = lang === 'ur' ? f.nameUr : f.name;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={label}
              style={[styles.choice, { width: tile }]}
              onPress={() => onPick(id)}
            >
              <View style={[styles.swatch, { backgroundColor: f.color }, active && styles.selected]}>
                {active && (
                  <View style={styles.tick}>
                    <Icon name="check" color={colors.surface} size={15} />
                  </View>
                )}
              </View>
              <Text style={[styles.size, active && { color: colors.accent, fontWeight: '700' }]}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { paddingHorizontal: 4, paddingVertical: 3, gap: 0 },
  canvas: { flex: 1, overflow: 'hidden', backgroundColor: '#EEEAE2' },
  views: {
    position: 'absolute',
    end: 9,
    top: 10,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: colors.line,
  },
  clear: {
    position: 'absolute',
    start: 10,
    top: 10,
    borderRadius: 20,
    backgroundColor: colors.tint,
    paddingHorizontal: 11,
    paddingVertical: 7,
    gap: 5,
    maxWidth: '70%',
  },
  clearLabel: { fontSize: 13, color: colors.ok, fontWeight: '600', flexShrink: 1 },
  banner: { paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 9 },
  sheet: { backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.line },
  content: { padding: 14, gap: 12 },
  nav: {
    paddingVertical: 6,
    paddingHorizontal: 5,
    gap: 2,
    alignItems: 'stretch',
    borderTopColor: colors.line,
    borderTopWidth: 1,
  },
  tab: {
    flex: 1,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 13,
    gap: 4,
  },
  tabLabel: { textAlign: 'center', fontSize: 12, fontWeight: '500', color: colors.muted },
  search: {
    flex: 1,
    minHeight: 48,
    paddingStart: 12,
    gap: 7,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#F6F8F7',
  },
  input: { flex: 1, fontSize: 15, color: colors.ink, paddingVertical: 9, minHeight: 46 },
  catalog: { gap: 9, paddingBottom: 7 },
  piece: {
    minHeight: 108,
    paddingHorizontal: 6,
    paddingTop: 6,
    paddingBottom: 9,
    alignItems: 'center',
    gap: 3,
    borderRadius: 14,
    backgroundColor: '#F6F4EF',
  },
  pieceName: { fontSize: 14, fontWeight: '600', color: colors.ink, textAlign: 'center' },
  size: { fontSize: 12, textAlign: 'center', color: colors.muted },
  choice: { alignItems: 'center', gap: 6 },
  swatch: {
    width: '86%',
    maxWidth: 84,
    height: 49,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#00000026',
  },
  selected: { borderWidth: 2, borderColor: colors.accent },
  tick: { backgroundColor: colors.accent, borderRadius: 12, padding: 3 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { flexGrow: 1, flexBasis: '46%' },
});
