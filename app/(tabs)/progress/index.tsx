import { ChartLine } from 'lucide-react-native';

import { Card, EmptyState, Screen } from '@/components/ui';

export default function ProgressScreen() {
  return (
    <Screen title="Progreso" subtitle="Estadísticas, récords y evolución">
      <Card>
        <EmptyState
          icon={ChartLine}
          title="Sin datos todavía"
          message="Las gráficas se construyen solo con tus entrenamientos registrados. Completa tu primera sesión para empezar."
        />
      </Card>
    </Screen>
  );
}
