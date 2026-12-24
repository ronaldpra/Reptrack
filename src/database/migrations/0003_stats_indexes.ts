/**
 * v3 — indexes for statistics. Every stats query filters completed workouts by date and
 * joins sets by exercise; these keep them fast as years of history accumulate.
 */
export const migration0003 = `
CREATE INDEX IF NOT EXISTS ix_workouts_status_date ON workouts (status, local_date);
CREATE INDEX IF NOT EXISTS ix_workout_sets_completed ON workout_sets (workout_exercise_id, is_completed, set_type);
CREATE INDEX IF NOT EXISTS ix_body_measurements_weight ON body_measurements (local_date) WHERE body_weight_kg IS NOT NULL;
`;
