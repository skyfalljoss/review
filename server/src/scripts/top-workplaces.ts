/// <reference types="node" />
import { fetchAllPages } from "./lib/api";

type Workplace = { id: number; name: string; status: number };
type Shift = {
  workplaceId: number;
  workerId: number | null;
  cancelledAt: string | null;
  endAt: string;
};

const ACTIVE_STATUS = 0;

function isCompletedShift(shift: Shift, nowMs: number): boolean {
  if (shift.workerId == null) return false;
  if (shift.cancelledAt != null) return false;
  const endMs = Date.parse(shift.endAt);
  return Number.isFinite(endMs) && endMs < nowMs;
}

async function main() {
  try {
    const [workplaces, shifts] = await Promise.all([
      fetchAllPages<Workplace>("/workplaces"),
      fetchAllPages<Shift>("/shifts"),
    ]);

    const activeWorkplacesById = new Map<number, Workplace>();
    for (const w of workplaces) {
      if (w.status === ACTIVE_STATUS) activeWorkplacesById.set(w.id, w);
    }

    const nowMs = Date.now();
    const counts = new Map<number, number>();
    for (const workplaceId of activeWorkplacesById.keys()) {
      counts.set(workplaceId, 0);
    }
    for (const s of shifts) {
      if (!isCompletedShift(s, nowMs)) continue;
      if (!activeWorkplacesById.has(s.workplaceId)) continue;
      counts.set(s.workplaceId, (counts.get(s.workplaceId) ?? 0) + 1);
    }

    const result = [...counts.entries()]
      .map(([workplaceId, shiftCount]) => ({
        name: activeWorkplacesById.get(workplaceId)!.name,
        shifts: shiftCount,
      }))
      .sort((a, b) => b.shifts - a.shifts || a.name.localeCompare(b.name))
      .slice(0, 3); // top 3 workplaces

    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch {
    process.stdout.write("[]\n");
  }
}

main().catch((_err) => {
  process.stdout.write("[]\n");
  process.exitCode = 0;
});
