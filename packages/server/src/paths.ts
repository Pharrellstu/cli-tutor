import path from "node:path";
import fs from "node:fs";

export class PathEscapeError extends Error {
  constructor(requested: string) {
    super(`Path escapes the course folder: ${requested}`);
    this.name = "PathEscapeError";
  }
}

/**
 * Resolves relPath against rootDir and guarantees the result stays inside it.
 * Rejects absolute paths, "..", and symlinks pointing outside the root.
 */
export function resolveInside(rootDir: string, relPath: string): string {
  if (path.isAbsolute(relPath)) throw new PathEscapeError(relPath);
  const root = path.resolve(rootDir);
  const resolved = path.resolve(root, relPath);
  const rel = path.relative(root, resolved);
  if (rel.startsWith("..") || path.isAbsolute(rel)) throw new PathEscapeError(relPath);

  // Symlink defense: the nearest existing ancestor (or the target itself)
  // must, after realpath, still live inside the realpath of the root.
  const realRoot = fs.realpathSync(root);
  let probe = resolved;
  while (!fs.existsSync(probe)) {
    const parent = path.dirname(probe);
    if (parent === probe) break;
    probe = parent;
  }
  const realProbe = fs.realpathSync(probe);
  const relReal = path.relative(realRoot, realProbe);
  if (relReal.startsWith("..") || path.isAbsolute(relReal)) throw new PathEscapeError(relPath);

  return resolved;
}
