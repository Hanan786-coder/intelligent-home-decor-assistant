import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Share, StyleSheet, Text, View } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as IntentLauncher from 'expo-intent-launcher';
import {
  arModelUrl,
  encodeProject,
  findEntry,
  isPublicHttps,
  sceneViewerUrl,
  shareLink,
  t,
  type Lang,
  type PinComment,
  type Project,
} from '@decor/scene';
import { listComments, pushProject, setShareEnabled } from '@decor/cloud';
import { carpenterSheetHtml } from '@decor/render3d';
import { WEB_URL, db, sharingClient } from './cloud';
import { Button, Row, colors } from './ui';

interface Props {
  project: Project;
  lang: Lang;
  /** Save cloud info (id, share token) onto the project. */
  onCloud(cloud: Project['cloud']): void;
  comments: PinComment[];
  onComments(c: PinComment[]): void;
  onFocusComment(c: PinComment): void;
}

/**
 * Sharing with clients and carpenters: share link (on/off), clients'
 * pinned comments, the carpenter sheet PDF and the AR preview.
 */
export function SharePanel({ project, lang, onCloud, comments, onComments, onFocusComment }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      Alert.alert(label, e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const refresh = () =>
    run(t('refresh', lang), async () => {
      if (db && project.cloud) onComments(await listComments(db, project.cloud.id));
    });

  useEffect(() => {
    if (db && project.cloud) refresh();
    // Only when the panel opens or the project is first shared.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.cloud?.id]);

  const share = () =>
    run(t('share', lang), async () => {
      if (!isPublicHttps(WEB_URL)) throw Error(t('arNeedsSite', lang));
      const client = await sharingClient();
      let cloud = await pushProject(client, project);
      onCloud(cloud);
      if (!cloud.shareEnabled) {
        const shareToken = await setShareEnabled(client, cloud.id, true);
        cloud = { ...cloud, shareToken, shareEnabled: true };
        onCloud(cloud);
      }
      const link = shareLink(WEB_URL, { token: cloud.shareToken });
      await Share.share({ message: `${project.name}\n${link}` });
    });

  const shareCopy = () =>
    run(t('share', lang), async () => {
      if (!isPublicHttps(WEB_URL)) throw Error(t('arNeedsSite', lang));
      const link = shareLink(WEB_URL, { encoded: encodeProject(project) });
      await Share.share({ message: project.name + '\n' + link });
    });

  const toggleShare = () =>
    run(t('share', lang), async () => {
      if (!db || !project.cloud) return;
      const enabled = !project.cloud.shareEnabled;
      const shareToken = await setShareEnabled(db, project.cloud.id, enabled);
      onCloud({ ...project.cloud, shareToken, shareEnabled: enabled });
    });

  const sheet = () =>
    run(t('carpenterSheet', lang), async () => {
      // Android's WebView shapes Urdu text correctly when printing to PDF.
      const { uri } = await Print.printToFileAsync({ html: carpenterSheetHtml(project), width: 595, height: 842 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: t('carpenterSheet', lang) });
      }
    });

  const ar = () =>
    run(t('arPreview', lang), async () => {
      if (!isPublicHttps(WEB_URL)) {
        Alert.alert(t('arPreview', lang), t('arNeedsSite', lang));
        return;
      }
      // The designer's own preview carries the design in the model link, so it
      // works even when the share link is turned off.
      const model = arModelUrl(WEB_URL, { encoded: encodeProject(project) });
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: sceneViewerUrl(model, project.name),
        packageName: 'com.google.ar.core',
      });
    });

  const itemName = (id: string | null) => {
    if (!id) return lang === 'ur' ? 'کمرہ' : 'Room';
    const it = project.items.find((i) => i.id === id);
    const e = it ? findEntry(it.catalogId) : undefined;
    return e ? (lang === 'ur' ? e.nameUr : e.name) : '?';
  };

  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 8 }}>
        <Button kind="primary" icon="share" disabled={!!busy} label={t('share', lang)} onPress={share} />
        {!db && (
          <Button disabled={!!busy} label={lang === 'ur' ? 'آف لائن نقل (تبصرے موصول نہیں ہوں گے)' : 'Share offline copy (no comment sync)'} onPress={shareCopy} />
        )}
        {db && project.cloud ? (
          <Button
            icon="lock"
            disabled={!!busy}
            label={t(project.cloud.shareEnabled ? 'shareOff' : 'shareOn', lang)}
            onPress={toggleShare}
          />
        ) : null}
        <Button icon="pdf" disabled={!!busy} label={t('carpenterSheet', lang)} onPress={sheet} />
        <Button icon="cube" disabled={!!busy} label={t('arPreview', lang)} onPress={ar} />
      </View>
      {busy ? (
        <Row>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.muted}>{busy}…</Text>
        </Row>
      ) : null}
      {!db ? (
        <Text style={styles.muted}>
          {lang === 'ur'
            ? 'تبصرے حاصل کرنے کے لیے شیئر کریں۔ ڈیزائن ویور پر اپ لوڈ ہو گا۔'
            : 'Share uploads this design to the viewer so you can receive comments.'}
        </Text>
      ) : project.cloud ? (
        <View style={{ gap: 6 }}>
          <Row>
            <Text style={styles.h3}>
              {t('comments', lang)} ({comments.length})
            </Text>
            <Button compact icon="reset" disabled={!!busy} label={t('refresh', lang)} onPress={refresh} />
          </Row>
          {comments.length === 0 ? <Text style={styles.muted}>{t('noComments', lang)}</Text> : null}
          {comments.map((c, i) => (
            <View key={c.id} style={{ gap: 4 }}>
              <Button
                label={`${i + 1}. ${c.author} · ${itemName(c.itemId)}: ${c.text}`}
                onPress={() => onFocusComment(c)}
                style={styles.comment}
              />
              <Button
                kind="danger"
                label={lang === 'ur' ? 'تبصرہ حذف کریں' : 'Delete comment'}
                onPress={() =>
                  Alert.alert(t('delete', lang), c.text, [
                    { text: t('cancel', lang), style: 'cancel' },
                    {
                      text: t('delete', lang),
                      style: 'destructive',
                      onPress: () =>
                        run(t('delete', lang), async () => {
                          if (!db || !project.cloud) return;
                          const { error } = await db
                            .from('comments')
                            .delete()
                            .eq('project_id', project.cloud.id)
                            .eq('id', c.id)
                            .select('id')
                            .single();
                          if (error) throw error;
                          onComments(comments.filter((item) => item.id !== c.id));
                        }),
                    },
                  ])
                }
              />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  muted: { fontSize: 14, color: colors.muted },
  h3: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.ink },
  comment: { justifyContent: 'flex-start' },
});
