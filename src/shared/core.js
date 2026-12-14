// Peak Energy demo: core (boot, clock, segment switch, helpers, charts, drawer). Views live in views-*.js.
const PE = (window.PE = {});
(function () {
  const S = PeakSim, Cal = S.Cal;
  PE.S = S; PE.Cal = Cal;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const gbp = (n, dp = 0) => (n < 0 ? "−" : "") + "£" + Math.abs(n).toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const gbpk = n => Math.abs(n) >= 1e6 ? (n < 0 ? "−" : "") + "£" + (Math.abs(n) / 1e6).toFixed(Math.abs(n) >= 1e7 ? 0 : 1) + "m" : Math.abs(n) >= 1e4 ? (n < 0 ? "−" : "") + "£" + Math.round(Math.abs(n) / 1e3) + "k" : gbp(n);
  const num = n => Math.round(n).toLocaleString("en-GB");
  const pct = (n, dp = 1) => (n * 100).toFixed(dp) + "%";
  Object.assign(PE, { $, $$, esc, gbp, gbpk, num, pct });

  PE.AG = Object.fromEntries([...AGENTS, ...BIZ_AGENTS].map(a => [a.id, a]));
  PE.KC = { customer: "var(--k-customer)", conductor: "var(--k-conductor)", specialist: "var(--k-specialist)", guardian: "var(--k-guardian)", flex: "var(--k-flex)", business: "var(--k-business)", future: "var(--k-future)" };
  PE.kc = id => (id === "HU" ? "var(--human)" : id === "SYS" ? "var(--dim)" : PE.KC[PE.AG[id]?.kind] ?? "var(--dim)");
  PE.TIERC = ["var(--t0)", "var(--t1)", "var(--t2)"];
  PE.TIERN = ["No model", "Small model", "Large model"];
  PE.STAFF = [
    { name: "Amara Okoye", role: "Customer exceptions" }, { name: "Ben Hughes", role: "Customer exceptions" },
    { name: "Chloe Patel", role: "Billing & metering ops" }, { name: "Dev Sharma", role: "Debt & vulnerability" },
    { name: "Ellen Walsh", role: "Finance & compliance" },
  ];
  PE.BIZ_STAFF = [
    { name: "Grace Lin", role: "Key account managers" }, { name: "Marcus Webb", role: "Key account managers" },
    { name: "Priya Nair", role: "Pricing & credit" }, { name: "Tom Fielding", role: "B2B billing & pass-through" },
  ];
  PE.LINKS = { domain: "https://claude.ai/artifact/7Lyu3ZAM7bkQpmeay7aik4", arch: "https://claude.ai/artifact/HccpjYWpFS3RPhHCRKfqm3" };

  // ---------- state ----------
  PE.state = { playing: false, speed: 1, acc: 0, seg: "res", view: "mission", sel: null, org: null, feedFilter: "all", sample: null, newFeed: new Set(), lastEx: 0, lastBizEx: 0 };
  const ICON = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  };

  // ---------- boot ----------
  PE.boot = function () {
    const sim = (PE.sim = new S.Simulation({ customers: 5000, joiners: 400, seed: 7 }));
    const biz = (PE.biz = new S.BizSim(11));
    sim.on((e, x) => {
      if (e === "feed") PE.state.newFeed.add(x.id);
      if (e === "exception" && x.status === "open" && x.id > PE.state.lastEx) { PE.state.lastEx = x.id; PE.onNewException?.(x, "res"); }
    });
    biz.on((e, x) => { if (e === "exception" && x.status === "open" && x.id > PE.state.lastBizEx) { PE.state.lastBizEx = x.id; PE.onNewException?.(x, "biz"); } });
    const target = Cal.dayFromDate(2025, 12, 1) * 48 + 3; // 1 Dec 2025, 01:30: the first bill run starts live
    const bar = $("#loadbar"), msg = $("#loadmsg");
    // yield with MessageChannel rather than setTimeout: timers are throttled in background or embedded frames
    const mc = typeof MessageChannel !== "undefined" ? new MessageChannel() : { port1: {}, port2: { postMessage: () => setTimeout(step, 0) } };
    const step = () => {
      const t0 = performance.now();
      while (sim.d * 48 + sim.hh < target && performance.now() - t0 < 120) { sim.tick(); biz.tick(); }
      const done = sim.d * 48 + sim.hh;
      bar.style.width = (done / target) * 100 + "%";
      msg.textContent = `Running October and November for 5,000 homes and ${num(biz.sites.length)} business sites: ${Cal.fmtDay(sim.d, true)}…`;
      if (done < target) mc.port2.postMessage(0);
      else { PE.state.lastEx = sim.exSeq; PE.state.lastBizEx = biz.exSeq; finish(); }
    };
    mc.port1.onmessage = step;
    setTimeout(step, 30);
    function finish() {
      PE.state.booted = true;
      $("#loading").classList.add("gone");
      setTimeout(() => $("#loading").remove(), 500);
      const h = location.hash.slice(1);
      PE.state.seg = h.startsWith("b-") ? "biz" : "res";
      PE.buildRail(); PE.setView(h || "mission"); PE.setPlaying(true); PE.updateClock();
      setInterval(loop, 100);
      PE.initAI();
    }
  };

  function loop() {
    const st = PE.state, sim = PE.sim, biz = PE.biz;
    if (st.playing && !sim.done) {
      st.acc += { 1: 0.25, 4: 1, 16: 4, 64: 16 }[st.speed];
      while (st.acc >= 1 && !sim.done) { sim.tick(); biz.tick(); st.acc--; }
      if (sim.done) PE.setPlaying(false);
    }
    PE.updateClock();
    const now = performance.now();
    if (now - (st.lastRender || 0) > (st.speed >= 16 ? 400 : 260)) { st.lastRender = now; PE.views[st.view]?.update?.(); PE.updateBadges(); }
  }

  PE.setPlaying = p => {
    PE.state.playing = p;
    $("#btn-play").innerHTML = p ? ICON.pause : ICON.play;
    $("#btn-play").setAttribute("aria-label", p ? "Pause" : "Play");
  };
  PE.updateClock = () => {
    const sim = PE.sim;
    $("#clk-date").textContent = `${Cal.fmtDow(Math.min(sim.d, 181))} ${Cal.fmtDay(Math.min(sim.d, 181), true)}`;
    $("#clk-time").textContent = sim.done ? "Simulation complete" : `${Cal.fmtHH(sim.hh)} · day ${sim.d + 1} of 182`;
    $("#clk-prog").style.width = ((sim.d * 48 + sim.hh) / (182 * 48)) * 100 + "%";
  };

  // ---------- controls ----------
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-acct]");
    if (t && !e.target.closest(".drawer .dh")) { e.preventDefault(); PE.openCustomer(+t.dataset.acct); return; }
    const o = e.target.closest("[data-org]");
    if (o && !e.target.closest(".drawer .dh")) { e.preventDefault(); PE.openOrg(+o.dataset.org); return; }
    const f = e.target.closest("[data-feed]");
    if (f) { PE.openTrace(+f.dataset.feed, f.dataset.src === "biz" ? "biz" : "res"); return; }
    if (!e.target.closest(".inject")) $("#menu").hidden = true;
  });
  const INJECT = {
    res: [
      ["flexOn", "Switch on the flex layer", "Customer Agents ask battery, EV and heat pump homes for consent"],
      ["ddSpike", "Bacs returns spike", "40 extra Direct Debit failures at the next collection"],
      ["coldSnap", "Cold snap", "Demand +28% for five days; watch bill holds"],
      ["commsOutage", "Smart meter comms outage", "A region goes dark for two days; estimation kicks in"],
      ["hardship", "Customer loses their job", "A missed payment and a disclosure, end to end"],
      ["move", "Customer moves home", "Move in three days, with a new occupier behind them"],
      ["complaint", "High-bill complaint", "Complaint handling, holds and goodwill limits"],
    ],
    biz: [
      ["bigTender", "Large I&C tender", "A £1m+ tender from a broker; pricing approval needed"],
      ["curveDip", "Forward curve drops 6%", "Trading Agent works the dip for flexible-purchasing customers"],
      ["insolvency", "Customer enters administration", "Credit Agent responds to a Gazette notice"],
      ["rebill", "Industry rebill arrives", "Pass-through Agent matches it to contracts"],
      ["dispute", "Invoice dispute from a key account", "Account manager copilot prepares the evidence"],
      ["tightSystem", "Tight evening on the grid", "NESO margin notice: DFS, a BM offer and a triad warning for tomorrow"],
      ["dsoCall", "DSO constraint call", "A local network asks for turn-down in its constraint zone tomorrow"],
      ["genRequest", "Customer wants to run diesel generators", "Guardian blocks it; the account manager decides what to offer"],
    ],
  };
  PE.wireTop = () => {
    $("#btn-play").onclick = () => PE.setPlaying(!PE.state.playing);
    $$("#speed button").forEach(b => (b.onclick = () => { PE.state.speed = +b.dataset.s; $$("#speed button").forEach(x => x.setAttribute("aria-pressed", x === b)); }));
    $$("#speed button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.s === PE.state.speed));
    $("#btn-inject").onclick = e => { e.stopPropagation(); PE.buildMenu(); $("#menu").hidden = !$("#menu").hidden; };
    $("#menu").onclick = e => { const b = e.target.closest("[data-inj]"); if (!b) return; const msg = (PE.state.seg === "biz" ? PE.biz : PE.sim).inject(b.dataset.inj); $("#menu").hidden = true; PE.toast(msg); };
    $$("#seg button").forEach(b => (b.onclick = () => PE.setSeg(b.dataset.seg)));
    document.addEventListener("keydown", e => { if (e.key === " " && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); PE.setPlaying(!PE.state.playing); } if (e.key === "Escape") PE.closeDrawer(); });
  };
  PE.buildMenu = () => { $("#menu").innerHTML = INJECT[PE.state.seg].map(([k, t, s]) => `<button data-inj="${k}"><b>${t}</b><span>${s}</span></button>`).join(""); };

  PE.toast = msg => {
    if (!msg) return;
    const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), 3800);
  };

  // ---------- rail & routing ----------
  const IC = {
    mission: '<path d="M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z"/>',
    runs: '<path d="M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8"/>',
    people: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7M17 4a4 4 0 0 1 0 8M22 21c0-3-2-5.5-4.5-6.5"/>',
    desk: '<path d="M12 2 2 20h20zM12 9v5M12 17h.01"/>',
    journeys: '<path d="M3 6h4l3 6-3 6H3M14 6h7M14 12h7M14 18h7"/>',
    agents: '<rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4M9 12h.01M15 12h.01M9 16h6"/>',
    arch: '<path d="M3 6l9-4 9 4-9 4zM3 12l9 4 9-4M3 18l9 4 9-4"/>',
    flex: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    quote: '<path d="M4 4h16v12H8l-4 4zM8 9h8M8 12h5"/>',
    building: '<path d="M4 21V5l8-3v19M12 21V8l8 3v10M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2M2 21h20"/>',
    chart: '<path d="M3 3v18h18M7 15l4-5 3 3 5-7"/>',
  };
  const RAILS = {
    res: [["mission", "Mission control", IC.mission], ["runs", "Bill runs", IC.runs], ["customers", "Customers", IC.people], ["flex", "Flex", IC.flex], ["desk", "Exception desk", IC.desk], ["journeys", "Journeys", IC.journeys], ["agents", "Agent fleet", IC.agents], ["sep"], ["arch", "Architecture", IC.arch]],
    biz: [["b-mission", "Mission control", IC.mission], ["b-quotes", "Quote desk", IC.quote], ["b-accounts", "Accounts", IC.building], ["b-billing", "Billing validation", IC.runs], ["b-trading", "Forward trading", IC.chart], ["b-flex", "Site flex", IC.flex], ["b-desk", "Business desk", IC.desk], ["b-agents", "Agent fleet", IC.agents], ["sep"], ["arch", "Architecture", IC.arch]],
  };
  PE.buildRail = () => {
    const seg = PE.state.seg;
    $$("#seg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.seg === seg));
    document.body.dataset.seg = seg;
    $("#brand-sub").textContent = seg === "biz" ? "Business operations" : "Residential operations";
    $("#rail").innerHTML = RAILS[seg].map(r => r[0] === "sep" ? '<div class="sep"></div>' : `<button data-v="${r[0]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${r[2]}</svg><span>${r[1]}</span>${/desk$/.test(r[0]) ? '<span class="badge" id="desk-badge">0</span>' : ""}</button>`).join("") +
      (seg === "biz" ? `<div class="foot"><span>${num(PE.biz.orgs.filter(o => o.status !== "prospect").length)} organisations · ${num(PE.biz.sitesLive())} sites live</span><span>Micro to I&amp;C · 14 regions</span><span>Prices illustrative · data synthetic</span></div>` : `<div class="foot"><span>5,000 households · 14 regions</span><span>1 Oct 2025 – 31 Mar 2026</span><span>Data is synthetic</span></div>`);
    $("#rail").onclick = e => { const b = e.target.closest("[data-v]"); if (b) PE.setView(b.dataset.v); };
    if (!PE._wired) { PE.wireTop(); PE._wired = 1; }
  };
  PE.setSeg = seg => {
    if (seg === PE.state.seg) return;
    PE.state.seg = seg; PE.buildRail();
    PE.setView(seg === "biz" ? "b-mission" : "mission");
  };
  PE.setView = v => {
    if (!PE.views[v]) v = PE.state.seg === "biz" ? "b-mission" : "mission";
    if (v.startsWith("b-") && PE.state.seg !== "biz") { PE.state.seg = "biz"; PE.buildRail(); }
    if (!v.startsWith("b-") && v !== "arch" && PE.state.seg !== "res") { PE.state.seg = "res"; PE.buildRail(); }
    PE.state.view = v;
    $$("#rail [data-v]").forEach(b => b.setAttribute("aria-current", b.dataset.v === v));
    $("#main").scrollTop = 0;
    PE.views[v].mount($("#main"));
    PE.views[v].update?.();
    try { history.replaceState(null, "", "#" + v); } catch (_) {}
  };
  PE.updateBadges = () => {
    const src = PE.state.seg === "biz" ? PE.biz : PE.sim;
    const n = src.exceptions.filter(e => e.status === "open").length;
    const b = $("#desk-badge"); if (b) { b.textContent = n; b.style.display = n ? "" : "none"; }
  };
  PE.openCustomer = i => { PE.state.sel = i; PE.closeDrawer(); PE.setView("customers"); };
  PE.openOrg = i => { PE.state.org = i; PE.closeDrawer(); PE.setView("b-accounts"); };

  // ---------- drawer (decision trace) ----------
  PE.openTrace = (id, src = "res") => {
    const sim = src === "biz" ? PE.biz : PE.sim;
    const f = sim.feed.find(x => x.id === id); if (!f) return;
    const a = PE.AG[f.agent];
    const acct = src === "res" && f.acct != null ? PE.sim.accts[f.acct] : null;
    const org = src === "biz" && f.org != null ? PE.biz.orgs[f.org] : null;
    $("#dr-h").innerHTML = `<div class="mono dim" style="font-size:11px">${Cal.fmtDay(f.d, true)} ${Cal.fmtHH(f.hh)} · ${esc(a?.name ?? f.agent)}</div><h3 style="font-size:16px;margin-top:4px">${esc(f.title)}</h3>`;
    const steps = (f.steps || []).map((s, i) => `<div class="step ${s.k}"><i>${i + 1}</i><div><div class="k">${s.k}</div><div class="t">${esc(s.t)}</div></div></div>`).join("");
    $("#dr-b").innerHTML = `
      <p style="margin:0;color:var(--lav)">${esc(f.detail)}</p>
      <div class="legend"><span><span class="tier" style="background:${PE.TIERC[f.tier]}"></span>${PE.TIERN[f.tier]}</span>${f.journey ? `<span>Journey: ${esc(f.journey)}</span>` : ""}${a ? `<span>Autonomy: ${esc(a.autonomy.split(";")[0])}</span>` : ""}</div>
      ${acct ? `<button class="pillbtn" data-acct="${acct.i}">Open ${esc(acct.name)} · ${esc(acct.c.id)}</button>` : ""}
      ${org ? `<button class="pillbtn" data-org="${org.i}">Open ${esc(org.name)} · ${esc(org.id)}</button>` : ""}
      ${steps ? `<div><div class="ch"><span>Decision trace</span><span class="sub">what the agent did</span></div><div class="steps">${steps}</div></div>` : ""}
      ${f.verdict ? `<div class="verdict"><b>POLICY GUARDIAN · ${esc(f.verdict.rule)} · ${esc(f.verdict.decision.toUpperCase())}</b><div style="margin-top:4px">${esc(f.verdict.reason)}</div></div>` : ""}
      ${a ? `<div class="card" style="background:var(--panel2)"><div class="ch"><span>${esc(a.name)}</span><span class="sub">${esc(AGENT_KINDS[a.kind].label)}</span></div><p style="margin:0 0 8px;font-size:13px;color:var(--lav)">${esc(a.job)}</p><div class="mono dim" style="font-size:11px">Model: ${esc(a.model)}</div></div>` : ""}`;
    $("#drawer").classList.add("open");
  };
  PE.closeDrawer = () => $("#drawer").classList.remove("open");
  $("#dr-x").onclick = PE.closeDrawer;

  // ---------- live Claude (sample capability) ----------
  PE.initAI = async () => {
    try {
      if (window.claude && typeof window.claude.use === "function") {
        const s = await window.claude.use("sample");
        if (s) { PE.state.sample = s; $("#ai-status").classList.add("on"); $("#ai-status span").textContent = "Live Claude"; return; }
      }
    } catch (_) {}
    $("#ai-status span").textContent = "AI simulated";
  };
  PE.ask = async (input, opts = {}) => {
    const s = PE.state.sample; if (!s) throw { code: "unavailable" };
    return await s(input, opts);
  };

  // ---------- shared renderers ----------
  /** Feed list HTML for either simulation. */
  PE.feedHTML = (items, src) => items.map(x => `<div class="fi ${x.kind} ${src === "res" && PE.state.newFeed.has(x.id) ? "new" : ""}" data-feed="${x.id}" data-src="${src}" style="--kc:${PE.kc(x.agent)}">
      <span class="bd">${x.agent}</span><div><div class="t">${esc(x.title)}</div><div class="m"><span>${Cal.fmtDay(x.d)} ${Cal.fmtHH(x.hh)}</span><span><span class="tier" style="background:${PE.TIERC[x.tier]}"></span>${PE.TIERN[x.tier]}</span>${x.steps ? "<span>trace ›</span>" : ""}</div></div></div>`).join("") || `<p class="muted">No items yet.</p>`;
  /** Agent fleet tiles for a set of agent definitions against a simulation's counters. */
  PE.fleetHTML = (defs, sim) => {
    const hh = sim.hh, prev = (hh + 47) % 48;
    return defs.map(a => {
      const t = sim.agentTotals[a.id];
      if (!t || a.kind === "future") return `<div class="ag future" style="--kc:${PE.KC.future}"><div class="top2"><span class="bd">${a.id}</span><span class="nm">${esc(a.name)}</span></div><div class="st"><span>Next phase</span></div></div>`;
      const now = t.recent[prev] || 0;
      const series = []; for (let k = 0; k < 48; k++) series.push(t.recent[(hh + k) % 48] || 0);
      const today = t.recent.slice(0, hh).reduce((x, y) => x + y, 0);
      return `<div class="ag ${now ? "busy" : ""}" data-ag="${a.id}" style="--kc:${PE.KC[a.kind]}" title="${esc(a.job)}">
        <div class="top2"><span class="bd">${a.id}</span><span class="nm">${esc(a.name)}</span><span class="dot"></span></div>
        ${PE.spark(series, PE.KC[a.kind])}
        <div class="st"><span>${now ? num(now) + " now" : "idle"}</span><span>${num(today)} today</span></div></div>`;
    }).join("");
  };

  // ---------- charts ----------
  PE.canvas = (c, h) => {
    const dpr = window.devicePixelRatio || 1, w = c.parentElement.clientWidth;
    c.style.height = h + "px"; c.width = Math.max(10, w * dpr); c.height = h * dpr;
    const g = c.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    return { g, w, h };
  };
  /** Bars (stacked) with optional line overlays. series: [{v:[], color}] ; line: {v, color, min?, max?, label} or array of them */
  PE.barChart = (c, o) => {
    const { g, w, h } = PE.canvas(c, o.h ?? 160);
    const lines = o.line ? (Array.isArray(o.line) ? o.line : [o.line]) : [];
    const pl = o.padL ?? 44, pr = o.padR ?? (lines.length ? 34 : 8), pt = 8, pb = 20;
    const n = o.n ?? (o.series[0] ? o.series[0].v.length : lines[0].v.length); if (!n) return;
    let max = o.max ?? 0, min = 0;
    for (let i = 0; i < n; i++) { let p = 0, q = 0; for (const s of o.series) { const v = s.v[i] || 0; if (v >= 0) p += v; else q += v; } max = Math.max(max, p); min = Math.min(min, q); }
    if (o.shareAxis) for (const L of lines) for (const v of L.v) if (v != null) { max = Math.max(max, v); min = Math.min(min, v); }
    max = max * 1.08 || 1;
    const H = h - pt - pb, y = v => pt + H * (max - v) / (max - min), bw = (w - pl - pr) / n;
    g.font = "10px Roboto Mono, monospace"; g.fillStyle = "#6f7398"; g.strokeStyle = "rgba(222,218,244,.08)"; g.lineWidth = 1;
    for (let k = 0; k <= 3; k++) { const v = min + (max - min) * k / 3, yy = y(v); g.beginPath(); g.moveTo(pl, yy); g.lineTo(w - pr, yy); g.stroke(); g.textAlign = "right"; g.fillText(o.fmt ? o.fmt(v) : Math.round(v), pl - 5, yy + 3); }
    if (o.shade) for (const [a, b, col] of o.shade) { g.fillStyle = col; g.fillRect(pl + a * bw, pt, (b - a) * bw, H); }
    for (let i = 0; i < n; i++) {
      let p = 0, q = 0;
      for (const s of o.series) {
        const v = s.v[i] || 0; if (!v) continue;
        g.fillStyle = typeof s.color === "function" ? s.color(i) : s.color;
        if (v >= 0) { g.fillRect(pl + i * bw + bw * 0.12, y(p + v), bw * 0.76, y(p) - y(p + v)); p += v; }
        else { g.fillRect(pl + i * bw + bw * 0.12, y(q), bw * 0.76, y(q + v) - y(q)); q += v; }
      }
    }
    for (const L of lines) {
      const lm = o.shareAxis ? max : (L.max ?? Math.max(...L.v.filter(x => x != null)) * 1.1), lmin = o.shareAxis ? min : (L.min ?? 0);
      g.strokeStyle = L.color; g.lineWidth = L.width ?? 1.6; g.setLineDash(L.dash ?? []); g.beginPath();
      let started = false;
      L.v.forEach((v, i) => { if (v == null) return; const xx = pl + (i + 0.5) * bw, yy = pt + H * (lm - v) / (lm - lmin); started ? g.lineTo(xx, yy) : g.moveTo(xx, yy); started = true; });
      g.stroke(); g.setLineDash([]); g.fillStyle = L.color; g.textAlign = "left"; if (L.label) g.fillText(L.label, w - pr + 4, pt + 8);
      if (L.marks) for (const [i, col] of L.marks) { const v = L.v[i]; if (v == null) continue; const xx = pl + (i + 0.5) * bw, yy = pt + H * (lm - v) / (lm - lmin); g.fillStyle = col; g.beginPath(); g.arc(xx, yy, 3.5, 0, 7); g.fill(); }
    }
    g.fillStyle = "#6f7398"; g.textAlign = "center";
    if (o.labels) o.labels.forEach(([i, t]) => g.fillText(t, pl + (i + 0.5) * bw, h - 5));
    if (o.marker != null) { g.strokeStyle = "#eef0ff"; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(pl + o.marker * bw, pt); g.lineTo(pl + o.marker * bw, pt + H); g.stroke(); g.setLineDash([]); }
  };
  PE.spark = (vals, color, w = 150, h = 22) => {
    const max = Math.max(1, ...vals), n = vals.length, bw = w / n;
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${vals.map((v, i) => v ? `<rect x="${(i * bw).toFixed(1)}" y="${(h - (v / max) * h).toFixed(1)}" width="${Math.max(1, bw - 0.6).toFixed(1)}" height="${((v / max) * h).toFixed(1)}" fill="${color}" opacity="${0.35 + 0.65 * (v / max)}"/>` : "").join("")}</svg>`;
  };
  window.addEventListener("resize", () => PE.views[PE.state.view]?.resize?.());
})();
