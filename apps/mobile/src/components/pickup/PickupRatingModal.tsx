import * as React from 'react';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  TextInput,
  View,
} from 'react-native';
import { Star, X, CheckCircle2 } from 'lucide-react-native';

import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { supabase } from '@/lib/supabase';
import { msg, tr } from '@/lib/i18n';

type PickupRatingModalProps = {
  visible: boolean;
  requestId: string | null;
  onClose: () => void;
  onSuccess: () => void;
};

const RATING_LABELS: Record<number, string> = {
  1: msg('Poor pickup'),
  2: msg('Needs improvement'),
  3: msg('Satisfactory'),
  4: msg('Great service'),
  5: msg('Exceptional collector!'),
};

export function PickupRatingModal({
  visible,
  requestId,
  onClose,
  onSuccess,
}: PickupRatingModalProps) {
  const [rating, setRating] = useState<number>(0);
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  if (!visible || !requestId) return null;

  async function handleSubmit() {
    if (!requestId || rating < 1) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.rpc('rate_and_confirm_pickup', {
        p_request_id: requestId,
        p_rating: rating,
        p_feedback_note: note.trim() || null,
      });

      if (error) {
        Alert.alert(tr('Could not submit rating'), error.message);
        return;
      }

      setRating(0);
      setNote('');
      onSuccess();
      onClose();
    } catch (err) {
      Alert.alert(
        tr('Submission error'),
        err instanceof Error ? err.message : tr('Please check connection and retry.')
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        className="flex-1 bg-black/70 items-center justify-center p-5"
        onPress={onClose}
      >
        <Pressable
          className="w-full max-w-sm rounded-3xl bg-card border border-border/80 overflow-hidden shadow-2xl p-5"
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <View className="flex-row items-center justify-between pb-3 border-b border-border/40">
            <View className="flex-row items-center gap-2">
              <View className="h-8 w-8 rounded-xl bg-primary/10 items-center justify-center">
                <CheckCircle2 size={16} color="#19806d" />
              </View>
              <View>
                <Text className="text-base font-bold text-foreground">
                  {tr('Rate Experience')}
                </Text>
              </View>
            </View>
            <AnimatedPressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={tr('Close rating dialog')}
              className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-secondary/80"
            >
              <X size={16} color="#5b7072" />
            </AnimatedPressable>
          </View>

          {/* Star Selection */}
          <View className="items-center py-6">
            <View className="flex-row gap-2.5 mb-2">
              {[1, 2, 3, 4, 5].map((starValue) => {
                const filled = starValue <= rating;
                return (
                  <AnimatedPressable
                    key={starValue}
                    onPress={() => setRating(starValue)}
                    className="min-w-[48px] min-h-[48px] items-center justify-center p-1"
                  >
                    <Star
                      size={32}
                      color={filled ? '#f59e0b' : '#d1d5db'}
                      fill={filled ? '#f59e0b' : 'transparent'}
                    />
                  </AnimatedPressable>
                );
              })}
            </View>
            <Text className="text-xs font-semibold text-primary mt-1">
              {tr(rating > 0 ? RATING_LABELS[rating] : msg('Tap a star to rate'))}
            </Text>
          </View>

          {/* Feedback Note Input */}
          <View className="mb-5">
            <Text className="text-xs font-bold text-foreground mb-1.5">
              {tr('Note (Optional)')}
            </Text>
            <TextInput
              placeholder={tr('Share brief feedback for the collector...')}
              placeholderTextColor="#9ca3af"
              value={note}
              onChangeText={setNote}
              maxLength={200}
              className="w-full h-16 rounded-2xl bg-secondary/30 border border-border/60 p-3 text-sm text-foreground text-start"
              multiline
            />
          </View>

          {/* Confirm Button */}
          <Button
            disabled={submitting || rating < 1}
            onPress={() => void handleSubmit()}
            className="w-full h-12 rounded-2xl bg-primary flex-row items-center justify-center gap-2"
          >
            {submitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Star size={18} color="#ffffff" fill="#ffffff" />
                <Text className="text-base font-bold text-white">
                  {tr('Submit Rating')}
                </Text>
              </>
            )}
          </Button>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

