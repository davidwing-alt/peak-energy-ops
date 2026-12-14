import { describe, it, expect, beforeAll } from "vitest";
import { loadPeakSim } from "../helpers/peaksim.js";

// A small seeded run to 1 Dec 2025, 01:30: the point where the app's first live bill run starts.
const runTo1Dec = (S, seed) => {
  const sim = new S.Simulation({ customers: 300, joiners: 30, seed });
  const target = S.Cal.dayFromDate(2025, 12, 1) * 48 + 3;
  while (sim.d * 48 + sim.hh < target) sim.tick();
  return sim;
};
const fingerprint = sim => ({
  totals: sim.totals(),
  bills: sim.accts.reduce((n, a) => n + a.bills.length, 0),
  billTotal: +sim.accts.reduce((n, a) => n + a.bills.reduce((m, b) => m + b.total, 0), 0).toFixed(2),
  runs: sim.runs.length,
  feed: sim.feed.length,
});

let S;
beforeAll(() => { S = loadPeakSim(); });

describe("calendar", () => {
  it("starts the simulation on 1 Oct 2025", () => {
    expect(S.Cal.dayFromDate(2025, 10, 1)).toBe(0);
    expect(S.Cal.fmtDay(0, true)).toBe("1 Oct 2025");
  });
  it("maps 1 Dec 2025 to day 61 and back", () => {
    const d = S.Cal.dayFromDate(2025, 12, 1);
    expect(d).toBe(61);
    expect(S.Cal.fmtDay(d, true)).toBe("1 Dec 2025");
  });
});

describe("tariffs", () => {
  it("prices every product in every region with finite, positive rates", () => {
    for (const product of Object.keys(S.PRODUCTS)) {
      for (const region of S.REGIONS) {
        const r = S.ratesFor(product, region, 61);
        for (const k of ["eUnit", "eSC", "gUnit", "gSC"]) {
          expect(Number.isFinite(r[k]), `${product} ${region.id} ${k}`).toBe(true);
          expect(r[k], `${product} ${region.id} ${k}`).toBeGreaterThan(0);
        }
      }
    }
  });
  it("charges prepayment a lower standing charge than the standard variable tariff, same unit rate", () => {
    const svt = S.ratesFor("SVT", S.REGIONS[0], 61), ppm = S.ratesFor("PREPAY", S.REGIONS[0], 61);
    expect(ppm.eUnit).toBeCloseTo(svt.eUnit, 6);
    expect(ppm.eSC).toBeLessThan(svt.eSC);
  });
});

describe("residential simulation", () => {
  it("is deterministic for a given seed", () => {
    expect(fingerprint(runTo1Dec(S, 7))).toEqual(fingerprint(runTo1Dec(S, 7)));
  });
  it("changes with the seed", () => {
    expect(fingerprint(runTo1Dec(S, 8))).not.toEqual(fingerprint(runTo1Dec(S, 7)));
  });
  it("matches the recorded baseline for seed 7 (characterisation test)", () => {
    // Recorded from the baseline artifact's engine. If this changes, the simulation's behaviour changed.
    expect(fingerprint(runTo1Dec(S, 7))).toMatchSnapshot();
  });
  it("issues bills with consistent totals", () => {
    const sim = runTo1Dec(S, 7);
    const bills = sim.accts.flatMap(a => a.bills).filter(b => b.status === "issued");
    expect(bills.length).toBeGreaterThan(100);
    for (const b of bills) {
      expect(b.to - b.from + 1).toBe(b.days);
      expect(Number.isFinite(b.total)).toBe(true);
      // Known baseline behaviour: a final bill issued the day after the last regular bill covers
      // zero days and totals £0. Kept as-is; changing it is a feature, not a refactor.
      if (b.days === 0) expect(b.total).toBe(0);
      else expect(b.days).toBeGreaterThan(0);
    }
  });
  it("keeps automation high and routes a minority of cases to people", () => {
    const t = runTo1Dec(S, 7).totals();
    expect(t.automation).toBeGreaterThan(0.85);
    expect(t.exceptions).toBeGreaterThan(0);
  });
});

describe("business simulation", () => {
  it("is deterministic for a given seed", () => {
    const run = () => { const b = new S.BizSim(11); for (let i = 0; i < 96; i++) b.tick(); return { sites: b.sites.length, totals: b.totals() }; };
    expect(run()).toEqual(run());
  });
});
