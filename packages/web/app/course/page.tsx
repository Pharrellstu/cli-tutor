"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, type CourseDetail } from "@/lib/api";
import { Button, Panel, Prompt, StepProgress, ErrorNote } from "@/components/ui";

export default function CoursePage() {
  return (
    <Suspense>
      <Course />
    </Suspense>
  );
}

function Course() {
  const id = useSearchParams().get("id");
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(() => {
    if (!id) return;
    api<CourseDetail>(`/api/courses/${id}`)
      .then(setCourse)
      .catch((e: Error) => setError(e.message));
  }, [id]);

  useEffect(reload, [reload]);

  if (error) return <div className="mx-auto max-w-3xl p-8"><ErrorNote>{error}</ErrorNote></div>;
  if (!course || !id) return null;

  const allSteps = course.modules.flatMap((m) => m.steps);
  const done = allSteps.filter((s) => s.completed).length;
  const finished = done === allSteps.length;
  const current = allSteps.find((s) => s.current);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-2 font-mono text-xs text-accent">{course.manifest.language}</div>
      <h1 className="text-2xl font-semibold">{course.manifest.title}</h1>
      <p className="mt-2 text-sm text-muted">
        You&apos;re building: {course.manifest.projectGoal}
      </p>

      <div className="mt-6">
        <StepProgress done={done} total={allSteps.length} />
      </div>

      <div className="mt-6 flex items-center gap-3">
        {finished ? (
          <Panel className="w-full p-6 text-center">
            <div className="font-mono text-2xl text-pass">✓ all steps passed</div>
            <p className="mt-2 text-sm text-muted">
              You built it. The finished project lives in this course&apos;s workspace folder.
            </p>
            <div className="mt-4">
              <Button href="/new/">Start something new</Button>
            </div>
          </Panel>
        ) : !course.setup.completed ? (
          <Button href={`/course/setup/?id=${id}`}>Set up your machine →</Button>
        ) : current ? (
          <Button href={`/workspace/?id=${id}&step=${current.key}`}>
            Continue → {current.title}
          </Button>
        ) : null}
      </div>

      <div className="mt-10 space-y-6">
        {course.modules.map((m, mi) => (
          <section key={m.dir}>
            <Prompt>
              module {mi + 1} — {m.title}
            </Prompt>
            <Panel>
              {m.steps.map((s) => (
                <StepRow key={s.key} courseId={id} step={s} />
              ))}
            </Panel>
          </section>
        ))}
      </div>
    </div>
  );
}

function StepRow({
  courseId,
  step,
}: {
  courseId: string;
  step: CourseDetail["modules"][number]["steps"][number];
}) {
  const inner = (
    <div
      className={`flex items-center gap-3 border-b border-edge px-4 py-2.5 font-mono text-sm last:border-b-0 ${
        step.unlocked ? "hover:bg-raised" : "opacity-50"
      }`}
    >
      {step.completed ? (
        <span className="text-pass">✓</span>
      ) : step.current ? (
        <span className="text-accent">●</span>
      ) : (
        <span className="text-muted">🔒</span>
      )}
      <span className={step.current ? "text-ink" : "text-muted"}>{step.title}</span>
    </div>
  );
  return step.unlocked ? (
    <a href={`/workspace/?id=${courseId}&step=${step.key}`}>{inner}</a>
  ) : (
    <div title="Pass the previous step to unlock">{inner}</div>
  );
}
