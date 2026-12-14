import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ArrowLeft, Check } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, IconButton } from '@/components/ui';
import {
  BasicsSection,
  BodySection,
  GoalsSection,
  ScheduleSection,
} from '@/features/profile/components/ProfileFormSections';
import {
  draftToInput,
  EMPTY_DRAFT,
  STEP_FIELDS,
  validateDraft,
  type DraftErrors,
  type ProfileDraft,
} from '@/features/profile/form';
import { useProfileUnits } from '@/features/profile/useProfileUnits';
import { saveProfile } from '@/repositories/profile';
import { haptics } from '@/services/haptics';
import { useProfileStore } from '@/stores/profile';
import { colors, radius, spacing } from '@/theme';

const STEPS = [
  { title: 'Bienvenido a RepTrack', subtitle: 'Empecemos por lo básico.' },
  { title: 'Tus medidas', subtitle: 'Puedes completarlas más tarde.' },
  { title: 'Tu entrenamiento', subtitle: 'Ajusta las recomendaciones a tu nivel.' },
  { title: 'Tu semana', subtitle: '¿Cuándo y con qué entrenas?' },
] as const;

const LAST = STEPS.length - 1;

export default function OnboardingScreen() {
  const db = useSQLiteContext();
  const refreshProfile = useProfileStore((s) => s.refresh);
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ProfileDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saving, setSaving] = useState(false);
  const { units, changeUnits } = useProfileUnits(setDraft);

  const onChange = (patch: Partial<ProfileDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    // Clear errors of edited fields as the user fixes them.
    setErrors((e) => {
      const next = { ...e };
      for (const key of Object.keys(patch)) delete next[key as keyof ProfileDraft];
      return next;
    });
  };

  const back = () => {
    if (step === 0) return false;
    setErrors({});
    setStep((s) => s - 1);
    return true;
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', back);
    return () => sub.remove();
  });

  const next = async () => {
    const stepErrors = validateDraft(draft, units, STEP_FIELDS[step]);
    if (Object.keys(stepErrors).length > 0) {
      haptics.warning();
      setErrors(stepErrors);
      return;
    }
    if (step < LAST) {
      setStep(step + 1);
      return;
    }

    setSaving(true);
    try {
      await saveProfile(db, draftToInput(draft, units));
      await refreshProfile(db);
      haptics.success();
      router.replace('/');
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : 'Inténtalo de nuevo.');
    }
  };

  const sectionProps = { draft, errors, units, onChange };
  const current = STEPS[step] ?? STEPS[0];

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <View style={[styles.top, { paddingTop: insets.top + spacing.lg }]}>
        <View style={styles.topRow}>
          {step > 0 ? (
            <IconButton icon={ArrowLeft} label="Paso anterior" onPress={back} variant="plain" />
          ) : (
            <View style={styles.iconSpacer} />
          )}
          <AppText variant="label" color="textMuted">
            Paso {step + 1} de {STEPS.length}
          </AppText>
          <View style={styles.iconSpacer} />
        </View>
        <View style={styles.progress} accessibilityRole="progressbar">
          {STEPS.map((_, i) => (
            <View key={i} style={[styles.segment, i <= step && styles.segmentOn]} />
          ))}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View key={step} entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)}>
          <View style={styles.heading}>
            <AppText variant="title" accessibilityRole="header">
              {current.title}
            </AppText>
            <AppText variant="body" color="textMuted">
              {current.subtitle}
            </AppText>
          </View>
          {step === 0 && <BasicsSection {...sectionProps} />}
          {step === 1 && <BodySection {...sectionProps} onUnitsChange={changeUnits} />}
          {step === 2 && <GoalsSection {...sectionProps} />}
          {step === 3 && <ScheduleSection {...sectionProps} />}
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Button
          label={step === LAST ? 'Empezar' : 'Continuar'}
          icon={step === LAST ? Check : undefined}
          size="lg"
          fullWidth
          loading={saving}
          onPress={next}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { paddingHorizontal: spacing.lg, gap: spacing.md },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconSpacer: { width: 48, height: 48 },
  progress: { flexDirection: 'row', gap: spacing.xs },
  segment: { flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: colors.surface3 },
  segmentOn: { backgroundColor: colors.accent },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  heading: { gap: spacing.xs, marginBottom: spacing.xl },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
});
