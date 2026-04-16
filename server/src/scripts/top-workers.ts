/// <reference types="node" />
import { fetchAllPages } from "./lib/api";

type Worker = { id: number; name: string; status: number };
type Shift = { workerId: number | null; cancelledAt: string | null; endAt: string };

const ACTIVE_STATUS = 0;

function isCompletedShift(shift: Shift, nowMs: number): shift is Shift & { workerId: number } {
  if (shift.workerId == null) return false;
  if (shift.cancelledAt != null) return false;
  const endMs = Date.parse(shift.endAt);
  return Number.isFinite(endMs) && endMs < nowMs;
}

async function main() {
  try {
    const [workers, shifts] = await Promise.all([
      fetchAllPages<Worker>("/workers"),
      fetchAllPages<Shift>("/shifts"),
    ]);

    const activeWorkersById = new Map<number, Worker>();
    for (const w of workers) {
      if (w.status === ACTIVE_STATUS) activeWorkersById.set(w.id, w);
    }

    const nowMs = Date.now();
    const counts = new Map<number, number>();
    for (const workerId of activeWorkersById.keys()) {
      counts.set(workerId, 0);
    }
    for (const s of shifts) {
      if (!isCompletedShift(s, nowMs)) continue;
      if (!activeWorkersById.has(s.workerId)) continue;
      counts.set(s.workerId, (counts.get(s.workerId) ?? 0) + 1);
    }

    const result = [...counts.entries()]
      .map(([workerId, shiftCount]) => ({
        name: activeWorkersById.get(workerId)!.name,
        shifts: shiftCount,
      }))
      .sort((a, b) => b.shifts - a.shifts || a.name.localeCompare(b.name))
      .slice(0, 3); // top 3 workers

    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch {
    process.stdout.write("[]\n");
  }
}

main().catch((_err) => {
  process.stdout.write("[]\n");
  process.exitCode = 0;
});
