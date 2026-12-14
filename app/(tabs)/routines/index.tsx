import { ClipboardList } from 'lucide-react-native';

import { Card, EmptyState, Screen } from '@/components/ui';

export default function RoutinesScreen() {
  return (
    <Screen title="Rutinas" subtitle="Planifica tus días de entrenamiento">
      <Card>
        <EmptyState
          icon={ClipboardList}
          title="Aún no tienes rutinas"
          message="Podrás crear estructuras como Push Pull Legs, Torso/Pierna o Full Body con varios días cada una."
        />
      </Card>
    </Screen>
  );
}
