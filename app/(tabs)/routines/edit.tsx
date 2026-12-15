import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton, Screen, TextField } from '@/components/ui';
import { getRoutineDetail, updateRoutineInfo } from '@/repositories/routines';
import { haptics } from '@/services/haptics';
import { colors, spacing } from '@/theme';

export default function EditRoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getRoutineDetail(db, id).then((r) => {
      if (!r) return router.back();
      setName(r.name);
      setDescription(r.description ?? '');
    });
  }, [db, id]);

  const save = async () => {
    if (!name.trim()) {
      haptics.warning();
      setError('Escribe un nombre');
      return;
    }
    setSaving(true);
    try {
      await updateRoutineInfo(db, id, {
        name,
        description: description.trim() || null,
      });
      haptics.success();
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <Screen
        title="Editar rutina"
        headerRight={
          <IconButton icon={X} label="Cerrar sin guardar" onPress={() => router.back()} />
        }
      >
        <TextField
          label="Nombre"
          value={name}
          onChangeText={(v) => {
            setName(v);
            setError(null);
          }}
          error={error}
          maxLength={60}
        />
        <TextField
          label="Descripción (opcional)"
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={300}
        />
      </Screen>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Button label="Guardar" size="lg" fullWidth loading={saving} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
