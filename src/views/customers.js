// Views: Customers (360 + live chat), Journeys, Agent fleet, Architecture, Flex.
(function () {
  const { $, $$, esc, gbp, num, pct, Cal } = PE;
  const sim = () => PE.sim;
  const fmt2 = n => gbp(n, 2);

  // ======================= CUSTOMERS =======================
  const FILTERS = [["all", "All"], ["live", "On supply"], ["onboarding", "Onboarding"], ["leaving", "Leaving"], ["arrears", "Arrears"], ["psr", "PSR"], ["prepay", "Prepay"], ["unnamed", "Unnamed"], ["ev", "EV"], ["hp", "Heat pump"]];
  let cf = { q: "", f: "all", psr: false }, tab = "usage", hhDay = null;
  PE.chats = {};
  const statusOf = a => a.unnamed && a.status === "live" ? "unnamed" : a.status;
  function match(a) {
    const q = cf.q.trim().toLowerCase();
    if (q && !(a.name.toLowerCase().includes(q) || a.c.id.toLowerCase().includes(q) || a.c.postcode.toLowerCase().includes(q))) return false;
    if (cf.psr && !a.psr.length) return false;
    switch (cf.f) {
      case "live": return a.status === "live"; case "onboarding": return a.status === "onboarding" || a.status === "pending";
      case "leaving": return a.status === "leaving" || a.status === "final"; case "arrears": return a.arrearsSince != null;
      case "psr": return a.psr.length > 0; case "prepay": return !!a.payg; case "unnamed": return a.unnamed;
      case "ev": return !!a.c.load.ev; case "hp": return !!a.c.load.hp;
    }
    return a.status !== "pending";
  }
  function pickDefault() {
    const s = sim();
    const cands = s.accts.filter(a => a.arrearsSince != null && a.status === "live" && a.memory.some(m => m.kind === "signal"));
    return (cands[0] ?? s.accts.find(a => a.c.load.hp && a.status === "live") ?? s.accts[0]).i;
  }
  PE.views.customers = {
    mount(el) {
      if (PE.state.sel == null) PE.state.sel = pickDefault();
      el.innerHTML = `<div class="view"><div class="vhead"><div><h1>Customers</h1><p>Every account has its own Customer Agent with lifetime memory. Open any customer to see their half-hourly usage, bills, journey timeline, what their agent remembers, and talk to the agent yourself.</p></div></div>
        <div class="cust"><div class="clist"><input id="cu-q" type="search" placeholder="Search name, account or postcode" aria-label="Search customers" value="${esc(cf.q)}"><div class="mono dim" id="cu-count" style="font-size:10.5px"></div><button class="pillbtn" id="cu-clear" type="button">Clear</button><div class="fchips" id="cu-psr"><button aria-pressed="${cf.psr}" title="Show only customers on the Priority Services Register">PSR only</button></div><div class="fchips" id="cu-f">${FILTERS.map(([k, l]) => `<button data-f="${k}" aria-pressed="${cf.f === k}">${l}</button>`).join("")}</div><div class="crows" id="cu-list"></div></div>
        <div class="c360" id="cu-360"></div></div></div>`;
      $("#cu-q").oninput = e => { cf.q = e.target.value; this.list(true); };
      $("#cu-clear").onclick = () => { if (!cf.q && !$("#cu-q").value) return; $("#cu-q").value = ""; cf.q = ""; this.list(true); };
      $("#cu-psr button").onclick = e => { cf.psr = !cf.psr; e.currentTarget.setAttribute("aria-pressed", cf.psr); this.list(true); };
      $("#cu-f").onclick = e => { const b = e.target.closest("button"); if (!b) return; cf.f = b.dataset.f; $$("#cu-f button").forEach(x => x.setAttribute("aria-pressed", x === b)); this.list(true); };
      $("#cu-list").onclick = e => { const r = e.target.closest("[data-i]"); if (r) { PE.state.sel = +r.dataset.i; hhDay = null; this.list(true); this.render360(); } };
      this.list(true); this.render360();
    },
    update() {
      if (!$("#cu-360")) return;
      if (sim().hh % 4 === 0) this.list();
      this.refresh360();
    },
    list(force) {
      const s = sim();
      const rows = s.accts.filter(match);
      const shown = rows.slice(0, 250);
      $("#cu-count").textContent = `${num(rows.length)} ${rows.length === 1 ? "customer" : "customers"}`;
      $("#cu-list").innerHTML = `<div class="mono dim" style="font-size:10.5px;padding:4px 9px">${num(rows.length)} match${rows.length > 250 ? " · showing 250" : ""}</div>` + shown.map(a => `<div class="crow" data-i="${a.i}" aria-current="${a.i === PE.state.sel}"><b>${esc(a.name)}</b><span class="chip ${a.arrearsSince != null ? "arrears" : statusOf(a)}">${a.arrearsSince != null ? "arrears" : statusOf(a)}</span><span>${esc(a.c.id)} · ${esc(a.c.postcode)}</span><span>${esc(PE.S.PRODUCTS[a.product].short)}</span></div>`).join("");
    },
    render360() {
      const s = sim(), a = s.accts[PE.state.sel]; if (!a) return;
      const c = a.c, P = PE.S.PRODUCTS;
      $("#cu-360").innerHTML = `
        <div class="chead"><div><h2>${esc(a.name)}</h2><div class="addr">${esc(c.address)}, ${esc(c.postcode)} · ${esc(c.region.name)}</div>
          <div class="legend" style="margin-top:8px" id="cu-chips"></div></div>
          <div class="mono dim" style="font-size:11px;text-align:right;line-height:1.6">${esc(c.id)}<br>MPAN ${esc(c.mpan)}${c.mprn ? "<br>MPRN " + esc(c.mprn) : ""}<br>${esc(c.meter)} smart meter</div></div>
        <div class="cstats" id="cu-stats"></div>
        <div class="tabs" role="tablist" id="cu-tabs">${[["usage", "Usage"], ["memory", "Agent memory"], ["timeline", "Timeline"], ["bills", "Bills & ledger"], ["chat", "Talk to the agent"]].map(([k, l]) => `<button role="tab" data-t="${k}" aria-selected="${tab === k}">${l}</button>`).join("")}</div>
        <div id="cu-tab"></div>`;
      $("#cu-tabs").onclick = e => { const b = e.target.closest("[data-t]"); if (!b) return; tab = b.dataset.t; $$("#cu-tabs button").forEach(x => x.setAttribute("aria-selected", x === b)); this.tab(true); };
      this.refresh360(true); this.tab(true);
    },
    refresh360(force) {
      const s = sim(), a = s.accts[PE.state.sel]; if (!a || !$("#cu-stats")) return;
      const c = a.c, P = PE.S.PRODUCTS;
      const last = a.bills.filter(b => b.status === "issued").slice(-1)[0];
      const chips = [[statusOf(a), statusOf(a)], [PE.S.SEGMENT_LABEL[c.segment], ""], [P[a.product].name, ""]];
      if (a.arrearsSince != null) chips.push(["Arrears " + fmt2(a.missed), "arrears"]);
      if (a.plan) chips.push(["Payment plan " + fmt2(a.plan.instalment) + "/m", "onboarding"]);
      if (a.psr.length) chips.push(["PSR: " + a.psr.join(", "), "psr"]);
      if (s.d <= a.commsLostUntil) chips.push(["Meter offline: estimating", "est"]);
      if (a.breathingUntil >= s.d) chips.push(["Breathing Space", "psr"]);
      for (const j in a.j) chips.push([`${j === "cos" ? "Change of supply" : j === "onboard" ? "Onboarding" : j[0].toUpperCase() + j.slice(1)}: ${PE.S.JOURNEY_STEPS[j][a.j[j]]}`, "onboarding"]);
      $("#cu-chips").innerHTML = chips.map(([t, k]) => `<span class="chip ${k}">${esc(t)}</span>`).join("");
      const mStart = Math.max(0, s.d - Cal.dayOfMonth(Math.min(s.d, 181)) + 1);
      let mk = 0; for (let d = mStart; d < Math.min(s.d, 182); d++) mk += s.impK[a.i * 182 + d];
      const stats = a.payg
        ? [["Meter balance", fmt2(a.payg.bal)], ["Debt on meter", fmt2(a.payg.debt)], ["Recovery", fmt2(a.payg.recovery) + "/day"], ["Electricity this month", num(mk) + " kWh"], ["Last statement", last ? fmt2(last.total) : "–"]]
        : [["Balance", (a.balance >= 0 ? "" : "") + fmt2(a.balance) + (a.balance >= 0 ? " cr" : "")], ["Direct Debit", a.ddActive ? `${fmt2(a.ddAmount)} on the ${a.c.ddDay}${["th", "st", "nd", "rd"][(a.c.ddDay % 10 > 3 || [11, 12, 13].includes(a.c.ddDay)) ? 0 : a.c.ddDay % 10]}` : "Not active"], ["Last bill", last ? `${fmt2(last.total)} · ${Cal.fmtDay(last.d)}` : "–"], ["Electricity this month", num(mk) + " kWh"], ["Annual estimate", gbp(PE.S.annualCostEstimate(c, Math.min(s.d, 181)))]];
      $("#cu-stats").innerHTML = stats.map(([l, v]) => `<div><span class="l">${l}</span><span class="v">${v}</span></div>`).join("");
      if (tab === "timeline" || tab === "memory") this.tab();
    },
    tab(force) {
      const s = sim(), a = s.accts[PE.state.sel], el = $("#cu-tab"); if (!a || !el) return;
      if (tab === "usage") {
        if (!force && el.dataset.t === "usage") return;
        el.dataset.t = "usage";
        const maxDay = Math.max(0, Math.min(s.d - 1, 181));
        if (hhDay == null || hhDay > maxDay) hhDay = maxDay;
        el.innerHTML = `<div class="grid" style="gap:14px"><div class="card"><div class="ch"><span>Daily energy since 1 October</span><span class="sub">kWh/day</span></div><canvas class="chart" id="cu-d"></canvas><div class="legend" style="margin-top:6px"><span><i style="background:#699bfb"></i>Electricity import</span><span><i style="background:#b9b3e6"></i>Gas</span><span><i style="background:#4ade80"></i>Solar export</span><span><i style="background:#f59e0b"></i>Estimated day</span></div></div>
          <div class="card"><div class="ch"><span>Half-hourly reads</span><span class="sub" id="cu-hhd"></span></div><div class="dayctl"><input type="range" id="cu-day" min="0" max="${maxDay}" value="${hhDay}" aria-label="Day"><span class="mono muted" id="cu-dayl" style="font-size:12px"></span></div><canvas class="chart" id="cu-hh" style="margin-top:10px"></canvas><div class="legend" style="margin-top:6px"><span><i style="background:#699bfb"></i>Import kWh</span><span><i style="background:#b9b3e6"></i>Gas kWh</span><span><i style="background:#4ade80"></i>Export kWh</span>${a.product === "DRIVE" ? '<span><i style="background:rgba(170,226,229,.18)"></i>Off-peak 23:30–05:30</span>' : ""}</div></div></div>`;
        $("#cu-day").oninput = e => { hhDay = +e.target.value; this.drawHH(); };
        this.drawDaily(); this.drawHH();
      } else if (tab === "memory") {
        const groups = [["fact", "Household facts"], ["pref", "Preferences"], ["commit", "Commitments Peak made"], ["signal", "Signals (never labels)"]];
        el.dataset.t = "memory";
        el.innerHTML = `<div class="mem">${groups.map(([k, l]) => `<div class="memk"><h4>${l}</h4><ul>${a.memory.filter(m => m.kind === k).slice(-8).reverse().map(m => `<li>${esc(m.text)}<div class="src">${esc(m.src)} · ${m.d < 0 ? "before Oct 2025" : Cal.fmtDay(m.d)}</div></li>`).join("") || '<li class="dim" style="list-style:none;margin-left:-16px">Nothing yet</li>'}</ul></div>`).join("")}</div>
          <p class="muted" style="font-size:12.5px;margin:12px 0 0">Specialist agents ask the Customer Agent for context and receive only what the task needs. Signals are soft evidence: they change tone and timing, never eligibility, until confirmed with the customer.</p>`;
      } else if (tab === "timeline") {
        el.dataset.t = "timeline";
        el.innerHTML = `<div class="card"><div class="tl">${a.timeline.slice().reverse().map(t => `<div class="tli" style="--kc:${PE.kc(t.agent)}"><span class="d">${Cal.fmtDay(t.d)} ${Cal.fmtHH(t.hh)}</span><span class="bd">${t.agent}</span><span><b>${esc(t.type)}</b> · ${esc(t.text)}</span></div>`).join("") || '<p class="muted">No events yet.</p>'}</div></div>`;
      } else if (tab === "bills") {
        if (!force && el.dataset.t === "bills") return;
        el.dataset.t = "bills";
        const bills = a.bills.slice().reverse();
        el.innerHTML = `<div class="grid g2"><div class="card"><div class="ch"><span>Bills</span><span class="sub">${bills.length}</span></div><div class="scroll" style="max-height:420px"><table class="tbl"><thead><tr><th>Issued</th><th>Period</th><th class="r">kWh</th><th class="r">Total</th><th>Status</th></tr></thead><tbody>${bills.map(b => `<tr><td>${Cal.fmtDay(b.d)}</td><td class="mono" style="font-size:11px">${Cal.fmtDay(Math.max(0, b.from))}–${Cal.fmtDay(Math.max(0, b.to))}</td><td class="r num">${num(b.eKwh)}${b.gKwh ? " + " + num(b.gKwh) : ""}</td><td class="r num">${fmt2(b.total)}</td><td>${b.statement ? '<span class="chip">statement</span>' : b.status === "held" ? '<span class="chip psr">held</span>' : '<span class="chip live">issued</span>'}${b.estimated ? ' <span class="chip est">est.</span>' : ""}${b.explanation ? `<div class="dim" style="font-size:11.5px;margin-top:3px">${esc(b.explanation)}</div>` : ""}</td></tr>`).join("") || '<tr><td colspan="5" class="muted">No bills yet.</td></tr>'}</tbody></table></div></div>
          <div class="card"><div class="ch"><span>Ledger</span><span class="sub">append-only</span></div><div class="scroll" style="max-height:420px"><table class="tbl"><thead><tr><th>Date</th><th>Entry</th><th class="r">Amount</th></tr></thead><tbody>${a.ledger.slice(-60).reverse().map(l => `<tr><td>${Cal.fmtDay(l.d)}</td><td>${esc(l.type)} <span class="dim mono" style="font-size:10.5px">${esc(l.ref)}</span></td><td class="r num" style="color:${l.amount >= 0 ? "var(--ok)" : "var(--fg)"}">${l.amount >= 0 ? "+" : ""}${fmt2(l.amount)}</td></tr>`).join("") || '<tr><td colspan="3" class="muted">No entries yet.</td></tr>'}</tbody></table></div></div></div>`;
      } else if (tab === "chat") {
        if (!force && el.dataset.t === "chat") return;
        el.dataset.t = "chat";
        this.chat(el, a);
      }
    },
    drawDaily() {
      const s = sim(), a = s.accts[PE.state.sel], ser = s.dailySeries(a.i);
      const n = ser.imp.length; if (!$("#cu-d")) return;
      const labels = []; for (let d = 0; d < n; d++) if (Cal.dayOfMonth(d) === 1) labels.push([d, Cal.monthLabel(Cal.monthIndex(d))]);
      PE.barChart($("#cu-d"), { h: 170, n: Math.max(n, 30), series: [{ v: ser.gas, color: "#b9b3e6" }, { v: ser.imp, color: i => ser.est[i] ? "#f59e0b" : "#699bfb" }, { v: ser.exp.map(x => -x), color: "#4ade80" }], labels, marker: n > 92 ? 92 : null });
    },
    drawHH() {
      const s = sim(), a = s.accts[PE.state.sel]; if (!$("#cu-hh")) return;
      const d = hhDay, L = s.dayLoad(a.i, d);
      const on = s.onSupply(a, d);
      $("#cu-dayl").textContent = `${Cal.fmtDow(d)} ${Cal.fmtDay(d, true)} · ${PE.S.TEMP[d].toFixed(1)}°C${on ? "" : " · not on supply"}`;
      const imp = [...L.imp].map(v => on ? v : 0), gas = [...L.gas].map(v => on ? v : 0), exp = [...L.exp].map(v => on ? -v : 0);
      $("#cu-hhd").textContent = on ? `${num(imp.reduce((x, y) => x + y, 0))} kWh import · ${num(gas.reduce((x, y) => x + y, 0))} kWh gas` : "";
      const labels = [[0, "00:00"], [12, "06:00"], [24, "12:00"], [36, "18:00"], [47, "23:30"]];
      PE.barChart($("#cu-hh"), { h: 190, series: [{ v: gas, color: "#b9b3e6" }, { v: imp, color: "#699bfb" }, { v: exp, color: "#4ade80" }], labels, shade: a.product === "DRIVE" ? [[0, 11, "rgba(170,226,229,.10)"], [47, 48, "rgba(170,226,229,.10)"]] : null, fmt: v => v.toFixed(1) });
    },
    resize() { if (tab === "usage") { this.drawDaily(); this.drawHH(); } },

    // ---------- chat with the customer's agent ----------
    chat(el, a) {
      const log = (PE.chats[a.i] = PE.chats[a.i] || [{ r: "a", t: `Hi, I'm Peak's agent for ${a.unnamed ? "this home" : a.c.first}. I can see the account, bills and half-hourly usage. Ask me anything you'd ask as the customer.` }]);
      const live = !!PE.state.sample;
      el.innerHTML = `<div class="chat"><div class="cbar"><span class="chip ${live ? "live" : ""}">${live ? "Live Claude" : "Simulated replies"}</span><span class="muted">You are ${esc(a.name)}. The agent uses tools against the live simulation${live ? "" : "; open this page in Claude to talk to the live model"}.</span></div>
        <div class="msgs" id="ch-msgs"></div>
        <div><div class="sugg" id="ch-sugg">${["Why is my bill higher this month?", "Can you lower my Direct Debit?", "How much do I use at night?", "I'm struggling to pay this month"].map(q => `<button>${q}</button>`).join("")}</div>
        <form class="cin" id="ch-form"><input id="ch-in" placeholder="Message your Peak agent" aria-label="Message" autocomplete="off"><button class="pillbtn pri" type="submit">Send</button></form></div></div>`;
      const bold = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
      const draw = () => { const m = $("#ch-msgs"); if (!m) return; m.innerHTML = log.map(x => `<div class="msg ${x.r}">${x.r === "a" ? bold(x.t) : esc(x.t)}</div>`).join(""); m.scrollTop = m.scrollHeight; };
      draw();
      const send = async q => {
        if (!q.trim()) return;
        log.push({ r: "u", t: q }); const bubble = { r: "a", t: "…" }; log.push(bubble); draw();
        try { bubble.t = await this.reply(a, log, q, bubble, draw); } catch (e) { bubble.t = this.fallback(a, q); }
        draw(); this.refresh360();
      };
      $("#ch-form").onsubmit = e => { e.preventDefault(); const v = $("#ch-in").value; $("#ch-in").value = ""; send(v); };
      $("#ch-sugg").onclick = e => { const b = e.target.closest("button"); if (b) send(b.textContent); };
    },
    summary(a) {
      const s = sim(), r = PE.S.ratesFor(a.product, a.c.region, Math.min(s.d, 181), a.fixedFrom ?? undefined);
      const last = a.bills.filter(b => b.status === "issued").slice(-1)[0];
      return { name: a.name, account: a.c.id, region: a.c.region.name, tariff: PE.S.PRODUCTS[a.product].name, fixedTermEnds: a.fixEnd != null && a.product === "FIX12" ? Cal.fmtDay(a.fixEnd, true) : null,
        ratesIncVAT: { electricityPencePerKWh: +r.eUnit.toFixed(2), electricityStandingPencePerDay: +r.eSC.toFixed(2), ...(r.eOffpeak ? { offPeakPencePerKWh: r.eOffpeak } : {}), ...(a.c.hasGas ? { gasPencePerKWh: +r.gUnit.toFixed(2), gasStandingPencePerDay: +r.gSC.toFixed(2) } : {}) },
        balanceGBP: +a.balance.toFixed(2), directDebit: a.ddActive ? { amountGBP: a.ddAmount, dayOfMonth: a.c.ddDay } : null, prepay: a.payg ? { balanceGBP: +a.payg.bal.toFixed(2), debtGBP: +a.payg.debt.toFixed(2) } : null,
        lastBill: last ? { issued: Cal.fmtDay(last.d), days: last.days, totalGBP: last.total, electricityKWh: Math.round(last.eKwh), gasKWh: Math.round(last.gKwh), explanation: last.explanation ?? null } : null,
        arrearsGBP: a.arrearsSince != null ? +a.missed.toFixed(2) : 0, paymentPlan: a.plan, priorityServices: a.psr, today: Cal.fmtDay(Math.min(s.d, 181), true) };
    },
    async reply(a, log, q, bubble, draw) {
      if (!PE.state.sample) return this.fallback(a, q);
      const s = sim(), self = this;
      const toolMsg = t => { log.splice(log.length - 1, 0, { r: "tool", t }); draw(); };
      const tools = [
        { name: "get_account_summary", description: "Account facts: tariff and current rates, balance, Direct Debit, last bill, arrears, PSR.", inputSchema: { type: "object", properties: {} }, execute: async () => { toolMsg("get_account_summary"); return self.summary(a); } },
        { name: "get_bills", description: "The customer's last four bills with kWh and £.", inputSchema: { type: "object", properties: {} }, execute: async () => { toolMsg("get_bills"); return a.bills.slice(-4).map(b => ({ issued: Cal.fmtDay(b.d), from: Cal.fmtDay(Math.max(0, b.from)), to: Cal.fmtDay(Math.max(0, b.to)), days: b.days, electricityKWh: Math.round(b.eKwh), offPeakKWh: Math.round(b.offKwh), gasKWh: Math.round(b.gKwh), exportKWh: Math.round(b.xKwh), totalGBP: b.total, estimated: b.estimated, status: b.status })); } },
        { name: "get_usage", description: "Daily kWh for the last N days (max 60) with temperature, from half-hourly smart reads.", inputSchema: { type: "object", properties: { days: { type: "number" } } }, execute: async ({ days = 14 }) => { toolMsg(`get_usage(${days})`); const ser = s.dailySeries(a.i), n = ser.imp.length, k = Math.min(60, Math.max(1, days)); return Array.from({ length: Math.min(k, n) }, (_, j) => { const d = n - Math.min(k, n) + j; return { day: Cal.fmtDay(d), electricityKWh: +ser.imp[d].toFixed(1), gasKWh: +ser.gas[d].toFixed(1), exportKWh: +ser.exp[d].toFixed(1), tempC: +PE.S.TEMP[d].toFixed(1) }; }); } },
        { name: "get_half_hourly", description: "Half-hourly import kWh for one recent day, to explain time-of-day patterns (e.g. night vs evening).", inputSchema: { type: "object", properties: { daysAgo: { type: "number" } } }, execute: async ({ daysAgo = 1 }) => { toolMsg(`get_half_hourly(${daysAgo})`); const d = Math.max(0, Math.min(s.d - 1, 181) - Math.max(0, daysAgo - 1)); const L = s.dayLoad(a.i, d); return { day: Cal.fmtDay(d), importKWhByHalfHour: [...L.imp].map(v => +v.toFixed(2)) }; } },
        { name: "review_direct_debit", description: "Ask the Payments Agent to review the Direct Debit against forecast usage and balance. It changes only with 10 days' notice.", inputSchema: { type: "object", properties: {} }, execute: async () => { toolMsg("review_direct_debit → Payments Agent"); return s.customerAction(a.i, "ddReview"); } },
        { name: "save_to_memory", description: "Save a durable preference or fact the customer told you.", inputSchema: { type: "object", properties: { note: { type: "string" } }, required: ["note"] }, execute: async ({ note }) => { toolMsg("save_to_memory"); return s.customerAction(a.i, "memory", note); } },
        { name: "book_callback", description: "Book a callback with a human when the request is outside your authority or the customer asks for a person.", inputSchema: { type: "object", properties: { reason: { type: "string" } }, required: ["reason"] }, execute: async ({ reason }) => { toolMsg("book_callback → exception desk"); return s.customerAction(a.i, "human", reason); } },
      ];
      const sys = `You are the Customer Agent for ${a.name} at Peak Energy, a fictional UK domestic energy supplier in a demo. You speak for Peak in chat. Use tools for every fact about the account; never invent numbers. Reply in plain, warm British English, under 110 words, no markdown headings. You may review the Direct Debit, save preferences and book callbacks. You cannot promise refunds over £500, write off debt, or change tariffs; offer a callback for those. If the customer mentions money worries, be supportive, mention payment plans and free debt advice, and save a note. Known memory about this customer: ${a.memory.map(m => m.kind + ": " + m.text).join("; ")}. Today in the simulation is ${Cal.fmtDay(Math.min(s.d, 181), true)}.`;
      const msgs = []; const conv = log.filter(x => x.r !== "tool" && x !== bubble);
      conv.forEach((x, i) => msgs.push({ role: x.r === "u" ? "user" : "assistant", content: i === 0 && x.r === "u" ? sys + "\n\nCustomer: " + x.t : x.t }));
      while (msgs.length && msgs[0].role !== "user") msgs.shift();
      if (msgs.length && msgs[0].content.indexOf(sys) !== 0) msgs[0].content = sys + "\n\nCustomer: " + msgs[0].content;
      const res = await PE.ask(msgs, { tools, modelTier: "default", cache: false, onText: ({ text }) => { bubble.t = text; draw(); } });
      s.task("CA", 2, `Live chat answered: ${a.name}`, { acct: a.i, detail: `Customer asked: "${q}"`, steps: [{ k: "observe", t: "Inbound chat (live Claude)" }, { k: "act", t: res.text.slice(0, 160) }] });
      return res.text;
    },
    fallback(a, q) {
      const s = sim(), x = q.toLowerCase(), last = a.bills.filter(b => b.status === "issued").slice(-2);
      if (/bill|higher|expensive/.test(x)) {
        if (last.length < 2) return "Your first full bill is still to come, so there's nothing to compare yet. I'll explain it line by line when it arrives.";
        const [p, c] = last, pd = p.total / p.days * 30, cd = c.total / c.days * 30;
        return `Your latest bill was ${fmt2(c.total)} for ${c.days} days, about ${fmt2(cd)} a month, against ${fmt2(pd)} last time. ${cd > pd ? `The rise is mostly ${c.gKwh > p.gKwh * 1.1 ? "heating: gas use went from " + num(p.gKwh) + " to " + num(c.gKwh) + " kWh as it got colder" : "electricity: " + num(c.eKwh) + " kWh versus " + num(p.eKwh)}.` : "It's lower this time."} ${c.explanation ?? ""}`;
      }
      if (/direct debit|lower|payment/.test(x) && !/struggl/.test(x)) return s.customerAction(a.i, "ddReview");
      if (/night|usage|use/.test(x)) { const L = s.dayLoad(a.i, Math.max(0, Math.min(s.d - 1, 181))); const night = [...L.imp].slice(0, 12).reduce((p, v) => p + v, 0), tot = [...L.imp].reduce((p, v) => p + v, 0); return `Yesterday you used ${tot.toFixed(1)} kWh of electricity, ${night.toFixed(1)} kWh of it between midnight and 6am (${Math.round(night / tot * 100)}%).${a.product === "DRIVE" ? " That's all charged at your 7.5p off-peak rate." : ""}`; }
      if (/struggl|can't pay|cannot pay|money/.test(x)) { s.customerAction(a.i, "memory", "Told us they're struggling to pay; use a gentle tone about money"); return "Thanks for telling me. We can set up a payment plan based on what you can afford, pause a payment, or check if you qualify for support. I've noted this so you won't have to repeat it. Free debt advice is available from Citizens Advice or MoneyHelper. Shall I work out an affordable plan with you?"; }
      return "I can help with bills, payments, usage and moving home. What would you like to look at?";
    },
  };

  // ======================= JOURNEYS =======================
  const JN = { onboard: "Onboarding", billing: "Monthly billing", cos: "Change of supply", move: "Home move", debt: "Debt" };
  PE.views.journeys = {
    mount(el) {
      el.innerHTML = `<div class="view"><div class="vhead"><div><h1>Journeys in flight</h1><p>How many customers are at each step of the five journeys right now. Each step is run by the agents shown in the domain model's journey swimlanes.</p></div><a class="pillbtn" href="${PE.LINKS.domain}#journeys" target="_blank" rel="noopener">Open the journey designs ↗</a></div><div class="jcards" id="jn"></div></div>`;
    },
    update() {
      if (!$("#jn")) return;
      const s = sim(), jc = s.journeyCounts();
      $("#jn").innerHTML = Object.keys(JN).map(j => {
        const steps = PE.S.JOURNEY_STEPS[j], counts = jc[j], max = Math.max(1, ...counts);
        const recent = s.feed.filter(f => f.journey === j).slice(-5).reverse();
        return `<div class="card"><div class="ch"><span>${JN[j]}</span><span class="sub">${num(counts.reduce((x, y) => x + y, 0))} in flight</span></div>
          <div class="jsteps">${steps.map((st, i) => `<div class="js"><span>${esc(st)}</span><span class="tr"><span class="fl" style="display:block;width:${(counts[i] / max) * 100}%"></span></span><b>${num(counts[i])}</b></div>`).join("")}</div>
          <div style="margin-top:12px;display:grid;gap:2px">${recent.map(x => `<div class="fi" data-feed="${x.id}" style="--kc:${PE.kc(x.agent)};padding:6px"><span class="bd">${x.agent}</span><div><div class="t" style="font-size:12px">${esc(x.title)}</div><div class="m"><span>${Cal.fmtDay(x.d)} ${Cal.fmtHH(x.hh)}</span></div></div></div>`).join("")}</div></div>`;
      }).join("");
    },
  };

  // ======================= AGENTS =======================
  PE.views.agents = {
    mount(el) {
      PE.state.agentSel = PE.state.agentSel || "CA";
      el.innerHTML = `<div class="view"><div class="vhead"><div><h1>Agent fleet</h1><p>Each agent type with what it has done since 1 October: total tasks, how many needed a model, and how many it escalated to a person.</p></div></div>
        <div class="grid g-mc"><div class="card"><div class="scroll"><table class="tbl"><thead><tr><th>Agent</th><th>Type</th><th class="r">Tasks</th><th class="r">No model</th><th class="r">Small</th><th class="r">Large</th><th class="r">To a person</th></tr></thead><tbody id="ag-t"></tbody></table></div></div>
        <div class="card" id="ag-d"></div></div></div>`;
      $("#ag-t").onclick = e => { const r = e.target.closest("[data-ag]"); if (r) { PE.state.agentSel = r.dataset.ag; this.update(); } };
    },
    update() {
      if (!$("#ag-t")) return;
      const s = sim();
      $("#ag-t").innerHTML = AGENTS.map(a => { const t = s.agentTotals[a.id]; return `<tr class="click" data-ag="${a.id}" style="${PE.state.agentSel === a.id ? "background:var(--panel2)" : ""}"><td><span class="mono" style="color:${PE.KC[a.kind]}">${a.id}</span> ${esc(a.name)}</td><td class="dim">${esc(AGENT_KINDS[a.kind].label)}</td><td class="r num">${t ? num(t.tasks) : "–"}</td><td class="r num">${t ? num(t.t[0]) : "–"}</td><td class="r num">${t ? num(t.t[1]) : "–"}</td><td class="r num">${t ? num(t.t[2]) : "–"}</td><td class="r num">${t ? t.esc : "–"}</td></tr>`; }).join("");
      const a = PE.AG[PE.state.agentSel], recent = s.feed.filter(f => f.agent === a.id).slice(-10).reverse();
      $("#ag-d").innerHTML = `<div class="ch"><span style="color:${PE.KC[a.kind]}">${a.id} · ${esc(a.name)}</span><span class="sub">${esc(a.count)}</span></div>
        <p style="margin:0 0 12px;color:var(--lav)">${esc(a.job)}</p>
        <table class="tbl"><tbody>${[["Triggers", a.triggers.join(" · ")], ["Tools", a.tools.join(" · ")], ["Memory", a.memory], ["Autonomy", a.autonomy], ["Model", a.model], ["Domains", a.domains.join(", ")]].map(([k, v]) => `<tr><td class="mono dim" style="font-size:11px;width:84px">${k}</td><td>${esc(v)}</td></tr>`).join("")}</tbody></table>
        <div class="ch" style="margin-top:14px"><span>Recent decisions</span></div><div style="display:grid;gap:2px">${recent.map(x => `<div class="fi" data-feed="${x.id}" style="--kc:${PE.kc(x.agent)};padding:6px"><span class="bd">${x.agent}</span><div><div class="t" style="font-size:12px">${esc(x.title)}</div><div class="m"><span>${Cal.fmtDay(x.d)} ${Cal.fmtHH(x.hh)}</span><span>${PE.TIERN[x.tier]}</span></div></div></div>`).join("") || '<p class="muted">Mostly bulk work with no individual decisions to show.</p>'}</div>`;
    },
  };

  // ======================= ARCHITECTURE =======================
  PE.views.arch = {
    mount(el) {
      el.innerHTML = `<div class="view"><div class="vhead"><div><h1>Architecture</h1><p>A persistent Customer Agent per account owns the relationship and memory; stateless specialists do the volume work; the Policy Guardian enforces licence rules as code; five people take what policy reserves for them.</p></div><a class="pillbtn" href="${PE.LINKS.arch}" target="_blank" rel="noopener">Full architecture walkthrough ↗</a></div>
        <div class="card"><div class="ch"><span>Eight layers</span><span class="sub">agents never write to the database directly</span></div><div class="layers">${LAYERS_ARCH.map(L => `<div class="layer"><b>${esc(L.name)}</b><div class="cs">${L.items.map(i => `<span class="chip">${esc(i)}</span>`).join("")}</div></div>`).join("")}</div></div>
        <div class="card"><div class="ch"><span>Why hybrid</span><span class="sub">functional vs per-customer</span></div><div class="scroll"><table class="cmp"><thead><tr><th></th><th>Functional only</th><th>Per-customer only</th><th class="win">Peak hybrid</th></tr></thead><tbody>${MODEL_COMPARE.map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td class="win">${esc(r[3])}</td></tr>`).join("")}</tbody></table></div></div>
        <div class="card"><div class="ch"><span>Autonomy levels</span><span class="sub">enforced by the Policy Guardian</span></div><div class="auto4">${AUTONOMY.map(x => `<div><b>${x.lvl}</b>${esc(x.name)}<div class="dim" style="margin-top:6px;font-size:12px">${esc(x.eg)}</div></div>`).join("")}</div></div>
        <div class="card"><div class="ch"><span>Guardrail limits: residential</span><span class="sub">from the rules package</span></div><div class="ev">${Object.entries(PE.S.LIMITS).map(([k, v]) => `<span class="mono">${k}: ${v}</span>`).join("")}</div></div>
        <div class="card"><div class="ch"><span>Business: what changes</span><span class="sub">same platform, different rulebook</span></div>
          <div class="grid g2" style="gap:12px">${[["Organisation, not household", "Group → entity → site → meter. The Account Agent keeps memory at every level and knows who may sign what."], ["Prices are quoted, not capped", "The Pricing Agent builds each price from the forward curve, the site's half-hourly shape and the non-commodity stack."], ["Brokers in the middle", "Broker tenders arrive by email and portal; commission is capped by policy and disclosed on every quote, contract and invoice."], ["Tax per site", "5% VAT and no CCL below the de minimis thresholds; CCA reductions for eligible I&C sites; certificates checked by the Contract Agent."], ["Pass-through and rebills", "Industry reconciliations flow to contracts with pass-through terms; disputes over £5k go to a person."], ["People closer to key accounts", "Multi-site and I&C customers have a named account manager working with a copilot; autonomy follows value, not volume."]].map(([h, t]) => `<div class="memk"><h4>${h}</h4><div style="font-size:13px;color:var(--lav)">${t}</div></div>`).join("")}</div></div>
        <div class="card"><div class="ch"><span>Business agents</span><span class="sub">plus shared Meter Data, Switching, Comms, Guardian, Finance</span></div><div class="scroll"><table class="tbl"><tbody>${BIZ_AGENTS.map(a => `<tr><td style="white-space:nowrap"><span class="mono" style="color:${PE.KC[a.kind]}">${a.id}</span> ${esc(a.name)}</td><td class="dim" style="font-size:12.5px">${esc(a.job)}</td><td class="mono dim" style="font-size:11px">${esc(a.autonomy)}</td></tr>`).join("")}</tbody></table></div></div>
        <div class="card"><div class="ch"><span>Guardrail limits: business</span><span class="sub">b2b rules package</span></div><div class="ev">${Object.entries(PE.S.BIZ_LIMITS).map(([k, v]) => `<span class="mono">${k}: ${typeof v === "object" ? Object.entries(v).map(([a, b]) => a + " " + b).join(", ") : v}</span>`).join("")}</div></div></div>`;
    },
  };

  // ======================= FLEX (next) =======================
  PE.views.flex = {
    mount(el) {
      const s = sim(), d = Math.max(0, Math.min(s.d - 1, 181));
      const live = s.accts.filter(a => s.onSupply(a, d));
      const ev = live.filter(a => a.c.load.ev), sol = live.filter(a => a.c.load.solar), hp = live.filter(a => a.c.load.hp);
      let evK = 0, evOff = 0, exp = 0, hpPeak = 0;
      for (const a of ev) { const L = s.dayLoad(a.i, d); for (let h = 0; h < 48; h++) { const base = a.c.load.E / 365 / 48; const extra = Math.max(0, L.imp[h] - base * 2.2); evK += extra; if (h >= 47 || h <= 10) evOff += extra; } }
      for (const a of sol) exp += s.expK[a.i * 182 + d];
      for (const a of hp.slice(0, 200)) { const L = s.dayLoad(a.i, d); for (let h = 33; h <= 38; h++) hpPeak += L.imp[h]; }
      hpPeak *= hp.length / Math.max(1, Math.min(200, hp.length));
      const sample = hp[0] ?? ev[0];
      el.innerHTML = `<div class="view"><div class="vhead"><div><h1>Flex layer <span class="chip onboarding" style="vertical-align:4px">next phase</span></h1><p>Designed in, not yet switched on. Each home with a battery, EV, solar or heat pump gets an Asset Agent that works within the comfort and charging limits its Customer Agent already knows. A Flex Portfolio Agent trades the aggregate.</p></div></div>
        <div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))">
          <div class="kpi a"><span class="l">EV homes</span><span class="v">${num(ev.length)}</span><span class="s">${num(evK)} kWh charged on ${Cal.fmtDay(d)}, ${pct(evOff / Math.max(1, evK), 0)} off-peak</span></div>
          <div class="kpi a"><span class="l">Solar homes</span><span class="v">${num(sol.length)}</span><span class="s">${num(exp)} kWh exported on ${Cal.fmtDay(d)}</span></div>
          <div class="kpi a"><span class="l">Heat pump homes</span><span class="v">${num(hp.length)}</span><span class="s">${num(hpPeak)} kWh drawn 16:30–19:30</span></div>
          <div class="kpi"><span class="l">Shiftable demand (est.)</span><span class="v">${((evK + hpPeak * 0.4) / 1000).toFixed(1)} MWh</span><span class="s">per day, before batteries</span></div></div>
        <div class="grid g2"><div class="card"><div class="ch"><span>One home, one day: today vs an Asset Agent</span><span class="sub">illustrative</span></div><canvas class="chart" id="fx-c"></canvas><div class="legend" style="margin-top:6px"><span><i style="background:#699bfb"></i>Today's import</span><span><i style="background:#aae2e5"></i>Optimised: pre-heat before the peak, charge in the cheapest slots</span></div><p class="muted" style="font-size:12px;margin:10px 0 0">${sample ? esc(sample.name) + ", " + esc(PE.S.SEGMENT_LABEL[sample.c.segment]) : ""}. Shifting is limited by preferences in the Customer Agent's memory, such as "car ready by 07:30" or "keep the house at 20°C from 17:00".</p></div>
        <div class="card"><div class="ch"><span>What's already in place</span></div><div class="layers">${[["Asset Agent", "One per home; schedules devices within customer limits"], ["Flex Portfolio Agent", "Aggregates and bids flexibility into wholesale and network markets"], ["Device registry", "Battery, EV charger, inverter and heat pump records per meter point"], ["Events", "Price signals, dispatch instructions and device telemetry on the same backbone"], ["Guardrails", "Customer limits and network constraints checked by the Policy Guardian"]].map(([k, v]) => `<div class="layer"><b>${k}</b><span class="muted" style="font-size:12.5px">${v}</span></div>`).join("")}</div></div></div></div>`;
      if (sample) {
        const L = s.dayLoad(sample.i, d), now = [...L.imp], opt = now.slice();
        for (let h = 33; h <= 38; h++) { const mv = opt[h] * 0.45; opt[h] -= mv; opt[h - 8] += mv * 0.9; opt[h - 7] += mv * 0.15; }
        PE.barChart($("#fx-c"), { h: 190, series: [{ v: now, color: "#699bfb" }], line: { v: opt, color: "#aae2e5", min: 0, max: Math.max(...now, ...opt) * 1.08, label: "" }, labels: [[0, "00:00"], [12, "06:00"], [24, "12:00"], [36, "18:00"], [47, "23:30"]], fmt: v => v.toFixed(1), shade: [[33, 39, "rgba(242,180,90,.10)"]] });
      }
    },
  };
})();
