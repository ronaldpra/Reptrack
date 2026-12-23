/**
 * v2 — rank details. The rank of an exercise is derived from its history; these columns
 * store which standard was used and the score, so the UI can explain the rank without
 * recomputing it.
 */
export const migration0002 = `
ALTER TABLE exercise_ranks ADD COLUMN standard TEXT NOT NULL DEFAULT 'personal';
ALTER TABLE exercise_ranks ADD COLUMN score REAL;
ALTER TABLE exercise_ranks ADD COLUMN needs_body_weight INTEGER NOT NULL DEFAULT 0
  CHECK (needs_body_weight IN (0,1));
`;
