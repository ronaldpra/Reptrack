import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  Award,
  Check,
  Clock,
  Dumbbell,
  Layers,
  Trophy,
  TrendingDown,
  TrendingUp,
  Weight,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Card, Screen, SectionHeader, StatTile, TextField } from '@/components/ui';
import { ACHIEVEMENTS } from '@/features/gamification/achievements';
import { RankBadge } from '@/features/gamification/components/RankBadge';
import { RANK_LABELS } from '@/features/gamification/standards';
import { RECORD_LABELS } from '@/features/workout/records';
import { useFocusData } from '@/hooks/useFocusData';
import { getWorkoutGamification } from '@/repositories/gamification';
import { getWorkoutSummary, setWorkoutNotes } from '@/repositories/workouts';
import { haptics } from '@/services/haptics';
import { usePreferences } from '@/stores/preferences';
import { colors, radius, spacing } from '@/theme';
import type { RecordType } from '@/types/models';
import { formatDurationLong } from '@/utils/dates';
import { formatNumber, kgToUnit } from '@/utils/units';

export default function WorkoutSummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const unit = usePreferences((s) => s.weightUnit);
  const { data: summary } = useFocusData(
    useCallback(async () => {
      const [base, game] = await Promise.all([
        getWorkoutSummary(db, id),
        getWorkoutGamification(db, id),
      ]);
      return base ? { ...base, game } : null;
    }, [db, id]),
  );
  const [notes, setNotes] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!summary) {
    return (
      <Screen title="Resumen">
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }

  const { session, stats, records, previous, game } = summary;
  const noteText = notes ?? session.notes ?? '';
  const vol = (kg: number) => formatNumber(kgToUnit(kg, unit), 0);

  const recordValue = (type: RecordType, value: number) =>
    type === 'max_reps' ? `${value} reps` : `${formatNumber(kgToUnit(value, unit), 1)} ${unit}`;

  const done = async () => {
    setSaving(true);
    try {
      if (notes !== null && notes.trim() !== (session.notes ?? '')) {
        await setWorkoutNotes(db, session.id, notes.trim() || null);
      }
      haptics.success();
      router.dismissTo('/');
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo guardar el comentario', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <Screen title="¡Entrenamiento guardado!" subtitle={session.name}>
        <View style={styles.grid}>
          <View style={styles.row}>
            <StatTile
              label="Duración"
              value={formatDurationLong(stats.durationSeconds)}
              icon={Clock}
            />
            <StatTile label="Series" value={String(stats.setCount)} icon={Layers} />
          </View>
          <View style={styles.row}>
            <StatTile label="Volumen" value={vol(stats.volumeKg)} unit={unit} icon={Weight} />
            <StatTile label="Récords" value={String(records.length)} icon={Trophy} />
          </View>
        </View>

        {previous ? (
          <View>
            <SectionHeader title="Frente a la sesión anterior" />
            <Card style={styles.compare}>
              <CompareRow
                label="Volumen"
                current={stats.volumeKg}
                before={previous.volumeKg}
                format={(v) => `${vol(v)} ${unit}`}
              />
              <CompareRow
                label="Series"
                current={stats.setCount}
                before={previous.setCount}
                format={String}
              />
              <CompareRow
                label="Duración"
                current={stats.durationSeconds}
                before={previous.durationSeconds}
                format={formatDurationLong}
                neutral
              />
            </Card>
          </View>
        ) : (
          <Card tone="raised">
            <AppText variant="body" color="textMuted">
              Es la primera vez que registras esta sesión: servirá de referencia para comparar la
              próxima.
            </AppText>
          </Card>
        )}

        {game.rankUps.length > 0 || game.achievementKeys.length > 0 ? (
          <View>
            <SectionHeader title="Rangos y logros" />
            <Card style={styles.list}>
              {game.rankUps.map((r) => (
                <View key={`rank-${r.exerciseName}`} style={styles.recordRow}>
                  <RankBadge rank={r.rank} size="sm" />
                  <AppText variant="body" style={styles.flex} numberOfLines={2}>
                    {r.exerciseName} sube a {RANK_LABELS[r.rank]}
                  </AppText>
                </View>
              ))}
              {game.achievementKeys.map((key) => {
                const a = ACHIEVEMENTS.find((x) => x.key === key);
                if (!a) return null;
                return (
                  <View key={`ach-${key}`} style={styles.recordRow}>
                    <View style={styles.trophy}>
                      <Award size={16} color={colors.onAccent} />
                    </View>
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong">Logro: {a.title}</AppText>
                      <AppText variant="caption" color="textMuted">
                        {a.description}
                      </AppText>
                    </View>
                  </View>
                );
              })}
            </Card>
          </View>
        ) : null}

        {records.length > 0 ? (
          <View>
            <SectionHeader title="Récords personales" />
            <Card style={styles.list}>
              {records.map((r) => (
                <View key={`${r.workoutSetId}-${r.recordType}`} style={styles.recordRow}>
                  <View style={styles.trophy}>
                    <Trophy size={16} color={colors.onAccent} />
                  </View>
                  <View style={styles.flex}>
                    <AppText variant="bodyStrong" numberOfLines={1}>
                      {r.exerciseName}
                    </AppText>
                    <AppText variant="caption" color="textMuted">
                      {RECORD_LABELS[r.recordType]}
                    </AppText>
                  </View>
                  <AppText variant="bodyStrong" color="accent">
                    {recordValue(r.recordType, r.value)}
                  </AppText>
                </View>
              ))}
            </Card>
          </View>
        ) : null}

        <View>
          <SectionHeader title="Ejercicios" />
          <Card style={styles.list}>
            {session.exercises.map((e) => (
              <View key={e.id} style={styles.exerciseRow}>
                <Dumbbell size={16} color={colors.textMuted} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {e.exerciseName}
                  </AppText>
                  <AppText variant="caption" color="textMuted">
                    {e.sets
                      .map(
                        (s) =>
                          `${formatNumber(kgToUnit(s.weightKg ?? 0, unit), 1)}×${s.reps ?? 0}${s.setType === 'warmup' ? ' (C)' : ''}`,
                      )
                      .join(' · ')}
                  </AppText>
                </View>
              </View>
            ))}
          </Card>
        </View>

        <TextField
          label="Comentarios (opcional)"
          placeholder="¿Cómo te has sentido? Energía, molestias, sueño…"
          value={noteText}
          onChangeText={setNotes}
          multiline
          maxLength={1000}
        />
      </Screen>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Button label="Hecho" icon={Check} size="lg" fullWidth loading={saving} onPress={done} />
      </View>
    </KeyboardAvoidingView>
  );
}

function CompareRow({
  label,
  current,
  before,
  format,
  neutral = false,
}: {
  label: string;
  current: number;
  before: number;
  format: (v: number) => string;
  /** Duration: more is not better or worse. */
  neutral?: boolean;
}) {
  const diff = current - before;
  const pct = before > 0 ? Math.round((diff / before) * 100) : null;
  const up = diff > 0;
  const color = neutral || diff === 0 ? colors.textMuted : up ? colors.accent : colors.warning;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <View style={styles.compareRow}>
      <AppText variant="body" color="textMuted" style={styles.flex}>
        {label}
      </AppText>
      <AppText variant="caption" color="textFaint">
        {format(before)} →
      </AppText>
      <AppText variant="bodyStrong">{format(current)}</AppText>
      {diff !== 0 && pct !== null ? (
        <View style={styles.delta}>
          <Icon size={14} color={color} />
          <AppText variant="caption" style={{ color }}>
            {up ? '+' : ''}
            {pct}%
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  grid: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  compare: { gap: spacing.md },
  compareRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  delta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minWidth: 52,
    justifyContent: 'flex-end',
  },
  list: { gap: spacing.md },
  recordRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  trophy: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1 },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
