"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { GradeResult } from "@/lib/exercises/types";

// initialResult — "restore the latest attempt on load" (DELF CE,
// delf-ce-block.tsx) — seeds `result` WITHOUT any network round-trip
// (no fresh /api/exercises/check call, no new recordTaskAttempt write,
// "no double saving"): the CE page already computes this client-side
// via gradeAnswer() on the restored raw answer (see delf-ce-block.tsx),
// and simply hands it here as the starting value. Every other call
// site omits this argument — `result` still starts `null`, unchanged.
export function useExerciseCheck(taskId: string, initialResult?: GradeResult | null) {
  const router = useRouter();
  const [result, setResult] = useState<GradeResult | null>(initialResult ?? null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(answer: unknown) {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/exercises/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, answer }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Помилка перевірки");
      }

      setResult((await res.json()) as GradeResult);
      // Оновлює серверні дані сторінки (зокрема блок "Робота над
      // помилками") без перезавантаження — router.refresh() лише
      // перевиконує серверні компоненти, клієнтський стан (useState у
      // студентських компонентах) не скидається.
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Помилка перевірки");
    } finally {
      setPending(false);
    }
  }

  return { submit, pending, result, error };
}
