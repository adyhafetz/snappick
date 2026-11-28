import * as React from 'react';
import { Modal, Pressable, View } from 'react-native';

import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { Text } from '@/components/ui/text';
import type { ChecklistReason } from '@/lib/pickup/checklist';
import { msg, tr } from '@/lib/i18n';

// A dialog of our own: Android alerts show at most three buttons, so a fourth choice silently disappeared.
const REASONS: { id: ChecklistReason; label: string }[] = [
  { id: 'missing', label: msg('Items Missing') },
  { id: 'unsafe', label: msg('Dirty or Unsafe') },
  { id: 'access_issue', label: msg("Couldn't Reach the Place") },
];

export function UnableToCollectModal(props: { visible: boolean; onClose: () => void; onChoose: (reason: ChecklistReason) => void }) {
  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onClose}>
      <Pressable className="flex-1 bg-black/70 items-center justify-center p-5" onPress={props.onClose}>
        <Pressable className="w-full max-w-sm rounded-3xl bg-card border border-border/80 p-5" onPress={(e) => e.stopPropagation()}>
          <Text className="text-base font-bold text-foreground">{tr("Couldn't collect this pickup?")}</Text>
          <Text className="mt-1 mb-4 text-xs text-muted-foreground leading-5">
            {tr('Add a proof photo first. Then tell us why, and the requester can ask for another collector.')}
          </Text>
          <View className="gap-2">
            {REASONS.map((reason) => (
              <AnimatedPressable
                key={reason.id}
                accessibilityRole="button"
                onPress={() => props.onChoose(reason.id)}
                className="min-h-[48px] items-center justify-center rounded-2xl border border-border bg-secondary/60 px-4"
              >
                <Text className="text-sm font-bold text-foreground">{tr(reason.label)}</Text>
              </AnimatedPressable>
            ))}
            <AnimatedPressable accessibilityRole="button" onPress={props.onClose} className="min-h-[44px] items-center justify-center">
              <Text className="text-sm font-bold text-muted-foreground">{tr('Cancel')}</Text>
            </AnimatedPressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
