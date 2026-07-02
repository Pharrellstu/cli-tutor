import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { CourseRegistry } from "@cli-tutor/shared";

export function defaultRegistryPath(): string {
  return path.join(os.homedir(), ".cli-tutor", "courses.json");
}

export class Registry {
  constructor(private readonly file: string = defaultRegistryPath()) {}

  read(): CourseRegistry {
    if (!fs.existsSync(this.file)) return { courses: [] };
    try {
      return JSON.parse(fs.readFileSync(this.file, "utf8")) as CourseRegistry;
    } catch {
      return { courses: [] };
    }
  }

  private write(reg: CourseRegistry): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(reg, null, 2) + "\n", "utf8");
  }

  /** Adds or updates an entry (same id or same path replaces). */
  register(id: string, coursePath: string): void {
    const reg = this.read();
    const resolved = path.resolve(coursePath);
    reg.courses = reg.courses.filter((c) => c.id !== id && path.resolve(c.path) !== resolved);
    reg.courses.push({ id, path: resolved, lastOpenedAt: new Date().toISOString() });
    this.write(reg);
  }

  remove(id: string): boolean {
    const reg = this.read();
    const before = reg.courses.length;
    reg.courses = reg.courses.filter((c) => c.id !== id);
    this.write(reg);
    return reg.courses.length < before;
  }

  find(id: string): { id: string; path: string } | undefined {
    return this.read().courses.find((c) => c.id === id);
  }

  touch(id: string): void {
    const reg = this.read();
    const entry = reg.courses.find((c) => c.id === id);
    if (entry) {
      entry.lastOpenedAt = new Date().toISOString();
      this.write(reg);
    }
  }
}
