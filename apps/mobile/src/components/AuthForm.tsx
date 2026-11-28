import * as React from 'react';
import { useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { Image } from 'expo-image';
import { AlertCircle, CheckCircle2, Mail, Lock } from 'lucide-react-native';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/providers/AuthProvider';
import { tr } from '@/lib/i18n';

type AuthFormProps = { mode: 'sign-in' | 'sign-up' };

export function AuthForm({ mode }: AuthFormProps) {
  const { signIn, signInWithGoogle, signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const isSignIn = mode === 'sign-in';

  // Clear errors and notices when switching between Sign In and Sign Up
  const [prevMode, setPrevMode] = useState(mode);
  if (prevMode !== mode) {
    setPrevMode(mode);
    setError(null);
    setNotice(null);
  }

  async function submit() {
    Keyboard.dismiss();
    setError(null);
    setNotice(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setError(tr('Enter a valid email address.'));
      return;
    }
    if (password.length < 6) {
      setError(tr('Use a password with at least 6 characters.'));
      return;
    }
    setBusy(true);
    try {
      if (isSignIn) {
        await signIn(trimmedEmail, password);
      } else {
        const result = await signUp(trimmedEmail, password);
        if (result.needsEmailConfirmation) {
          setNotice(tr('Account created! Please check your email to confirm.'));
        }
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : tr('Authentication failed. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function submitGoogle() {
    Keyboard.dismiss();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (googleError) {
      setError(googleError instanceof Error ? googleError.message : tr('Google sign-in failed. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
      <KeyboardAvoidingView
                className="flex-1"
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
            className="px-6 py-8"
            keyboardShouldPersistTaps="handled"
          >
            {/* Brand Header */}
            <View className="items-center mb-7">
              <Image
                source={require('../../assets/images/logo.png')}
                style={{ width: 72, height: 72, marginBottom: 20 }}
                contentFit="contain"
                accessibilityLabel={tr('SnapPick Logo')}
              />
              <Text className="text-3xl font-black tracking-tight text-foreground text-center">
                {isSignIn ? tr('Welcome Back') : tr('Get Started')}
              </Text>
            </View>

            {/* Card Form */}
            <Card className="border-border/70 bg-card shadow-sm p-6 rounded-3xl">
              <CardContent className="p-0">
                {error && (
                  <View className="flex-row items-center gap-2.5 rounded-2xl bg-destructive/10 border border-destructive/20 p-3.5 mb-4">
                    <AlertCircle size={18} color="#b42318" />
                    <Text className="flex-1 text-xs font-semibold text-destructive leading-tight">
                      {error}
                    </Text>
                  </View>
                )}

                {notice && (
                  <View className="flex-row items-center gap-2.5 rounded-2xl bg-primary/10 border border-primary/20 p-3.5 mb-4">
                    <CheckCircle2 size={18} color="#19806d" />
                    <Text className="flex-1 text-xs font-semibold text-primary leading-tight">
                      {notice}
                    </Text>
                  </View>
                )}

                {/* Form Fields */}
                <View className="gap-3">
                  {/* Email Field */}
                  <View className="relative justify-center">
                    <Input
                      accessibilityLabel={tr('Email')}
                      autoCapitalize="none"
                      autoComplete="email"
                      keyboardType="email-address"
                      onChangeText={setEmail}
                      placeholder={tr('Email address')}
                      value={email}
                      className="pl-11 h-12 rounded-2xl bg-secondary/40 border-border/60"
                    />
                    <View className="absolute left-3.5">
                      <Mail size={18} color="#5b7072" />
                    </View>
                  </View>

                  {/* Password Field */}
                  <View className="relative justify-center">
                    <Input
                      accessibilityLabel={tr('Password')}
                      autoCapitalize="none"
                      autoComplete={isSignIn ? 'current-password' : 'new-password'}
                      onChangeText={setPassword}
                      placeholder={tr('Password (6+ chars)')}
                      secureTextEntry
                      value={password}
                      className="pl-11 h-12 rounded-2xl bg-secondary/40 border-border/60"
                    />
                    <View className="absolute left-3.5">
                      <Lock size={18} color="#5b7072" />
                    </View>
                  </View>
                </View>

                {/* Submit Button */}
                <Button
                  disabled={busy}
                  onPress={() => void submit()}
                  className="w-full h-12 rounded-2xl bg-primary shadow-sm mt-4"
                >
                  {busy ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <Text className="text-base font-bold text-white">
                      {isSignIn ? tr('Sign In') : tr('Get Started')}
                    </Text>
                  )}
                </Button>

                {/* Divider */}
                <View className="flex-row items-center gap-3 my-3">
                  <Separator className="flex-1" />
                  <Text className="text-[11px] font-bold text-muted-foreground uppercase">{tr('or')}</Text>
                  <Separator className="flex-1" />
                </View>

                {/* Google Button */}
                <Button
                  disabled={busy}
                  variant="outline"
                  onPress={() => void submitGoogle()}
                  className="w-full h-12 rounded-2xl bg-card border-border/80"
                >
                  {busy ? (
                    <ActivityIndicator color="#183e48" />
                  ) : (
                    <Text className="text-base font-bold text-foreground">
                      {tr('Continue with Google')}
                    </Text>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Toggle Mode Link with Accessible Touch Target */}
            <View className="mt-6 flex-row justify-center items-center">
              <Text className="text-sm text-muted-foreground">
                {isSignIn ? tr("Don't have an account? ") : tr('Already registered? ')}
              </Text>
              <Link href={isSignIn ? '/(auth)/sign-up' : '/(auth)/sign-in'} asChild>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={isSignIn ? tr('Sign up') : tr('Sign in')}
                  activeOpacity={0.7}
                  className="min-h-[48px] justify-center px-1.5 py-2"
                >
                  <Text className="text-sm font-bold text-primary">
                    {isSignIn ? tr('Sign up') : tr('Sign in')}
                  </Text>
                </TouchableOpacity>
              </Link>
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
