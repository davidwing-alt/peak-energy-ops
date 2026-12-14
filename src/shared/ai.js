// AI seam: the only place the app reaches a model runtime.
//
// PeakAI.connect() resolves to a "sample" function with the claude.ai artifact signature,
// sample(input, { tools, onText, modelTier, cache }) -> Promise<{ text }>, or to null when
// no model is available (the app then uses its canned fallback answers).
//
// Order of precedence:
//   1. window.__PEAK_AI_STUB__  - set by src/shared/ai-stub.js in preview/test builds only
//   2. window.claude.use("sample") - the claude.ai artifact runtime in production
//   3. null - no AI; the app shows "AI simulated"
window.PeakAI = {
  label: "AI simulated",
  async connect() {
    const stub = window.__PEAK_AI_STUB__;
    if (stub && typeof stub.sample === "function") { this.label = stub.label || "AI stub"; return stub.sample; }
    if (window.claude && typeof window.claude.use === "function") {
      const s = await window.claude.use("sample");
      if (s) { this.label = "Live Claude"; return s; }
    }
    return null;
  },
};
