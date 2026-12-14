// Loads the vendored PeakSim bundle (an esbuild IIFE that defines a global) into an isolated
// context, so unit tests can call the simulation without a browser.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const bundle = readFileSync(fileURLToPath(new URL("../../src/vendor/peaksim.min.js", import.meta.url)), "utf8");

export function loadPeakSim() {
  const ctx = vm.createContext({ console });
  vm.runInContext(`${bundle};globalThis.PeakSim = PeakSim;`, ctx);
  return ctx.PeakSim;
}
