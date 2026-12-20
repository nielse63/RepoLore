-- The home page, `/explore`, and the sitemap need four small facts about each
-- repository's latest run. Reading them out of `result` de-TOASTed every
-- run's whole document on every request, so those pages slowed down as runs
-- accumulated (GitHub issue #107).
--
-- Generated columns rather than columns `saveAnalysisRun` fills in: Postgres
-- computes them from `result` on insert, and for every existing row here, so
-- they can't disagree with the document and no backfill script is needed.
-- `result` itself is unchanged (ADR-0005). `major_area_count` mirrors
-- `majorAreasOf` (`src/lore/major-areas.ts`); changing that rule needs a new
-- migration that redefines this column.
--
-- STORED is explicit because Postgres 18 defaults to VIRTUAL, which would
-- compute the facts on every read again. Adding the columns rewrites the
-- table under an exclusive lock.
ALTER TABLE analysis_runs
  ADD COLUMN entry_point_count INTEGER NOT NULL GENERATED ALWAYS AS (
    COALESCE(jsonb_array_length(result->'entryPoints'), 0)
  ) STORED,
  ADD COLUMN major_area_count INTEGER NOT NULL GENERATED ALWAYS AS (
    COALESCE(jsonb_array_length(
      jsonb_path_query_array(result, '$.structuralAreas[*] ? (@.name != ".")')
    ), 0)
  ) STORED,
  ADD COLUMN is_private BOOLEAN NOT NULL GENERATED ALWAYS AS (
    COALESCE((result->'snapshot'->'repository'->>'isPrivate')::boolean, false)
  ) STORED,
  ADD COLUMN description TEXT GENERATED ALWAYS AS (
    NULLIF(result->'snapshot'->'repository'->>'description', '')
  ) STORED;
