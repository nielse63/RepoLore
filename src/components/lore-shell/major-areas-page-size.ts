/**
 * Fixed page size for Major Areas (Architecture, Systems) — unlike the other
 * paginated lists, Major Areas paginates at a fixed threshold rather than
 * however many rows fit the screen (see `useFitPageSize`), since its rows
 * vary in height.
 *
 * Its own module rather than exported from `PaginatedList` because that's a
 * `"use client"` module: a Server Component (Architecture) importing a value
 * from it gets a client reference, not the number.
 */
export const MAJOR_AREAS_PAGE_SIZE = 6;
