import * as React from 'react';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import { Camera, ShieldCheck, EyeOff, Lock, AlertCircle, Cloud, Smartphone } from 'lucide-react-native';

import { LoadingScreen } from '@/components/LoadingScreen';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { CONSENT_VERSION, hasImageStorageConsent } from '@/lib/consent';
import { useAuth } from '@/providers/AuthProvider';
import { tr } from '@/lib/i18n';

export default function ImageStorageConsentScreen() {
  const { profile, profileLoading, profileError, updateProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (profileLoading) return <LoadingScreen message={tr('Loading profile...')} />;
  if (hasImageStorageConsent(profile)) return <Redirect href="/(consent)/safety" />;

  async function chooseStorageConsent(enabled: boolean) {
    setBusy(true);
    setMessage(null);
    try {
      await updateProfile({
        image_storage_consent: enabled,
        image_storage_consent_at: enabled ? new Date().toISOString() : null,
        image_storage_consent_version: CONSENT_VERSION,
      });
      router.replace('/(consent)/safety');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : tr('Could not save choice. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between' }}
        className="px-6 py-6"
      >
        <View>
          {/* Step indicator */}
          <View className="flex-row items-center gap-2 mb-8">
            <View className="h-1.5 flex-1 rounded-full bg-primary" />
            <View className="h-1.5 flex-1 rounded-full bg-border" />
          </View>

          {/* Icon Badge */}
          <View className="h-16 w-16 rounded-3xl bg-primary/10 border border-primary/20 items-center justify-center mb-5">
            <Camera size={30} color="#19806d" />
          </View>

          <Text className="text-3xl font-black tracking-tight text-foreground leading-tight">
            {tr('Photo Backup')}
          </Text>
          <Text className="text-sm text-muted-foreground mt-2 leading-relaxed">
            {tr('Choose how your waste photos are stored.')}
          </Text>

          {/* Visual Guarantee Chips */}
          <View className="mt-6 space-y-3">
            <Card className="p-4 rounded-2xl border-border/70 bg-card flex-row items-center gap-3.5 shadow-sm">
              <View className="h-10 w-10 rounded-xl bg-primary/10 items-center justify-center">
                <Lock size={18} color="#19806d" />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-foreground">{tr('Kept private')}</Text>
                <Text className="text-xs text-muted-foreground mt-0.5">{tr('Photos upload only if AI Model Training is also on. Only you and SnapPick admins can see them.')}</Text>
              </View>
            </Card>

            <Card className="p-4 rounded-2xl border-border/70 bg-card flex-row items-center gap-3.5 shadow-sm mt-3">
              <View className="h-10 w-10 rounded-xl bg-amber-500/10 items-center justify-center">
                <EyeOff size={18} color="#b45309" />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-foreground">{tr('Hidden details removed')}</Text>
                <Text className="text-xs text-muted-foreground mt-0.5">{tr('Location and other hidden photo data are removed before upload')}</Text>
              </View>
            </Card>

            <Card className="p-4 rounded-2xl border-border/70 bg-card flex-row items-center gap-3.5 shadow-sm mt-3">
              <View className="h-10 w-10 rounded-xl bg-blue-500/10 items-center justify-center">
                <ShieldCheck size={18} color="#2563eb" />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-foreground">{tr('You control training')}</Text>
                <Text className="text-xs text-muted-foreground mt-0.5">{tr('Opt-in or opt-out anytime in settings')}</Text>
              </View>
            </Card>
          </View>
        </View>

        <View className="pt-6">
          {(profileError || message) && (
            <View className="mb-4 flex-row items-center gap-2 rounded-2xl bg-destructive/10 border border-destructive/20 p-3.5">
              <AlertCircle size={16} color="#b42318" />
              <Text className="text-xs text-destructive flex-1 font-medium">
                {message || profileError}
              </Text>
            </View>
          )}

          <Button
            disabled={busy}
            onPress={() => void chooseStorageConsent(true)}
            className="w-full h-12 rounded-2xl bg-primary shadow-sm flex-row items-center justify-center gap-2"
          >
            {busy ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Cloud size={18} color="#ffffff" />
                <Text className="text-base font-bold text-white">{tr('Turn On Photo Backup')}</Text>
              </>
            )}
          </Button>

          <Button
            variant="ghost"
            disabled={busy}
            onPress={() => void chooseStorageConsent(false)}
            className="w-full h-11 rounded-2xl mt-2 flex-row items-center justify-center gap-2"
          >
            <Smartphone size={16} color="#5b7072" />
            <Text className="text-sm font-semibold text-muted-foreground">{tr('Keep Photos on My Phone')}</Text>
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
