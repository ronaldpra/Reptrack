/**
 * @jest-environment node
 */
/// <reference types="node" />
import { randomUUID as mockRandomUUID } from 'node:crypto';

import {
  addExercisesToDay,
  addRoutineDay,
  createRoutine,
  deleteRoutine,
  deleteRoutineDay,
  duplicateRoutine,
  getRoutineDetail,
  getScheduledDay,
  listRoutines,
  removeRoutineExercise,
  reorderRoutineDays,
  saveDayLayout,
  setActiveRoutine,
  updateRoutineDay,
} from '@/repositories/routines';
import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDbIfNeeded } from '../migrations';
import { seedExerciseCatalog } from '../seed/seedExercises';
import { createTestDb } from './testDb';

jest.mock('expo-crypto', () => ({ randomUUID: () => mockRandomUUID() }));

const T = { targetSets: 3, repMin: 8, repMax: 12, restSeconds: 90, targetRir: 2 };

async function setup() {
  const db = createTestDb();
  await migrateDbIfNeeded(db as unknown as SQLiteDatabase);
  await seedExerciseCatalog(db);
  return db;
}

async function makeRoutine(db: Awaited<ReturnType<typeof setup>>, name = 'PPL') {
  return createRoutine(db, {
    name,
    description: null,
    splitType: 'push_pull_legs',
    days: [
      {
        name: 'Push',
        weekday: 0,
        notes: 'Calentar hombros',
        exercises: [
          { exerciseId: 'bench_press_barbell', ...T, notes: 'Pausa abajo' },
          { exerciseId: 'triceps_pushdown', ...T, supersetGroup: 'A' },
          { exerciseId: 'lateral_raise_dumbbell', ...T, supersetGroup: 'A' },
        ],
      },
      { name: 'Pull', weekday: 2, exercises: [{ exerciseId: 'barbell_row', ...T }] },
    ],
  });
}

describe('routines repository', () => {
  it('creates a routine with days and exercises; first routine is active', async () => {
    const db = await setup();
    const id = await makeRoutine(db);
    const r = await getRoutineDetail(db, id);
    expect(r?.isActive).toBe(true);
    expect(r?.days.map((d) => d.name)).toEqual(['Push', 'Pull']);
    expect(r?.days[0]?.exercises.map((e) => e.exerciseName)).toEqual([
      'Press de banca con barra',
      'Extensión de tríceps en polea',
      'Elevaciones laterales con mancuernas',
    ]);
    const second = await makeRoutine(db, 'Otra');
    expect((await getRoutineDetail(db, second))?.isActive).toBe(false);
    expect((await listRoutines(db))[0]).toMatchObject({ id, dayCount: 2, exerciseCount: 4 });
  });

  it('keeps a single active routine and finds today’s scheduled day', async () => {
    const db = await setup();
    const a = await makeRoutine(db, 'A');
    const b = await makeRoutine(db, 'B');
    await setActiveRoutine(db, b);
    const list = await listRoutines(db);
    expect(list.filter((r) => r.isActive).map((r) => r.id)).toEqual([b]);
    expect((await getScheduledDay(db, 0))?.routineName).toBe('B');
    expect(await getScheduledDay(db, 6)).toBeNull();
    await setActiveRoutine(db, null);
    expect(await getScheduledDay(db, 0)).toBeNull();
    expect(a).toBeTruthy();
  });

  it('duplicates deeply without weekdays and inactive', async () => {
    const db = await setup();
    const id = await makeRoutine(db);
    const copyId = await duplicateRoutine(db, id);
    const copy = await getRoutineDetail(db, copyId);
    expect(copy).toMatchObject({ name: 'PPL (copia)', isActive: false });
    expect(copy?.days.map((d) => d.weekday)).toEqual([null, null]);
    expect(copy?.days[0]?.notes).toBe('Calentar hombros');
    expect(copy?.days[0]?.exercises[0]?.notes).toBe('Pausa abajo');
    expect(copy?.days[0]?.exercises.map((e) => e.supersetGroup)).toEqual([null, 'A', 'A']);
  });

  it('moves a weekday instead of duplicating it within a routine', async () => {
    const db = await setup();
    const id = await makeRoutine(db);
    const r = await getRoutineDetail(db, id);
    await updateRoutineDay(db, r!.days[1]!.id, { name: 'Pull', weekday: 0, notes: null });
    const after = await getRoutineDetail(db, id);
    expect(after?.days.map((d) => d.weekday)).toEqual([null, 0]);
  });

  it('adds, reorders and deletes days with compact positions', async () => {
    const db = await setup();
    const id = await makeRoutine(db);
    const legs = await addRoutineDay(db, id, 'Legs');
    let r = await getRoutineDetail(db, id);
    await reorderRoutineDays(db, id, [legs, r!.days[0]!.id, r!.days[1]!.id]);
    r = await getRoutineDetail(db, id);
    expect(r?.days.map((d) => d.name)).toEqual(['Legs', 'Push', 'Pull']);
    await deleteRoutineDay(db, r!.days[1]!.id);
    r = await getRoutineDetail(db, id);
    expect(r?.days.map((d) => [d.name, d.position])).toEqual([
      ['Legs', 0],
      ['Pull', 1],
    ]);
  });

  it('adds exercises, saves layout and dissolves singleton supersets on removal', async () => {
    const db = await setup();
    const id = await makeRoutine(db);
    const push = (await getRoutineDetail(db, id))!.days[0]!;
    await addExercisesToDay(db, push.id, [{ exerciseId: 'chest_fly_dumbbell', targets: T }]);

    let day = (await getRoutineDetail(db, id))!.days[0]!;
    expect(day.exercises.map((e) => e.position)).toEqual([0, 1, 2, 3]);

    const reversed = [...day.exercises]
      .reverse()
      .map((e) => ({ id: e.id, supersetGroup: e.supersetGroup }));
    await saveDayLayout(db, push.id, reversed);
    day = (await getRoutineDetail(db, id))!.days[0]!;
    expect(day.exercises[0]?.exerciseId).toBe('chest_fly_dumbbell');

    const tricepsId = day.exercises.find((e) => e.exerciseId === 'triceps_pushdown')!.id;
    await removeRoutineExercise(db, tricepsId);
    day = (await getRoutineDetail(db, id))!.days[0]!;
    expect(day.exercises.map((e) => e.supersetGroup)).toEqual([null, null, null]);
    expect(day.exercises.map((e) => e.position)).toEqual([0, 1, 2]);
  });

  it('deleting a routine keeps workout history (routine link set to NULL)', async () => {
    const db = await setup();
    const id = await makeRoutine(db);
    const now = new Date().toISOString();
    db.raw
      .exec(`INSERT INTO workouts (id, routine_id, name, status, started_at, local_date, created_at, updated_at)
      VALUES ('w', '${id}', 'Push', 'in_progress', '${now}', '2026-12-15', '${now}', '${now}')`);
    await deleteRoutine(db, id);
    const w = db.raw.prepare("SELECT routine_id FROM workouts WHERE id = 'w'").get() as {
      routine_id: string | null;
    };
    expect(w.routine_id).toBeNull();
    const left = db.raw.prepare('SELECT COUNT(*) AS n FROM routine_exercises').get() as {
      n: number;
    };
    expect(left.n).toBe(0);
  });
});
