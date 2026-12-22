/**
 * Renders a repository-relative path with a leading "/" for display, e.g.
 * "src/index.ts" -> "/src/index.ts". The root directory sentinel "." (as
 * used by `StructuralArea.location.filePath`/`Project.rootPath`) becomes
 * "/" rather than "/.". Display-only — never apply to a path used to build
 * a GitHub URL (`src/github/urls.ts` already handles those separately).
 */
export function formatPath(path: string): string {
  if (path === ".") return "/";
  return path.startsWith("/") ? path : `/${path}`;
}

/**
 * An area's own directory name for display, e.g. "utils" for "src/utils" —
 * the label on its map node and its Architecture inventory row.
 */
export function formatAreaLabel(name: string): string {
  return formatPath(name).split("/").filter(Boolean).at(-1) ?? "/";
}
