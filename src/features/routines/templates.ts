import type { NewRoutine, NewRoutineDay } from '@/repositories/routines';
import type { ExerciseType, ExperienceLevel, TrainingGoal, Weekday } from '@/types/domain';
import type { SplitType } from '@/types/models';

import { defaultTargets } from './targets';

type TemplateExercise = { id: string; type: ExerciseType; superset?: string };
type TemplateDay = { name: string; exercises: TemplateExercise[] };

export type RoutineTemplate = {
  split: SplitType;
  name: string;
  description: string;
  days: TemplateDay[];
  /** Repeat the cycle when the user trains at least twice as many days. */
  repeatable: boolean;
};

const c = (id: string, superset?: string): TemplateExercise => ({ id, type: 'compound', superset });
const i = (id: string, superset?: string): TemplateExercise => ({
  id,
  type: 'isolation',
  superset,
});

/** Exercise ids reference the built-in catalogue (src/database/seed/catalog). */
export const ROUTINE_TEMPLATES: readonly RoutineTemplate[] = [
  {
    split: 'push_pull_legs',
    name: 'Push Pull Legs',
    description: 'Empuje, tracción y pierna. 3 días, o 6 repitiendo el ciclo.',
    repeatable: true,
    days: [
      {
        name: 'Push',
        exercises: [
          c('bench_press_barbell'),
          c('incline_bench_press_dumbbell'),
          c('shoulder_press_dumbbell'),
          i('lateral_raise_dumbbell'),
          i('triceps_pushdown'),
          i('overhead_cable_extension'),
        ],
      },
      {
        name: 'Pull',
        exercises: [
          c('lat_pulldown'),
          c('barbell_row'),
          c('seated_cable_row'),
          i('face_pull'),
          i('barbell_curl'),
          i('hammer_curl'),
        ],
      },
      {
        name: 'Legs',
        exercises: [
          c('back_squat'),
          c('romanian_deadlift_barbell'),
          c('leg_press'),
          i('lying_leg_curl'),
          i('leg_extension'),
          i('standing_calf_raise'),
        ],
      },
    ],
  },
  {
    split: 'upper_lower',
    name: 'Torso / Pierna',
    description: 'Cuatro días alternando torso y pierna.',
    repeatable: false,
    days: [
      {
        name: 'Torso A',
        exercises: [
          c('bench_press_barbell'),
          c('barbell_row'),
          c('shoulder_press_dumbbell'),
          c('lat_pulldown'),
          i('ez_bar_curl'),
          i('triceps_pushdown'),
        ],
      },
      {
        name: 'Pierna A',
        exercises: [
          c('back_squat'),
          c('romanian_deadlift_barbell'),
          i('leg_extension'),
          i('seated_leg_curl'),
          i('standing_calf_raise'),
          i('cable_crunch'),
        ],
      },
      {
        name: 'Torso B',
        exercises: [
          c('incline_bench_press_dumbbell'),
          c('machine_row'),
          c('close_grip_lat_pulldown'),
          i('lateral_raise_dumbbell'),
          i('hammer_curl'),
          i('skull_crusher'),
        ],
      },
      {
        name: 'Pierna B',
        exercises: [
          c('hip_thrust_barbell'),
          c('leg_press'),
          c('bulgarian_split_squat'),
          i('lying_leg_curl'),
          i('seated_calf_raise'),
          i('hanging_leg_raise'),
        ],
      },
    ],
  },
  {
    split: 'full_body',
    name: 'Full Body',
    description: 'Todo el cuerpo en cada sesión. Tres días alternos.',
    repeatable: false,
    days: [
      {
        name: 'Full Body A',
        exercises: [
          c('back_squat'),
          c('bench_press_barbell'),
          c('barbell_row'),
          i('lateral_raise_dumbbell'),
          i('cable_crunch'),
        ],
      },
      {
        name: 'Full Body B',
        exercises: [
          c('romanian_deadlift_barbell'),
          c('overhead_press_barbell'),
          c('lat_pulldown'),
          i('leg_extension'),
          i('dumbbell_curl'),
        ],
      },
      {
        name: 'Full Body C',
        exercises: [
          c('leg_press'),
          c('incline_bench_press_dumbbell'),
          c('seated_cable_row'),
          c('hip_thrust_barbell'),
          i('triceps_pushdown'),
        ],
      },
    ],
  },
  {
    split: 'arnold',
    name: 'Arnold Split',
    description: 'Pecho y espalda, hombros y brazos, pierna. 3 días o 6.',
    repeatable: true,
    days: [
      {
        name: 'Pecho y espalda',
        exercises: [
          c('bench_press_barbell'),
          c('pull_up'),
          c('incline_bench_press_dumbbell'),
          c('barbell_row'),
          i('chest_fly_dumbbell'),
          i('cable_pullover'),
        ],
      },
      {
        name: 'Hombros y brazos',
        exercises: [
          c('overhead_press_barbell'),
          i('lateral_raise_dumbbell'),
          i('reverse_fly_dumbbell'),
          i('barbell_curl', 'A'),
          i('skull_crusher', 'A'),
          i('incline_dumbbell_curl', 'B'),
          i('triceps_pushdown', 'B'),
        ],
      },
      {
        name: 'Pierna',
        exercises: [
          c('back_squat'),
          c('romanian_deadlift_barbell'),
          c('leg_press'),
          i('leg_extension'),
          i('lying_leg_curl'),
          i('standing_calf_raise'),
        ],
      },
    ],
  },
];

export type BuildOptions = {
  name?: string;
  goal: TrainingGoal | null;
  experience: ExperienceLevel | null;
  /** Profile training days, used to pre-assign weekdays. */
  trainingDays: Weekday[];
  /** Ids present in the library; missing exercises are skipped. */
  availableExerciseIds: ReadonlySet<string>;
};

/** Spreads days over the user's training days in calendar order. */
export function assignWeekdays(dayCount: number, trainingDays: Weekday[]): (Weekday | null)[] {
  const sorted = [...new Set(trainingDays)].sort((a, b) => a - b);
  return Array.from({ length: dayCount }, (_, idx) => sorted[idx] ?? null);
}

export function buildRoutineFromTemplate(
  template: RoutineTemplate,
  opts: BuildOptions,
): NewRoutine {
  const cycles =
    template.repeatable && opts.trainingDays.length >= template.days.length * 2 ? 2 : 1;
  const days: TemplateDay[] = [];
  for (let cycle = 0; cycle < cycles; cycle++) {
    for (const day of template.days) {
      days.push(cycles > 1 ? { ...day, name: `${day.name} ${cycle + 1}` } : day);
    }
  }
  const weekdays = assignWeekdays(days.length, opts.trainingDays);

  return {
    name: opts.name?.trim() || template.name,
    description: template.description,
    splitType: template.split,
    days: days.map((day, idx): NewRoutineDay => ({
      name: day.name,
      weekday: weekdays[idx] ?? null,
      exercises: day.exercises
        .filter((ex) => opts.availableExerciseIds.has(ex.id))
        .map((ex) => ({
          exerciseId: ex.id,
          supersetGroup: ex.superset ?? null,
          ...defaultTargets(ex.type, opts.goal, opts.experience),
        })),
    })),
  };
}

export function buildEmptyRoutine(name: string): NewRoutine {
  return {
    name: name.trim() || 'Mi rutina',
    description: null,
    splitType: 'custom',
    days: [{ name: 'Día 1', weekday: null, exercises: [] }],
  };
}
