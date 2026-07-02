import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { resolveInside, PathEscapeError } from "../src/paths.js";

describe("resolveInside", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cli-tutor-paths-"));
  fs.mkdirSync(path.join(root, "workspace"), { recursive: true });
  fs.writeFileSync(path.join(root, "workspace", "a.txt"), "hi");

  it("resolves paths inside the root", () => {
    expect(resolveInside(root, "workspace/a.txt")).toBe(path.resolve(root, "workspace", "a.txt"));
    expect(resolveInside(root, "workspace")).toBe(path.resolve(root, "workspace"));
    expect(resolveInside(root, "new/deep/file.txt")).toBe(path.resolve(root, "new", "deep", "file.txt"));
  });

  it("rejects .. traversal", () => {
    expect(() => resolveInside(root, "../outside.txt")).toThrow(PathEscapeError);
    expect(() => resolveInside(root, "workspace/../../outside.txt")).toThrow(PathEscapeError);
  });

  it("rejects absolute paths", () => {
    expect(() => resolveInside(root, path.join(os.tmpdir(), "x.txt"))).toThrow(PathEscapeError);
    expect(() => resolveInside(root, "C:\\Windows\\system32")).toThrow(PathEscapeError);
  });

  it("rejects symlinks that point outside the root", () => {
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), "cli-tutor-outside-"));
    fs.writeFileSync(path.join(outside, "secret.txt"), "secret");
    const link = path.join(root, "sneaky");
    try {
      fs.symlinkSync(outside, link, "junction");
    } catch {
      return; // symlink creation not permitted on this machine — nothing to test
    }
    expect(() => resolveInside(root, "sneaky/secret.txt")).toThrow(PathEscapeError);
  });
});
