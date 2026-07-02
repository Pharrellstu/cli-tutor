"use client";

import { useEffect, useState } from "react";
import { api, type CourseCard } from "@/lib/api";
import { Button, Panel, Prompt, StepProgress, ErrorNote } from "@/components/ui";

export default function HomePage() {
  const [courses, setCourses] = useState<CourseCard[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ courses: CourseCard[] }>("/api/courses")
      .then((r) => setCourses(r.courses))
      .catch((e: Error) => setError(e.message));
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Your courses</h1>
        <Button href="/new/">+ New course</Button>
      </div>

      <ErrorNote>{error || null}</ErrorNote>

      {courses && courses.length === 0 && <EmptyState />}

      {courses && courses.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <CourseTile key={c.id} course={c} />
          ))}
        </div>
      )}
    </div>
  );
}

function CourseTile({ course: c }: { course: CourseCard }) {
  if (c.error) {
    return (
      <Panel className="p-4">
        <div className="font-mono text-sm text-ink">{c.id}</div>
        <div className="mt-1 truncate font-mono text-xs text-muted">{c.path}</div>
        <div className="mt-3 text-sm text-fail">{c.error}</div>
      </Panel>
    );
  }
  const done = c.stepsCompleted ?? 0;
  const total = c.stepsTotal ?? 0;
  return (
    <Panel className="flex flex-col p-4">
      <div className="mb-1 font-mono text-xs text-accent">{c.language}</div>
      <div className="font-medium text-ink">{c.title}</div>
      <div className="mt-1 line-clamp-2 text-sm text-muted">{c.projectGoal}</div>
      <div className="mt-4">
        <StepProgress done={done} total={total} />
      </div>
      <div className="mt-4 flex items-center justify-between">
        <span className="truncate pr-2 font-mono text-xs text-muted">{c.path}</span>
        <Button href={`/course/?id=${c.id}`} kind={c.completed ? "ghost" : "primary"}>
          {c.completed ? "Review" : "Continue"}
        </Button>
      </div>
    </Panel>
  );
}

function EmptyState() {
  return (
    <Panel className="mx-auto max-w-2xl p-10 text-center">
      <div className="font-mono text-2xl text-accent">❯ _</div>
      <h2 className="mt-4 text-lg font-semibold">
        Learn any language by building something real.
      </h2>
      <div className="mx-auto mt-6 max-w-md space-y-2 text-left font-mono text-sm text-muted">
        <div>
          <span className="text-pass">✓</span> pick a language and a project
        </div>
        <div>
          <span className="text-pass">✓</span> your coding agent builds the course
        </div>
        <div>
          <span className="text-pass">✓</span> pass real tests, step by step
        </div>
      </div>
      <div className="mt-8">
        <Button href="/new/">Create your first course</Button>
      </div>
      <p className="mt-4 text-xs text-muted">
        Runs entirely on your computer, using the coding agent you already have.
      </p>
    </Panel>
  );
}
