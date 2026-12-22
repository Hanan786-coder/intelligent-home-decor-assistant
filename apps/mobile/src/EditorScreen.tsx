import { useEffect, useMemo, useRef, useState } from 'react';
import { RoomCapture } from '../modules/room-capture';
import { AppState, Alert, Switch, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  CATALOG,
  FLOOR_FINISHES,
  WALL_PAINTS,
  createHistory,
  addOpening,
  moveOpening,
  removeOpening,
  findEntry,
  findIssues,
  getEntry,
  getFinish,
  getWalls,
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
  editOneWall,
  rescaleWall,
  setRoomHeight,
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
import { Button, CATEGORY_ICON, Row, colors } from './ui';

type Panel = 'furniture' | 'walls' | 'floor' | 'measure' | 'openings' | 'share';
const PANELS: Panel[] = ['furniture', 'walls', 'floor', 'measure', 'openings', 'share'];

interface Props {
  initial: Project;
  lang: Lang;
  prefs: Preferences;
  onPrefs(p: Preferences): void;
  onChange(p: Project): void;
  onBack(): void;
  onToggleLang(): void;
}

export function EditorScreen({ initial, lang, prefs, onPrefs, onChange, onBack, onToggleLang }: Props) {
  const [history, setHistory] = useState<History<Project>>(() => createHistory(initial));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>('furniture');
  const ur = lang === 'ur';
  const [search, setSearch] = useState('');
  const [lighting, setLighting] = useState<'morning' | 'day' | 'dusk'>('day');
  const [more, setMore] = useState(false);
  const simple = prefs.simple && !more;
  const tools = PANELS.filter(p => !simple || ['furniture', 'measure', 'share'].includes(p));
  if (prefs.enabled) tools.sort((a,b) => (prefs.tools?.[b] ?? 0) - (prefs.tools?.[a] ?? 0));
  const entries = useMemo(() => rankCatalog(CATALOG, prefs).filter(e =>
    [e.name, e.nameUr, e.category, e.style].join(' ').toLowerCase().includes(search.trim().toLowerCase())
  ), [search, prefs]);
  const [placing, setPlacing] = useState<{ catalogId: string; suggestions: Suggestion[]; photoFinish?: string } | null>(null);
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
    if (prefs.enabled) onPrefs(learnPosition(prefs, getEntry(snapped.catalogId).category,
      snapped.x / Math.max(...bounds.map(p => p.x)), snapped.z / Math.max(...bounds.map(p => p.z))));
  };

  // ----- Adding furniture via suggestions (predictive) -----
  const photoMatch = async (category: 'sofa'|'chair'|'wardrobe'|'table') => {
    try {
      const photo = await RoomCapture?.pickFurniture();
      if (!photo) return;
      const candidates = CATALOG.filter(e => e.category === category);
      const difference = (e: typeof candidates[number]) => Math.abs(e.width/e.height - photo.aspect);
      const match = candidates.sort((a,b)=>difference(a)-difference(b))[0];
      const distance = (id: string) => {
        const rgb = parseInt(getFinish(id).color.slice(1),16);
        return Math.hypot((rgb>>16)-photo.red, ((rgb>>8)&255)-photo.green, (rgb&255)-photo.blue);
      };
      const finish = [...(match.fabrics ?? match.finishes)].sort((a,b)=>distance(a)-distance(b))[0];
      startPlacing(match.id, finish);
    } catch { Alert.alert(ur?'سادہ پس منظر والی تصویر منتخب کریں':'Choose a clear front view on a plain background.'); }
  };
  const choosePhoto = () => Alert.alert(ur?'تصویر سے ملتا جلتا ماڈل':'Match a photo to a 3D model',
    ur?'سادہ پس منظر میں سامنے کی تصویر لیں۔ سائز کی تصدیق کریں۔':'Choose a front view on a plain background. The closest shape and finish use catalogue dimensions. Check the size.',
    [{text: ur?'نشست':'Seating',onPress:()=>Alert.alert(ur?'نشست':'Seating',undefined,[
      {text:ur?'صوفہ':'Sofa',onPress:()=>photoMatch('sofa')},{text:ur?'کرسی':'Chair',onPress:()=>photoMatch('chair')}],{cancelable:true})},
     {text:ur?'الماری':'Wardrobe',onPress:()=>photoMatch('wardrobe')},{text:ur?'میز':'Table',onPress:()=>photoMatch('table')}],{cancelable:true});
  const startPlacing = (catalogId: string, photoFinish?: string) => {
    setSelectedId(null);
    setPlacing({ catalogId, photoFinish, suggestions: suggestPlacements(project.room, project.items, catalogId, 3, prefs) });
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
    save(history.present);
  };

  const stepHistory = (fn: typeof undo) => {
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
      } catch { /* Keep pins on transient errors. Manual refresh reports errors. */ }
      finally { busy = false; }
    };
    void refresh();
    const timer = setInterval(refresh, 5000);
    return () => { alive = false; clearInterval(timer); };
  }, [cloud?.id]);

  const pins = useMemo(() => comments.map((c, i) => ({ id: c.id, n: i + 1, point: c.point, active: c.id === focusComment })), [comments, focusComment]);

  // ----- Status banner: issues for the selected piece, else for the room -----
  const shown = selected ? issues.filter((i) => i.itemId === selected.id) : issues;
  const firstError = shown.find((i) => i.severity === 'error');
  const banner = shown.length
    ? { icon: firstError ? '⛔' : '⚠️', text: issueText(firstError ?? shown[0], lang, itemName) + (shown.length > 1 ? `  (+${shown.length - 1})` : ''), error: !!firstError }
    : { icon: '✅', text: t('allClear', lang), error: false };

  const viewState = useMemo(
    () => ({ project, issues, selectedId, suggestions: placing?.suggestions, suggestionFor: placing?.catalogId, measurements: true, lighting }),
    [project, issues, selectedId, placing, lighting],
  );

  return (
    <View style={styles.screen}>
      <Row style={styles.topBar}>
        <Button compact icon="←" label={ur ? 'واپس' : 'Back'} onPress={onBack} />
        <Text style={styles.title} numberOfLines={1}>{project.name}</Text>
        <Button compact icon="↶" label={t('undo', lang)} onPress={() => stepHistory(undo)} disabled={!history.past.length} />
        <Button compact icon="↷" label={t('redo', lang)} onPress={() => stepHistory(redo)} disabled={!history.future.length} />
        <Button compact icon="⌂" label={t('resetView', lang)} onPress={() => canvas.current?.resetCamera()} />
        <Button compact icon="▦" label={ur ? 'اوپر سے' : 'Top view'} onPress={() => canvas.current?.topView()} />
        <Button label={t('language', lang)} onPress={onToggleLang} />
      </Row>

      <View style={styles.canvas}>
        <DesignCanvas
          ref={canvas}
          shadows={!prefs.lite}
          state={viewState}
          onSelect={(id) => {
            setPlacing(null);
            setSelectedId(id);
          }}
          onDragStart={onDragStart}
          onMoveItem={onMoveItem}
          pins={pins}
        />
        <View
          accessibilityLiveRegion="polite"
          style={[styles.banner, banner.error ? styles.bannerError : shown.length ? styles.bannerWarn : styles.bannerOk]}
        >
          <Text style={styles.bannerIcon}>{banner.icon}</Text>
          <Text style={styles.bannerText}>{banner.text}</Text>
        </View>
      </View>

      <ScrollView style={{ maxHeight: '46%', flexGrow: 0 }} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheet}>
        {placing ? (
          <PlacingPanel lang={lang} placing={placing} onPlace={place} onCancel={() => setPlacing(null)} entryName={name(getEntry(placing.catalogId))} />
        ) : selected && selectedEntry ? (
          <View style={{ gap: 10 }}>
            <Row>
              <Text style={styles.h2}>
                {CATEGORY_ICON[selectedEntry.category]} {name(selectedEntry)}
              </Text>
              <Text style={styles.muted}>
                {Math.round(selectedEntry.width * 100)} × {Math.round(selectedEntry.depth * 100)} × {Math.round(selectedEntry.height * 100)} cm
              </Text>
            </Row>
            <Row>
              {/* Positive rotation turns counter-clockwise seen from above. */}
              <Button icon="⟲" label={lang === 'ur' ? 'بائیں 15°' : 'Left 15°'} onPress={() => updateSelected({ rotation: snapRotation(normalizeAngle(selected.rotation + Math.PI / 12)) })} />
              <Button icon="⟳" label={lang === 'ur' ? 'دائیں 15°' : 'Right 15°'} onPress={() => updateSelected({ rotation: snapRotation(normalizeAngle(selected.rotation - Math.PI / 12)) })} />
              <Button icon="↻" label="90°" onPress={() => updateSelected({ rotation: snapRotation(normalizeAngle(selected.rotation - Math.PI / 2)) })} />
              <Button kind="danger" icon="🗑" label={t('delete', lang)} onPress={removeSelected} />
              <Button label={t('done', lang)} onPress={() => setSelectedId(null)} />
            </Row>
            <Swatches
              title={t('finish', lang)}
              ids={rankFinishes(selectedEntry.finishes, prefs)}
              value={selected.finish}
              lang={lang}
              onPick={(id) => {
                updateSelected({ finish: id });
                onPrefs(recordPreference(prefs, { type: 'finish', finishId: id }));
              }}
            />
            {selectedEntry.fabrics ? (
              <Swatches
                title={t('fabric', lang)}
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
        ) : (
          <View style={{ gap: 10 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {prefs.simple && <Button label={more ? (ur ? 'سادہ' : 'Simple') : (ur ? 'مزید' : 'More')} onPress={() => {setMore(!more); setPanel('furniture');}} />}
              {tools.map((p) => (
                <Button key={p} kind={panel === p ? 'primary' : 'plain'} label={t(p, lang)} onPress={() => {
                  setPanel(p);
                  if (prefs.enabled) onPrefs({ ...prefs, tools: { ...prefs.tools, [p]: (prefs.tools?.[p] ?? 0) + 1 } });
                }} />
              ))}
              {!simple && RoomCapture && <Button icon="📷" label={ur?'تصویر سے ماڈل':'Match photo'} onPress={choosePhoto} />}
              {!simple && <Button icon="☀" label={ur ? ({morning:'صبح',day:'دن',dusk:'شام'})[lighting] : lighting}
                onPress={() => setLighting(lighting === 'day' ? 'dusk' : lighting === 'dusk' ? 'morning' : 'day')} />}
            </ScrollView>
            {panel === 'furniture' && <TextInput style={[styles.input,{width:'100%'}]} value={search} onChangeText={setSearch}
              accessibilityLabel={ur ? 'فرنیچر تلاش کریں' : 'Find furniture'}
              placeholder={ur ? 'فرنیچر تلاش کریں' : 'Search 100 designs by name, size or style'} />}
            {panel === 'furniture' ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {!entries.length && <Text style={styles.muted}>{ur ? 'کوئی نتیجہ نہیں' : 'No matches. Try a shorter name.'}</Text>}
                {entries.map((e) => (
                  <Button
                    key={e.id}
                    icon={CATEGORY_ICON[e.category]}
                    label={name(e)}
                    onPress={() => startPlacing(e.id)}
                    style={[styles.card, {borderBottomWidth: 4, borderBottomColor: getFinish(e.defaultFabric ?? e.defaultFinish).color}]}
                  />
                ))}
              </ScrollView>
            ) : panel === 'walls' ? (
              <Swatches title={t('walls', lang)} ids={rankFinishes(WALL_PAINTS, prefs)} value={project.wallPaint} lang={lang} onPick={(id) => { commit({ ...project, wallPaint: id }); onPrefs(recordPreference(prefs, { type: 'finish', finishId: id })); }} />
            ) : panel === 'floor' ? (
              <Swatches title={t('floor', lang)} ids={rankFinishes(FLOOR_FINISHES, prefs)} value={project.floorFinish} lang={lang} onPick={(id) => { commit({ ...project, floorFinish: id }); onPrefs(recordPreference(prefs, { type: 'finish', finishId: id })); }} />
            ) : panel === 'measure' ? (
              <MeasurePanel project={project} lang={lang} onApply={commit} />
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
          </View>
        )}
      </ScrollView>
    </View>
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
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.h2}>
        {t('add', lang)}: {entryName}
      </Text>
      <Text style={styles.muted}>💡 {t('suggestion', lang)} — {lang === 'ur' ? 'نیلے نشان والی جگہ چنیں' : 'pick one of the blue spots'}</Text>
      <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
        {placing.suggestions.map((s, i) => (
          <Button
            key={i}
            kind="primary"
            label={`${i + 1}. ${t(`reason_${s.reason.replace(/-/g, '_')}` as Parameters<typeof t>[0], lang)}`}
            onPress={() => onPlace(s)}
          />
        ))}
        <Button label={lang === 'ur' ? 'درمیان میں رکھیں' : 'Put in middle'} onPress={() => onPlace(null)} />
        <Button label={t('cancel', lang)} onPress={onCancel} />
      </ScrollView>
    </View>
  );
}

function Swatches({ title, ids, value, lang, onPick }: { title: string; ids: string[]; value: string; lang: Lang; onPick(id: string): void }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.muted}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {ids.map((id) => {
          const f = getFinish(id);
          const label = lang === 'ur' ? f.nameUr : f.name;
          const active = id === value;
          return (
            <View key={id} style={{ alignItems: 'center', width: 64 }}>
              <Button
                label={label}
                compact
                selected={active}
                icon={active ? '✓' : ' '}
                onPress={() => onPick(id)}
                style={[styles.swatch, { backgroundColor: f.color }, active && styles.swatchActive]}
              />
              <Text style={styles.swatchLabel} numberOfLines={2}>{label}</Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** Doors and windows: needed after a scan, which only finds the corners. */
function OpeningsPanel({ project, lang, onApply }: { project: Project; lang: Lang; onApply(p: Project): void }) {
  const walls = getWalls(project.room);
  const setRoom = (room: Project['room']) => onApply({ ...project, room });
  return (
    <View style={{ gap: 8 }}>
      {walls.map((w) => (
        <View key={w.index} style={{ gap: 6 }}>
          <Row>
            <Text style={styles.wallLabel}>
              {t('wall', lang)} {w.index + 1} · {(w.length * 100).toFixed(0)} cm
            </Text>
            <Button icon="🚪" label={`+ ${t('door', lang)}`} onPress={() => setRoom(addOpening(project.room, 'door', w.index))} />
            <Button icon="🪟" label={`+ ${t('window', lang)}`} onPress={() => setRoom(addOpening(project.room, 'window', w.index))} />
          </Row>
          {project.room.openings
            .filter((o) => o.wallIndex === w.index)
            .map((o) => (
              <Row key={o.id} style={{ paddingStart: 12 }}>
                <Text style={styles.wallLabel}>
                  {o.kind === 'door' ? '🚪' : '🪟'} {Math.round(o.width * 100)} cm · {Math.round(o.offset * 100)} cm {lang === 'ur' ? 'کونے سے' : 'from corner'}
                </Text>
                <Button compact icon="◀" label="-10 cm" onPress={() => setRoom(moveOpening(project.room, o.id, -0.1))} />
                <Button compact icon="▶" label="+10 cm" onPress={() => setRoom(moveOpening(project.room, o.id, 0.1))} />
                <Button compact icon="✕" label={t('delete', lang)} onPress={() => setRoom(removeOpening(project.room, o.id))} />
              </Row>
            ))}
        </View>
      ))}
    </View>
  );
}

function MeasurePanel({ project, lang, onApply }: { project: Project; lang: Lang; onApply(p: Project): void }) {
  const walls = getWalls(project.room);
  const [linked, setLinked] = useState(false);
  const ur = lang === 'ur';
  const linkLabel = ur ? 'دیواریں ساتھ بدلیں' : 'Resize linked walls';
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [height, setHeight] = useState(String(Math.round(project.room.height * 100)));
  const hint = (i: number) => {
    const kinds = project.room.openings.filter((o) => o.wallIndex === i).map((o) => (o.kind === 'door' ? '🚪' : '🪟'));
    return kinds.join(' ');
  };
  const apply = (i: number) => {
    const cm = Number(drafts[i]?.trim());
    if (!(cm > 30 && cm < 3000)) {
      Alert.alert(ur ? '۳۰ اور ۳۰۰۰ سینٹی میٹر کے درمیان لمبائی لکھیں' : 'Enter a length between 30 and 3000 cm');
      return;
    }
    const { room, items } = linked
      ? rescaleWall(project.room, project.items, i, cm / 100)
      : { room: editOneWall(project.room, i, cm / 100), items: project.items };
    if (!room || room.openings.some(o => o.offset + o.width > getWalls(room)[o.wallIndex].length + 1e-7)) {
      Alert.alert(ur ? 'لمبائی درست نہیں۔ دروازے، کھڑکیاں اور باقی دیواریں چیک کریں۔'
        : 'Cannot fit this length. Check the other walls, doors and windows.');
      return;
    }
    const save = () => {
      onApply({ ...project, room, items });
      setDrafts(d => ({ ...d, [i]: '' }));
    };
    if (!linked) return save();
    const changes = getWalls(room).filter(w => Math.abs(w.length - walls[w.index].length) > 1e-7)
      .map(w => t('wall', lang) + ' ' + (w.index + 1) + ' · ' +
        (walls[w.index].length * 100).toFixed(1) + ' → ' + (w.length * 100).toFixed(1) + ' cm');
    Alert.alert(linkLabel, changes.join('\n'), [
      { text: t('cancel', lang), style: 'cancel' },
      { text: ur ? 'محفوظ کریں' : 'Apply', onPress: save },
    ]);
  };
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.muted}>📏 {t('measureHint', lang)}</Text>
      <Row>
        <Text style={{flex:1}}>{linkLabel}</Text>
        <Switch accessibilityLabel={linkLabel} value={linked} onValueChange={setLinked} />
      </Row>
      {walls.map((w) => (
        <Row key={w.index}>
          <Text style={styles.wallLabel}>
            {t('wall', lang)} {w.index + 1} {hint(w.index)}
          </Text>
          <Text style={styles.wallLen}>{(w.length * 100).toFixed(0)} cm</Text>
          <TextInput
            accessibilityLabel={`${t('wall', lang)} ${w.index + 1} cm`}
            style={styles.input}
            keyboardType="numeric"
            placeholder="cm"
            value={drafts[w.index] ?? ''}
            onChangeText={(s) => setDrafts((d) => ({ ...d, [w.index]: s }))}
            onSubmitEditing={() => apply(w.index)}
          />
          <Button compact icon="✓" label={(ur ? 'محفوظ کریں ' : 'Apply length for ') + t('wall', lang) + ' ' + (w.index + 1)} onPress={() => apply(w.index)} />
        </Row>
      ))}
      <Row>
        <Text style={styles.wallLabel}>{t('height', lang)}</Text>
        <TextInput accessibilityLabel={t('height', lang)} style={styles.input} keyboardType="numeric" value={height} onChangeText={setHeight} />
        <Button
          compact icon="✓" label={ur ? 'اونچائی محفوظ کریں' : 'Apply ceiling height'}
          onPress={() => {
            const cm = parseFloat(height);
            if (cm > 180 && cm < 600) onApply({ ...project, room: setRoomHeight(project.room, cm / 100) });
          }}
        />
      </Row>
      <Text style={styles.muted}>⚠️ {t('checkWithTape', lang)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { paddingHorizontal: 8, paddingTop: 8, paddingBottom: 6, gap: 4, flexWrap: 'wrap' },
  title: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.ink, minWidth: 80 },
  canvas: { flex: 1, overflow: 'hidden' },
  banner: {
    position: 'absolute',
    left: 10,
    right: 10,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  bannerOk: { backgroundColor: '#e7f5ec', borderColor: '#b5dfc4' },
  bannerWarn: { backgroundColor: colors.warnBg, borderColor: '#f0d58a' },
  bannerError: { backgroundColor: colors.errorBg, borderColor: '#f2b8b3' },
  bannerIcon: { fontSize: 18 },
  bannerText: { flex: 1, fontSize: 14, color: colors.ink, fontWeight: '600' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 12,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  h2: { fontSize: 17, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 14, color: colors.muted },
  card: { minWidth: 120 },
  swatch: { width: 48, height: 48, borderRadius: 24 },
  swatchActive: { borderWidth: 3, borderColor: colors.info },
  swatchLabel: { fontSize: 11, color: colors.muted, textAlign: 'center' },
  wallLabel: { flex: 1, fontSize: 15, color: colors.ink },
  wallLen: { fontSize: 15, color: colors.muted, width: 70, textAlign: 'right' },
  input: {
    minHeight: 48,
    width: 80,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 10,
    fontSize: 16,
    color: colors.ink,
  },
});
