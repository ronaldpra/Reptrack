import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, IconButton, Screen } from '@/components/ui';
import {
  BasicsSection,
  BodySection,
  GoalsSection,
  ScheduleSection,
} from '@/features/profile/components/ProfileFormSections';
import {
  draftFromProfile,
  draftToInput,
  EMPTY_DRAFT,
  validateDraft,
  type DraftErrors,
  type ProfileDraft,
} from '@/features/profile/form';
import { useProfileUnits } from '@/features/profile/useProfileUnits';
import { syncGamification } from '@/repositories/gamification';
import { saveProfile } from '@/repositories/profile';
import { haptics } from '@/services/haptics';
import { usePreferences } from '@/stores/preferences';
import { useProfileStore } from '@/stores/profile';
import { colors, spacing } from '@/theme';

export default function EditProfileScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const profile = useProfileStore((s) => s.profile);
  const refreshProfile = useProfileStore((s) => s.refresh);

  const [draft, setDraft] = useState<ProfileDraft>(() => {
    const { weightUnit, lengthUnit } = usePreferences.getState();
    return profile
      ? draftFromProfile(profile, { weight: weightUnit, length: lengthUnit })
      : EMPTY_DRAFT;
  });
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saving, setSaving] = useState(false);
  const { units, changeUnits } = useProfileUnits(setDraft);

  const onChange = (patch: Partial<ProfileDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setErrors((e) => {
      const next = { ...e };
      for (const key of Object.keys(patch)) delete next[key as keyof ProfileDraft];
      return next;
    });
  };

  const save = async () => {
    const all = validateDraft(draft, units);
    if (Object.keys(all).length > 0) {
      haptics.warning();
      setErrors(all);
      return;
    }
    setSaving(true);
    try {
      const input = draftToInput(draft, units);
      // Only log a new weigh-in when the value actually changed (avoids duplicating history).
      const weightChanged =
        input.bodyWeightKg !== null &&
        (profile?.bodyWeightKg === null ||
          profile?.bodyWeightKg === undefined ||
          Math.abs(input.bodyWeightKg - profile.bodyWeightKg) >= 0.05);
      await saveProfile(db, { ...input, bodyWeightKg: weightChanged ? input.bodyWeightKg : null });
      // Sex and body weight affect rank thresholds.
      await syncGamification(db).catch(() => {});
      await refreshProfile(db);
      haptics.success();
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : 'Inténtalo de nuevo.');
    }
  };

  const sectionProps = { draft, errors, units, onChange };
  const hasErrors = Object.keys(errors).length > 0;

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <Screen
        title="Editar perfil"
        headerRight={
          <IconButton icon={X} label="Cerrar sin guardar" onPress={() => router.back()} />
        }
      >
        <BasicsSection {...sectionProps} />
        <BodySection {...sectionProps} onUnitsChange={changeUnits} />
        <GoalsSection {...sectionProps} />
        <ScheduleSection {...sectionProps} />
      </Screen>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        {hasErrors ? (
          <AppText variant="caption" color="danger" align="center">
            Revisa los campos marcados
          </AppText>
        ) : null}
        <Button label="Guardar cambios" size="lg" fullWidth loading={saving} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  footer: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
