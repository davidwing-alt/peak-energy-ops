// Deterministic stand-in for Claude, inlined only by `npm run build:preview`.
// It never calls a model. It mimics the artifact "sample" capability closely enough for the
// app's AI paths to run end to end in tests and PR previews:
//   - a string input (one-shot "second opinion") gets a fixed short reply
//   - a messages input with tools runs the first tool that needs no arguments, like a model would,
//     then streams a reply through onText that quotes what the tool returned
// Every call is recorded on window.__PEAK_AI_CALLS__ so tests can assert on it.
(function () {
  const calls = (window.__PEAK_AI_CALLS__ = []);
  const firstLine = input => typeof input === "string" ? input : (input.at(-1)?.content ?? "");
  window.__PEAK_AI_STUB__ = {
    label: "AI stub",
    async sample(input, opts = {}) {
      const call = { kind: typeof input === "string" ? "prompt" : "chat", prompt: String(firstLine(input)).slice(0, 200), tools: [] };
      calls.push(call);
      if (typeof input === "string") {
        const text = "Stub second opinion: I agree with the recommendation. The evidence listed supports it, and nothing in the case suggests overriding the agent.";
        opts.onText?.({ text });
        return { text };
      }
      let detail = "";
      const tool = (opts.tools || []).find(t => !(t.inputSchema?.required?.length));
      if (tool) {
        call.tools.push(tool.name);
        const result = await tool.execute({});
        if (result && typeof result === "object" && "balanceGBP" in result) detail = ` Your balance is £${Number(result.balanceGBP).toFixed(2)}.`;
      }
      const text = `Stub reply (no model called). I checked ${tool ? tool.name : "nothing"}.${detail}`;
      opts.onText?.({ text: text.slice(0, Math.ceil(text.length / 2)) });
      opts.onText?.({ text });
      return { text };
    },
  };
})();
