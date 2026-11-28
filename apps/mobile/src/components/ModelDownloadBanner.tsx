import * as React from 'react';
import { useSyncExternalStore } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Text } from '@/components/ui/text';
import {
  describeModelDownload,
  getModelDownloadState,
  subscribeModelDownload,
  type ModelDownloadState,
} from '@/lib/detector/model-download-status';
import { tr } from '@/lib/i18n';

/** The current detector download, shared by every screen. */
export function useModelDownload(): ModelDownloadState {
  return useSyncExternalStore(subscribeModelDownload, getModelDownloadState, getModelDownloadState);
}

/** Shows "Downloading V4 · 42% of 38 MB" with a progress bar while a new detector downloads; nothing otherwise. */
export function ModelDownloadBanner({ className = '' }: { className?: string }) {
  const download = useModelDownload();
  if (download.phase === 'idle') return null;
  const fraction = download.phase === 'downloading' ? download.fraction : 1;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={describeModelDownload(download)}
      accessibilityValue={fraction === null ? undefined : { min: 0, max: 100, now: Math.floor(fraction * 100) }}
      className={`rounded-2xl bg-primary/10 border border-primary/20 p-3.5 ${className}`}
    >
      <View className="flex-row items-center gap-2.5">
        <ActivityIndicator size="small" color="#19806d" />
        <Text className="flex-1 text-xs font-semibold text-primary">{describeModelDownload(download)}</Text>
      </View>
      <View className="h-1.5 rounded-full bg-primary/15 mt-2.5 overflow-hidden">
        {fraction !== null && (
          <View className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, fraction * 100)}%` }} />
        )}
      </View>
      <Text className="text-[11px] text-muted-foreground mt-2">
        {tr('Keep SnapPick open. Scans use the current detector until this finishes.')}
      </Text>
    </View>
  );
}
