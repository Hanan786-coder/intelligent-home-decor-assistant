import { useState } from 'react';
import { Alert, Switch, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  addOpening,
  getWalls,
  moveOpening,
  removeOpening,
  editOneWall,
  rescaleWall,
  setRoomHeight,
  t,
  type Lang,
  type Project,
} from '@decor/scene';
import { Button, Field, Icon, Row, colors, common } from './ui';

type Props = { project: Project; lang: Lang; onApply(p: Project): void };
type Room = Project['room'];
const cm = (n: number) => Math.round(n * 100) + ' cm';

export function openingConflict(room: Room) {
  return room.openings.find((a, i) =>
    room.openings.some(
      (b, j) =>
        i < j &&
        a.wallIndex === b.wallIndex &&
        Math.min(a.offset + a.width, b.offset + b.width) - Math.max(a.offset, b.offset) > 0.001 &&
        Math.min(a.sill + a.height, b.sill + b.height) - Math.max(a.sill, b.sill) > 0.001,
    ),
  )?.wallIndex;
}

export function OpeningsPanel({ project, lang, onApply }: Props) {
  const { room } = project;
  const walls = getWalls(room);
  const [index, setIndex] = useState(() => openingConflict(room) ?? 0);
  const wall = walls[index] ?? walls[0];
  const ur = lang === 'ur';
  const save = (next: Room) => {
    if (next === room) return Alert.alert(ur ? 'دیوار بہت چھوٹی ہے۔' : 'This wall is too short for an opening.');
    onApply({ ...project, room: next });
  };
  const list = room.openings.filter((o) => o.wallIndex === wall.index);
  const select = (delta: number) => setIndex((wall.index + delta + walls.length) % walls.length);
  return (
    <View style={{ gap: 10 }}>
      <Row>
        <Button
          compact
          icon={ur ? 'next' : 'prev'}
          label={ur ? 'پچھلی دیوار' : 'Previous wall'}
          onPress={() => select(-1)}
        />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={common.heading}>
            {t('wall', lang)} {wall.index + 1} / {walls.length}
          </Text>
          <Text style={common.muted}>{cm(wall.length)}</Text>
        </View>
        <Button compact icon={ur ? 'prev' : 'next'} label={ur ? 'اگلی دیوار' : 'Next wall'} onPress={() => select(1)} />
      </Row>
      <Row style={common.pair}>
        {(['door', 'window'] as const).map((kind) => (
          <Button
            key={kind}
            style={common.grow}
            kind="tint"
            icon={kind === 'door' ? 'openings' : 'window'}
            label={'+ ' + t(kind, lang)}
            onPress={() => save(addOpening(room, kind, wall.index))}
          />
        ))}
      </Row>
      {!list.length && (
        <Text style={common.muted}>
          {ur ? 'اس دیوار پر دروازہ یا کھڑکی نہیں ہے۔' : 'No doors or windows on this wall.'}
        </Text>
      )}
      {list.map((o) => (
        <Row key={o.id} style={styles.line}>
          <View style={common.grow}>
            <Text style={common.label}>
              {t(o.kind, lang)} · {cm(o.width)}
            </Text>
            <Text style={common.muted}>
              {cm(o.offset)} {ur ? 'کونے سے' : 'from corner'}
            </Text>
          </View>
          <Button
            compact
            icon={ur ? 'next' : 'prev'}
            label={t(o.kind, lang) + ' −10 cm'}
            disabled={o.offset <= 0.001}
            onPress={() => save(moveOpening(room, o.id, -0.1))}
          />
          <Button
            compact
            icon={ur ? 'prev' : 'next'}
            label={t(o.kind, lang) + ' +10 cm'}
            disabled={o.offset + o.width >= wall.length - 0.001}
            onPress={() => save(moveOpening(room, o.id, 0.1))}
          />
          <Button
            compact
            icon="trash"
            label={t('delete', lang) + ' ' + t(o.kind, lang)}
            kind="danger"
            onPress={() => save(removeOpening(room, o.id))}
          />
        </Row>
      ))}
      {!!list.length && (
        <Text style={common.muted}>
          {ur ? 'ہر تیر ۱۰ سینٹی میٹر حرکت دیتا ہے۔' : 'Each arrow moves the opening by 10 cm.'}
        </Text>
      )}
    </View>
  );
}

/** -1 denotes the ceiling. Only the active dimension needs a keyboard. */
export function MeasurePanel({
  project,
  lang,
  onApply,
  editing,
  setEditing,
}: Props & { editing: number | null; setEditing(i: number | null): void }) {
  const walls = getWalls(project.room);
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState(false);
  const ur = lang === 'ur';
  const label = (i: number) =>
    i === -1 ? (ur ? 'چھت کی اونچائی' : 'Ceiling height') : t('wall', lang) + ' ' + (i + 1);
  const [linked, setLinked] = useState(false);
  const linkLabel = ur ? 'دیواریں ساتھ بدلیں' : 'Resize linked walls';
  const finish = () => {
    Keyboard.dismiss();
    setEditing(null);
  };
  if (editing !== null) {
    const ceiling = editing === -1;
    const apply = () => {
      const value = Number(draft);
      if (!(ceiling ? value >= 200 && value <= 600 : value > 30 && value < 3000)) return setInvalid(true);
      if (ceiling) onApply({ ...project, room: setRoomHeight(project.room, value / 100) });
      else {
        const i = editing;
        const { room, items } = linked
          ? rescaleWall(project.room, project.items, i, value / 100)
          : { room: editOneWall(project.room, i, value / 100), items: project.items };
        if (!room || room.openings.some((o) => o.offset + o.width > getWalls(room)[o.wallIndex].length + 1e-7)) {
          Alert.alert(
            ur
              ? 'لمبائی درست نہیں۔ دروازے، کھڑکیاں اور باقی دیواریں چیک کریں۔'
              : 'Cannot fit this length. Check the other walls, doors and windows.',
          );
          return;
        }
        const save = () => {
          onApply({ ...project, room, items });
          finish();
        };
        if (!linked) return save();
        const changes = getWalls(room)
          .filter((w) => Math.abs(w.length - walls[w.index].length) > 1e-7)
          .map(
            (w) =>
              t('wall', lang) +
              ' ' +
              (w.index + 1) +
              ' · ' +
              (walls[w.index].length * 100).toFixed(1) +
              ' → ' +
              (w.length * 100).toFixed(1) +
              ' cm',
          );
        Alert.alert(linkLabel, changes.join('\n'), [
          { text: t('cancel', lang), style: 'cancel' },
          { text: ur ? 'محفوظ کریں' : 'Apply', onPress: save },
        ]);
        return;
      }
      finish();
    };
    return (
      <View style={{ gap: 12 }}>
        <Field
          autoFocus
          selectTextOnFocus
          label={label(editing) + ' (cm)'}
          value={draft}
          keyboardType="decimal-pad"
          onChangeText={(s) => {
            setDraft(s);
            setInvalid(false);
          }}
          onSubmitEditing={apply}
          error={
            invalid
              ? ceiling
                ? '200–600 cm'
                : ur
                  ? '۳۰ سے زیادہ اور ۳۰۰۰ سے کم'
                  : 'Enter more than 30 and less than 3000 cm'
              : undefined
          }
        />
        {!ceiling && (
          <Row>
            <Text style={[common.label, common.grow]}>{linkLabel}</Text>
            <Switch
              accessibilityLabel={linkLabel}
              trackColor={{ true: colors.accent }}
              value={linked}
              onValueChange={setLinked}
            />
          </Row>
        )}
        <Row style={common.pair}>
          <Button label={t('cancel', lang)} style={common.grow} onPress={finish} />
          <Button label={ur ? 'لاگو کریں' : 'Apply'} style={common.grow} kind="primary" onPress={apply} />
        </Row>
      </View>
    );
  }
  return (
    <View>
      <Text style={[common.muted, { marginBottom: 8 }]}>
        {ur ? 'پیمائش بدلنے کے لیے قطار دبائیں۔' : 'Tap a measurement to resize the room.'}
      </Text>
      {[{ index: -1, length: project.room.height }, ...walls].map((w) => (
        <Pressable
          key={w.index}
          accessibilityRole="button"
          accessibilityLabel={label(w.index) + ', ' + cm(w.length)}
          style={({ pressed }) => [styles.line, pressed && { backgroundColor: colors.tint }]}
          onPress={() => {
            setDraft(String(Math.round(w.length * 100)));
            setInvalid(false);
            setEditing(w.index);
          }}
        >
          <Text style={[common.label, common.grow]}>{label(w.index)}</Text>
          {project.room.openings
            .filter((o) => o.wallIndex === w.index)
            .slice(0, 2)
            .map((o) => (
              <Icon key={o.id} size={16} name={o.kind === 'door' ? 'openings' : 'window'} color={colors.muted} />
            ))}
          <Text style={{ fontSize: 16, color: colors.accent, fontWeight: '700' }}>{cm(w.length)}</Text>
          <Icon name="edit" size={18} color={colors.accent} />
        </Pressable>
      ))}
      <Text style={[common.muted, { marginTop: 10 }]}>{t('checkWithTape', lang)}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 50,
    paddingVertical: 6,
    borderTopColor: colors.line,
    borderTopWidth: 1,
  },
});
