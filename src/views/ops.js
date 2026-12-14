// Views: Mission control, Bill runs, Exception desk.
(function () {
  const { $, $$, esc, gbp, num, pct, Cal } = PE;
  PE.views = PE.views || {};
  const sim = () => PE.sim;

  // ======================= MISSION CONTROL =======================
  const REG_POS = { P: [3, 1], N: [3, 2], G: [3, 3], F: [4, 3], D: [2, 4], M: [4, 4], K: [2, 5], E: [3, 5], B: [4, 5], A: [5, 5], L: [2, 6], H: [3, 6], C: [4, 6], J: [5, 6] };
  let lastFeedRendered = 0;
  PE.views.mission = {
    mount(el) {
      el.innerHTML = `<div class="view">
        <div class="vhead"><div><h1>Mission control</h1><p>5,000 households run by 18 agent types and five people. Everything below is live: press play, change speed, or inject an event from the top bar.</p></div></div>
        <div class="kpis" id="mc-kpis"></div>
        <div class="grid g-mc">
          <div class="card"><div class="ch"><span>Agent fleet</span><span class="sub" id="mc-fleet-sub">tasks this half-hour</span></div><div class="fleet" id="mc-fleet"></div></div>
          <div class="card"><div class="ch"><span>Live decisions</span><div class="ftabs" id="mc-ftabs"><button data-f="all">All</button><button data-f="escalate">Escalations</button><button data-f="human">People</button><button data-f="policy">Guardian</button></div></div><div class="feed" id="mc-feed"></div></div>
        </div>
        <div class="grid g-mc2">
          <div class="card"><div class="ch"><span>Today's operations</span><span class="sub" id="mc-today"></span></div><div class="dayline" id="mc-day"></div></div>
          <div class="card"><div class="ch"><span>Customers by region</span><span class="sub">on supply · arrears</span></div><div class="gbmap" id="mc-map"></div></div>
          <div class="card"><div class="ch"><span>How work gets done</span><span class="sub">since 1 Oct</span></div><div id="mc-paths"></div></div>
        </div>
        <div class="grid g2">
          <div class="card"><div class="ch"><span>Portfolio demand, last 45 days</span><span class="sub">MWh/day · temperature</span></div><canvas class="chart" id="mc-c1"></canvas><div class="legend" style="margin-top:6px"><span><i style="background:#699bfb"></i>Electricity import</span><span><i style="background:#b9b3e6"></i>Gas</span><span><i style="background:#4ade80"></i>Solar export</span><span><i style="background:#f2b45a"></i>Temperature °C</span></div></div>
          <div class="card"><div class="ch"><span>Billed and collected, last 45 days</span><span class="sub">£ per day</span></div><canvas class="chart" id="mc-c2"></canvas><div class="legend" style="margin-top:6px"><span><i style="background:#5a76ff"></i>Billed</span><span><i style="background:#aae2e5"></i>Collected by Direct Debit</span><span><i style="background:#f87171"></i>Failed collections (count)</span></div></div>
        </div></div>`;
      $("#mc-ftabs").onclick = e => { const b = e.target.closest("button"); if (!b) return; PE.state.feedFilter = b.dataset.f; lastFeedRendered = 0; this.feed(true); };
      $("#mc-fleet").onclick = e => { const t = e.target.closest("[data-ag]"); if (t) { PE.state.agentSel = t.dataset.ag; PE.setView("agents"); } };
      this.map(true); this.charts(); lastFeedRendered = 0;
    },
    update() {
      if (!$("#mc-kpis")) return;
      this.kpis(); this.fleet(); this.feed(); this.day(); this.map(); this.paths();
      if (sim().hh === 0 || !this._c) { this.charts(); this._c = 1; }
    },
    resize() { this.charts(); },
    kpis() {
      const s = sim(), T = s.totals(), m = s.metrics;
      const live = s.liveCount();
      const mStart = s.d - Cal.dayOfMonth(Math.min(s.d, 181)) + 1;
      let billed = 0; for (let d = Math.max(0, mStart); d <= s.d && d < m.length; d++) billed += m[d].billed;
      const today = m[Math.min(s.d, m.length - 1)];
      const tt = today.tasks, tsum = tt[0] + tt[1] + tt[2] || 1;
      const open = s.exceptions.filter(e => e.status === "open").length;
      const arrearsN = s.accts.filter(a => a.arrearsSince != null).length, arrearsGBP = s.accts.reduce((x, a) => x + (a.arrearsSince != null ? a.missed : 0), 0);
      $("#mc-kpis").innerHTML = [
        ["Customers on supply", num(live), `${num(s.accts.length)} accounts incl. joiners and movers`, ""],
        ["Cases with no person involved", pct(T.automation), `${num(T.cases)} cases · ${num(T.exceptions)} needed a person`, "a"],
        ["Waiting for a person", num(open), `5 people on the exception desk`, "h"],
        [`Billed in ${Cal.monthLabel(Cal.monthIndex(Math.min(s.d, 181)))}`, gbp(billed), `${num(m.slice(Math.max(0, mStart), s.d + 1).reduce((x, y) => x + y.bills, 0))} bills issued`, ""],
        ["Customers in arrears", num(arrearsN), `${gbp(arrearsGBP)} outstanding`, ""],
        ["Agent tasks today", num(tsum), `<div class="tierbar">${tt.map((v, i) => `<i style="width:${(v / tsum) * 100}%;background:${PE.TIERC[i]}"></i>`).join("")}</div><span class="mono" style="font-size:10.5px">${pct(tt[0] / tsum, 0)} no model · ${pct(tt[1] / tsum, 1)} small · ${pct(tt[2] / tsum, 2)} large</span>`, "ok"],
      ].map(([l, v, sub, c]) => `<div class="kpi ${c}"><span class="l">${l}</span><span class="v">${v}</span><span class="s">${sub}</span></div>`).join("");
    },
    fleet() {
      const s = sim(), hh = s.hh;
      const prev = (hh + 47) % 48;
      $("#mc-fleet").innerHTML = AGENTS.map(a => {
        if (a.kind === "future") return `<div class="ag future" style="--kc:${PE.KC.future}"><div class="top2"><span class="bd">${a.id}</span><span class="nm">${esc(a.name)}</span></div><div class="st"><span>Flex layer · next phase</span></div></div>`;
        const t = s.agentTotals[a.id];
        const now = t.recent[prev] || 0;
        const series = []; for (let k = 0; k < 48; k++) series.push(t.recent[(hh + k) % 48] || 0);
        const today = t.recent.slice(0, hh).reduce((x, y) => x + y, 0);
        return `<div class="ag ${now ? "busy" : ""}" data-ag="${a.id}" style="--kc:${PE.KC[a.kind]}" title="${esc(a.job)}">
          <div class="top2"><span class="bd">${a.id}</span><span class="nm">${esc(a.name)}</span><span class="dot"></span></div>
          ${PE.spark(series, PE.KC[a.kind])}
          <div class="st"><span>${now ? num(now) + " now" : "idle"}</span><span>${num(today)} today</span></div></div>`;
      }).join("");
    },
    feed(force) {
      const s = sim(), f = PE.state.feedFilter;
      const last = s.feed.length ? s.feed[s.feed.length - 1].id : 0;
      if (!force && last === lastFeedRendered) return;
      lastFeedRendered = last;
      $$("#mc-ftabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === f));
      const items = s.feed.filter(x => f === "all" ? x.kind !== "system" || true : x.kind === f).slice(-60).reverse();
      $("#mc-feed").innerHTML = items.map(x => `<div class="fi ${x.kind} ${PE.state.newFeed.has(x.id) ? "new" : ""}" data-feed="${x.id}" style="--kc:${PE.kc(x.agent)}">
        <span class="bd">${x.agent}</span><div><div class="t">${esc(x.title)}</div><div class="m"><span>${Cal.fmtDay(x.d)} ${Cal.fmtHH(x.hh)}</span><span><span class="tier" style="background:${PE.TIERC[x.tier]}"></span>${PE.TIERN[x.tier]}</span>${x.steps ? "<span>trace ›</span>" : ""}</div></div></div>`).join("") || `<p class="muted">No items yet.</p>`;
      PE.state.newFeed.clear();
    },
    day() {
      const s = sim(), hh = s.hh, wd = Cal.isWorkingDay(Math.min(s.d, 181));
      const lanes = [
        ["Smart reads", [[0, 48]], "#699bfb"], ["Bill run", [[4, 15]], "#5a76ff"], ["DD collection", wd ? [[12, 13.5]] : [], "#aae2e5"],
        ["Bacs returns", wd ? [[18, 19]] : [], "#f87171"], ["Contacts", [[16, 43]], "#b9b3e6"], ["Agent reviews", [[20, 21], [23, 24]], "#4ade80"],
        ["People on shift", wd ? [[16, 36]] : [], "#f2b45a"],
      ];
      const W = x => (x / 48) * 100;
      $("#mc-today").textContent = `${Cal.fmtDow(Math.min(s.d, 181))} ${Cal.fmtDay(Math.min(s.d, 181))}${wd ? "" : " · non-working day"}`;
      $("#mc-day").innerHTML = lanes.map(([n, segs, c], i) => `<div class="lab" style="top:${i * 14}px">${n}</div><div class="lane" style="top:${i * 14 + 2}px;height:10px">${segs.map(([a, b]) => `<div class="seg" style="left:${W(a)}%;width:${W(b - a)}%;background:${c};opacity:${hh >= a && hh < b ? 1 : hh >= b ? 0.35 : 0.55}"></div>`).join("")}</div>`).join("") +
        `<div class="lane" style="top:0;height:100px;pointer-events:none"><div class="now" style="left:${W(hh)}%"></div></div><div class="axis"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>`;
    },
    map(full) {
      const s = sim();
      const by = {}; for (const r of S_REG()) by[r.id] = { live: 0, arr: 0 };
      for (const a of s.accts) { const b = by[a.c.region.id]; if (s.onSupply(a, Math.min(s.d, 181))) b.live++; if (a.arrearsSince != null) b.arr++; }
      const recent = new Set(s.feed.slice(-12).filter(x => x.acct != null).map(x => s.accts[x.acct].c.region.id));
      const max = Math.max(...Object.values(by).map(x => x.live));
      $("#mc-map").innerHTML = S_REG().map(r => { const b = by[r.id], [c, rw] = REG_POS[r.id], k = b.live / max; return `<div class="rg" style="grid-column:${c};grid-row:${rw};background:rgba(90,118,255,${0.1 + 0.35 * k})"><b>${esc(r.name)}</b><span>${num(b.live)} · <span style="color:${b.arr ? "var(--bad)" : "inherit"}">${b.arr}</span></span><i class="ping ${recent.has(r.id) ? "on" : ""}"></i></div>`; }).join("");
    },
    paths() {
      const s = sim(), T = s.totals(), all = T.tiers[0] + T.tiers[1] + T.tiers[2];
      const rows = [["No model (deterministic)", T.tiers[0], "var(--t0)"], ["Small model", T.tiers[1], "var(--t1)"], ["Large model", T.tiers[2], "var(--t2)"], ["Human decision", T.exceptions, "var(--human)"]];
      $("#mc-paths").innerHTML = `<div class="jsteps">${rows.map(([n, v, c]) => `<div class="js" style="grid-template-columns:140px minmax(0,1fr) 70px"><span>${n}</span><span class="tr"><span class="fl" style="display:block;width:${Math.max(0.6, (v / all) * 100)}%;background:${c}"></span></span><b>${num(v)}</b></div>`).join("")}</div>
        <p class="muted" style="font-size:12px;margin:12px 0 0">${num(all)} agent tasks so far; ${pct(T.tiers[0] / all, 1)} needed no model at all. People spent ${num(T.humanMin / 60)} hours on ${num(T.exceptions)} decisions, about ${(T.humanMin / Math.max(1, s.d) / 5).toFixed(0)} minutes each per day.</p>`;
    },
    charts() {
      const s = sim(), end = Math.min(s.d, 181), start = Math.max(0, end - 44), n = end - start;
      if (n < 2 || !$("#mc-c1")) return;
      const imp = [], gas = [], exp = [], temp = [], billed = [], coll = [], fail = [], labels = [];
      for (let d = start; d < end; d++) {
        let i = 0, g = 0, x = 0;
        for (let k = 0; k < s.accts.length; k++) { const q = k * 182 + d; i += s.impK[q]; g += s.gasK[q]; x += s.expK[q]; }
        imp.push(i / 1000); gas.push(g / 1000); exp.push(-x / 1000); temp.push(PE.S.TEMP[d]);
        billed.push(s.metrics[d].billed); coll.push(s.metrics[d].collected); fail.push(s.metrics[d].ddFailed);
        if (Cal.dayOfMonth(d) === 1 || d === start) labels.push([d - start, Cal.fmtDay(d)]);
      }
      PE.barChart($("#mc-c1"), { h: 170, series: [{ v: gas, color: "#b9b3e6" }, { v: imp, color: "#699bfb" }, { v: exp, color: "#4ade80" }], line: { v: temp, color: "#f2b45a", min: -4, max: 16, label: "°C" }, labels });
      PE.barChart($("#mc-c2"), { h: 170, series: [{ v: billed, color: "#5a76ff" }], line: { v: coll, color: "#aae2e5", label: "" , max: Math.max(...billed, ...coll) * 1.08 }, fmt: v => "£" + (v / 1000).toFixed(0) + "k", labels });
    },
  };
  const S_REG = () => PE.S.REGIONS;

  // ======================= BILL RUNS =======================
  let selRun = null, raf = 0;
  PE.views.runs = {
    mount(el) {
      selRun = null;
      el.innerHTML = `<div class="view">
        <div class="vhead"><div><h1>Bill runs</h1><p>Every day at 02:00 the Billing Run Agent takes that day's cohort through six stages. Most bills go straight through; the Policy Guardian holds outliers, the agent explains and releases most of them, and only the unexplained ones reach billing ops.</p></div><div id="br-status"></div></div>
        <div class="pipe" id="br-pipe"></div>
        <div class="flow"><canvas id="br-flow"></canvas></div>
        <div class="grid g2">
          <div class="card"><div class="ch"><span>Holds in this run</span><span class="sub" id="br-hsub"></span></div><div class="scroll" style="max-height:330px"><table class="tbl"><thead><tr><th>Customer</th><th>Why it was held</th><th>What the agent did</th></tr></thead><tbody id="br-holds"></tbody></table></div></div>
          <div class="card"><div class="ch"><span>Run calendar</span><span class="sub">colour = £ billed · select a day</span></div><div class="heat" id="br-heat"></div><div class="legend" style="margin-top:10px"><span>Oct → Mar, one square per daily run</span></div></div>
        </div>
        <div class="card"><div class="ch"><span>Recent runs</span><span class="sub">last 14 days</span></div><div class="scroll"><table class="tbl"><thead><tr><th>Run</th><th>Date</th><th class="r">Accounts</th><th class="r">Bills</th><th class="r">Statements</th><th class="r">Billed</th><th class="r">Held</th><th class="r">Agent resolved</th><th class="r">To a person</th><th>Status</th></tr></thead><tbody id="br-hist"></tbody></table></div></div>
      </div>`;
      $("#br-heat").onclick = e => { const t = e.target.closest("[data-run]"); if (t) { selRun = t.dataset.run; this.update(); } };
      $("#br-hist").onclick = e => { const t = e.target.closest("[data-run]"); if (t) { selRun = t.dataset.run; this.update(); } };
      cancelAnimationFrame(raf); this.anim();
    },
    run() { const s = sim(); return (selRun && s.runs.find(r => r.id === selRun)) || s.runs[s.runs.length - 1]; },
    update() {
      if (!$("#br-pipe")) { cancelAnimationFrame(raf); return; }
      const s = sim(), r = this.run(); if (!r) return;
      const live = r.d === s.d && r.doneHH == null;
      const st = r.stage, c = r.counts;
      $("#br-status").innerHTML = `<span class="chip ${live ? "onboarding" : "live"}">${live ? "In flight · " + r.stageNames[st] : "Complete"}</span> <span class="mono muted" style="font-size:12px">${r.id} · ${Cal.fmtDow(r.d)} ${Cal.fmtDay(r.d, true)}</span>`;
      const stages = [
        [r.stageNames[0], num(c.reads), "accounts with all reads in", "BR · MD"],
        [r.stageNames[1], num(c.rated), "rated half-hour by half-hour", "BR"],
        [r.stageNames[2], num(c.validated + c.held), `${c.held} held by the Guardian`, "PG"],
        [r.stageNames[3], `${c.autoResolved}/${c.held}`, `${c.escalated} to billing ops`, "BR → people"],
        [r.stageNames[4], num(c.issued + c.statements), `${c.issued} bills · ${c.statements} prepay statements`, "BR · FI · CC"],
        [r.stageNames[5], gbp(r.billed), "posted to the ledger", "FI"],
      ];
      $("#br-pipe").innerHTML = stages.map(([n, v, sub, ag], i) => `<div class="stage ${i < st || r.doneHH != null ? "done" : i === st && live ? "active" : ""}"><span class="sn">${i + 1} · ${esc(n)}</span><span class="sv">${i <= st || r.doneHH != null ? v : "–"}</span><span class="ss">${esc(sub)}</span><span class="ag-mini">${ag}</span></div>`).join("");
      $("#br-hsub").textContent = `${r.holds.length} held · ${r.holds.filter(h => h.escalated).length} escalated`;
      $("#br-holds").innerHTML = r.holds.map(h => { const a = s.accts[h.acct]; return `<tr><td><a href="#" data-acct="${a.i}" style="color:var(--fg)">${esc(a.name)}</a><div class="mono dim" style="font-size:10.5px">${esc(a.c.id)} · ${esc(PE.S.SEGMENT_LABEL[a.c.segment])}</div></td><td>${esc(h.reason)}</td><td>${h.escalated ? '<span class="chip psr">Sent to billing ops</span>' : esc(h.resolution || "Reviewing…")}</td></tr>`; }).join("") || `<tr><td colspan="3" class="muted">No holds in this run.</td></tr>`;
      const runs = s.runs, maxB = Math.max(1, ...runs.map(x => x.billed));
      const cur = this.run();
      $("#br-heat").innerHTML = Array.from({ length: 182 }, (_, d) => { const x = runs.find(q => q.d === d); return `<div ${x ? `data-run="${x.id}"` : ""} class="${x && cur && x.id === cur.id ? "sel" : ""}" title="${Cal.fmtDay(d)}${x ? ": " + gbp(x.billed) + ", " + x.counts.held + " held" : ""}" style="${x ? `background:rgba(90,118,255,${0.15 + 0.85 * (x.billed / maxB)})` : d <= s.d ? "" : "opacity:.35"}"></div>`; }).join("");
      $("#br-hist").innerHTML = runs.slice(-14).reverse().map(x => `<tr class="click" data-run="${x.id}"><td class="mono">${x.id}</td><td>${Cal.fmtDay(x.d)}</td><td class="r num">${num(x.accts.length)}</td><td class="r num">${num(x.counts.issued)}</td><td class="r num">${num(x.counts.statements)}</td><td class="r num">${gbp(x.billed)}</td><td class="r num">${x.counts.held}</td><td class="r num">${x.counts.autoResolved}</td><td class="r num" style="color:${x.counts.escalated ? "var(--human)" : "inherit"}">${x.counts.escalated}</td><td>${x.doneHH != null ? '<span class="chip live">Complete</span>' : '<span class="chip onboarding">In flight</span>'}</td></tr>`).join("");
    },
    anim() {
      const c = $("#br-flow"); if (!c) return;
      const dots = []; let t0 = performance.now();
      const frame = now => {
        if (!$("#br-flow")) return;
        const { g, w, h } = PE.canvas(c, 56);
        const s = sim(), r = this.run();
        const live = r && r.d === s.d && r.doneHH == null && PE.state.playing;
        for (let k = 1; k < 6; k++) { g.strokeStyle = "rgba(222,218,244,.10)"; g.beginPath(); g.moveTo((w * k) / 6, 6); g.lineTo((w * k) / 6, h - 6); g.stroke(); }
        if (live && now - t0 > 40) { t0 = now; for (let q = 0; q < 3; q++) dots.push({ x: 0, y: 8 + Math.random() * (h - 16), v: 0.6 + Math.random() * 1.1, held: Math.random() < 0.05 }); }
        const stopX = r ? ((r.stage + 1) / 6) * w : w;
        for (const d of dots) {
          const lim = d.held ? Math.min(stopX, (w * 4) / 6) - 6 : stopX - 4;
          d.x = Math.min(lim, d.x + d.v * 2.2);
          g.fillStyle = d.held ? "#f2b45a" : "#aae2e5"; g.globalAlpha = 0.85; g.beginPath(); g.arc(d.x, d.y, 2.2, 0, 7); g.fill();
        }
        g.globalAlpha = 1;
        while (dots.length > 340) dots.shift();
        if (!live && r && r.doneHH != null) dots.length = 0;
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    },
  };

  // ======================= EXCEPTION DESK =======================
  const aiNotes = {};
  PE.onNewException = (ex, seg = "res") => { if (!PE.state.booted || seg !== PE.state.seg) return; if (PE.state.view !== (seg === "biz" ? "b-desk" : "desk")) PE.toast(`New for ${ex.role}: ${ex.title}`); };
  PE.views.desk = {
    mount(el) {
      el.innerHTML = `<div class="view">
        <div class="vhead"><div><h1>Exception desk</h1><p>The only work that reaches a person: decisions the rules reserve for a human, and cases an agent couldn't resolve within its authority. Each arrives with the agent's recommendation, an alternative and the evidence.</p></div>
          <div class="toggle" id="dk-mode"><button data-m="auto">Simulated staff</button><button data-m="you">You're on shift</button></div></div>
        <div class="staffrow" id="dk-staff"></div>
        <div class="grid g-mc">
          <div><div class="ch" style="margin-bottom:10px"><span>Waiting for a decision</span><span class="sub" id="dk-sub"></span></div><div class="exq" id="dk-q"></div></div>
          <div class="card"><div class="ch"><span>Recently decided</span><span class="sub">by people</span></div><div class="scroll" style="max-height:640px"><table class="tbl"><thead><tr><th>Decision</th><th>By</th><th>When</th></tr></thead><tbody id="dk-done"></tbody></table></div></div>
        </div></div>`;
      $("#dk-mode").onclick = e => { const b = e.target.closest("button"); if (!b) return; sim().autoStaff = b.dataset.m === "auto"; this.update(true); PE.toast(sim().autoStaff ? "Simulated staff will pick up the queue." : "You're on shift: decisions wait for you."); };
      $("#dk-q").onclick = e => {
        const b = e.target.closest("[data-act]"); if (!b) return;
        const id = +b.dataset.id;
        if (b.dataset.act === "ai") return this.askAI(id);
        sim().resolveException(id, b.dataset.act, "you"); PE.toast(b.dataset.act === "approve" ? "Approved. The agent carries it out." : "Alternative chosen. The agent carries it out."); this.update(true);
      };
      this._sig = ""; this.update(true);
    },
    update(force) {
      if (!$("#dk-q")) return;
      const s = sim();
      $$("#dk-mode button").forEach(b => b.setAttribute("aria-pressed", (b.dataset.m === "auto") === s.autoStaff));
      const open = s.exceptions.filter(e => e.status === "open");
      const sig = open.map(e => e.id).join(",") + "|" + s.exceptions.length + "|" + Object.keys(aiNotes).length;
      const today = Math.min(s.d, 181);
      $("#dk-staff").innerHTML = PE.STAFF.map(p => {
        const mine = s.exceptions.filter(e => e.role === p.role);
        const share = s.staff[p.role] || 1;
        const openN = mine.filter(e => e.status === "open").length / share;
        const minToday = mine.filter(e => e.resolvedD === today).reduce((x, e) => x + e.minutes, 0) / share;
        return `<div class="person"><div style="display:flex;gap:10px;align-items:center"><span class="av">${p.name.split(" ").map(w => w[0]).join("")}</span><div><b>${esc(p.name)}</b><br><span>${esc(p.role)}</span></div></div>
          <span>${openN.toFixed(openN % 1 ? 1 : 0)} waiting · ${Math.round(minToday)} min today</span><div class="load"><i style="width:${Math.min(100, (minToday / 450) * 100)}%"></i></div></div>`;
      }).join("");
      $("#dk-sub").textContent = `${open.length} open · ${s.exceptions.length} raised since 1 Oct`;
      if (!force && sig === this._sig) return;
      this._sig = sig;
      $("#dk-q").innerHTML = open.slice().reverse().map(e => {
        const a = e.acct != null ? s.accts[e.acct] : null;
        const ageH = ((s.d * 48 + s.hh) - (e.d * 48 + e.hh)) / 2;
        return `<article class="ex ${e.id > (this._seen || 0) ? "new" : ""}">
          <div class="h"><h3>${esc(e.title)}</h3><span class="meta"><span>${esc(e.role)}</span><span>${ageH < 1 ? "just now" : Math.round(ageH) + "h ago"}</span><span>raised by ${esc(PE.AG[e.agent]?.name ?? e.agent)}</span><span>rule ${esc(e.rule)}</span></span></div>
          <p>${esc(e.summary)}</p>
          <div class="rec"><div class="r1"><b>Agent recommends</b>${esc(e.recommendation)}</div><div class="r2"><b>Alternative</b>${esc(e.alternative)}</div></div>
          <div class="ev">${e.evidence.map(x => `<span>${esc(x)}</span>`).join("")}</div>
          ${aiNotes[e.id] ? `<div class="ai-note">${esc(aiNotes[e.id])}</div>` : ""}
          <div class="acts"><button class="pillbtn pri" data-act="approve" data-id="${e.id}">Approve recommendation</button><button class="pillbtn" data-act="override" data-id="${e.id}">Choose alternative</button><button class="pillbtn" data-act="ai" data-id="${e.id}">${PE.state.sample ? "Ask Claude for a second opinion" : "Explain this case"}</button>${a ? `<button class="pillbtn" data-acct="${a.i}">Open ${esc(a.name)}</button>` : ""}</div>
        </article>`;
      }).join("") || `<div class="card muted">Nothing waiting. The agents are handling everything inside their authority.</div>`;
      this._seen = Math.max(this._seen || 0, ...open.map(e => e.id), 0);
      const done = s.exceptions.filter(e => e.status !== "open").slice(-40).reverse();
      $("#dk-done").innerHTML = done.map(e => `<tr><td>${esc(e.title)}<div class="dim" style="font-size:11.5px">${e.status === "approved" ? "Approved: " + esc(e.recommendation) : "Alternative: " + esc(e.alternative)}</div></td><td>${esc(e.resolvedBy)}</td><td class="mono dim" style="font-size:11px;white-space:nowrap">${Cal.fmtDay(e.resolvedD)} ${Cal.fmtHH(e.resolvedHH)}</td></tr>`).join("");
    },
    async askAI(id) {
      const s = sim(), e = s.exceptions.find(x => x.id === id); if (!e) return;
      const a = e.acct != null ? s.accts[e.acct] : null;
      const ctx = a ? `Customer: ${a.name} (${a.c.id}), ${PE.S.SEGMENT_LABEL[a.c.segment]}, ${a.c.region.name}. Balance £${a.balance.toFixed(2)}. PSR: ${a.psr.join(", ") || "none"}. Memory: ${a.memory.map(m => m.kind + ": " + m.text).join("; ")}. Recent timeline: ${a.timeline.slice(-8).map(t => Cal.fmtDay(t.d) + " " + t.type + " " + t.text).join("; ")}.` : "";
      aiNotes[id] = "Thinking…"; this.update(true);
      if (!PE.state.sample) {
        aiNotes[id] = `Why this reached a person: ${e.summary} Policy rule ${e.rule} reserves it for ${e.role}. The recommendation follows the evidence listed; choose the alternative if you know something the agent doesn't.`;
        this.update(true); return;
      }
      try {
        const res = await PE.ask(`You are a senior reviewer at Peak Energy, a UK domestic energy supplier (fictional). An AI agent has escalated a case to a human. Give a crisp second opinion in under 90 words: whether you agree with the recommendation, the single most important risk, and one thing to check. Plain English, no headings.\n\nCase: ${e.title}\nSummary: ${e.summary}\nRule: ${e.rule}\nAgent recommends: ${e.recommendation}\nAlternative: ${e.alternative}\nEvidence: ${e.evidence.join("; ")}\n${ctx}`, { modelTier: "default", cache: false, onText: ({ text }) => { aiNotes[id] = text; this.update(true); } });
        aiNotes[id] = res.text; this.update(true);
      } catch (err) { aiNotes[id] = err?.code === "rate_limited" ? "Claude is busy right now; try again in a minute." : "Live Claude isn't available in this view."; this.update(true); }
    },
  };
})();
