// Business (B2B) views: mission control, quote desk, accounts (group 360 + copilot), billing validation,
// flex & trading, business desk, agent fleet.
(function () {
  const { $, $$, esc, gbp, gbpk, num, pct, Cal } = PE;
  const biz = () => PE.biz;
  const S = PE.S;
  const SEGC = { micro: "#aae2e5", sme: "#699bfb", multisite: "#b9b3e6", ic: "#f5a3c7" };
  const SHARED = ["MD", "SW", "CC", "PG", "FI"].map(id => AGENTS.find(a => a.id === id)).filter(Boolean);
  const FLEET = [...BIZ_AGENTS, ...SHARED];
  const today = () => Math.min(biz().d, 181);
  const segChip = s => `<span class="chip biz">${S.SEG_LABEL[s]}</span>`;
  const sumRange = (key, from, to) => { let x = 0; for (let d = Math.max(0, from); d <= to && d < biz().metrics.length; d++) x += biz().metrics[d][key]; return x; };

  // ======================= BUSINESS MISSION CONTROL =======================
  PE.views["b-mission"] = {
    mount(el) {
      el.innerHTML = `<div class="view">
        <div class="vhead"><div><h1>Business mission control</h1><p>Micro businesses to multi-site groups and I&amp;C manufacturers on one platform. Agents price broker tenders against the forward curve, run consolidated invoicing with VAT and CCL, reconcile industry pass-through charges, buy forward for flexible-purchasing customers and run flexible site assets on shared savings. Four people take the decisions policy reserves for them.</p></div></div>
        <div class="kpis" id="bm-kpis"></div>
        <div class="grid g-mc">
          <div class="card"><div class="ch"><span>Business agent fleet</span><span class="sub">tasks this half-hour</span></div><div class="fleet" id="bm-fleet"></div></div>
          <div class="card"><div class="ch"><span>Live decisions</span><span class="sub">business</span></div><div class="feed" id="bm-feed"></div></div>
        </div>
        <div class="grid g-mc2">
          <div class="card"><div class="ch"><span>The book by segment</span><span class="sub">live contracts</span></div><div id="bm-book"></div></div>
          <div class="card"><div class="ch"><span>Forward curve</span><span class="sub">£/MWh baseload</span></div><canvas class="chart" id="bm-curve"></canvas><div class="legend" style="margin-top:6px"><span><i style="background:#f5a3c7"></i>Winter 26</span><span><i style="background:#699bfb"></i>Summer 26</span><span><i style="background:rgba(242,180,90,.6)"></i>Day-ahead</span></div></div>
          <div class="card"><div class="ch"><span>Business demand</span><span class="sub">MWh/day, last 45 days</span></div><canvas class="chart" id="bm-demand"></canvas><div class="legend" style="margin-top:6px"><span><i style="background:#f5a3c7"></i>Electricity</span><span><i style="background:#b9b3e6"></i>Gas</span></div></div>
        </div></div>`;
      $("#bm-fleet").onclick = e => { const t = e.target.closest("[data-ag]"); if (t) { PE.state.bizAgent = t.dataset.ag; PE.setView("b-agents"); } };
      this._f = -1; this.charts();
    },
    update() {
      if (!$("#bm-kpis")) return;
      const b = biz(), d = today(), T = b.totals(), book = b.book();
      const value = Object.values(book).reduce((s, x) => s + x.value, 0), gwh = Object.values(book).reduce((s, x) => s + x.mwh, 0) / 1000;
      const q30 = b.quotes.filter(q => q.decidedD != null && q.decidedD > d - 30), won = q30.filter(q => q.status === "won").length;
      const inflight = b.quotes.filter(q => q.status === "open" || q.status === "awaiting approval").length;
      const lastRun = b.runs[b.runs.length - 1];
      const billed90 = sumRange("invoiced", d - 90, d), overdue = b.metrics[d]?.overdue ?? 0;
      const debtorDays = billed90 ? (b.orgs.reduce((s, o) => s + o.invoices.filter(i => i.status === "issued").reduce((x, i) => x + i.total, 0), 0)) / (billed90 / 90) : 0;
      const tt = b.metrics[d].tasks, tsum = tt[0] + tt[1] + tt[2] || 1;
      $("#bm-kpis").innerHTML = [
        ["Sites on supply", num(b.sitesLive()), `${num(b.orgs.filter(o => o.status === "live" || o.status === "leaving").length)} organisations`, ""],
        ["Annual contract value", gbpk(value), `${num(gwh)} GWh electricity a year`, "a"],
        ["Quotes in flight", num(inflight), q30.length ? `${pct(won / q30.length, 0)} won in the last 30 days` : "", ""],
        ["Last invoice run", lastRun ? gbpk(lastRun.total) : "–", lastRun ? `${num(lastRun.counts.issued)} invoices · ${Cal.fmtDay(lastRun.d)}` : "", ""],
        ["Overdue", gbpk(overdue), `debtor days ${debtorDays.toFixed(0)}`, ""],
        ["Waiting for a person", num(T.open), `4 people · ${pct(T.automation, 1)} of cases with no person`, "h"],
      ].map(([l, v, s, c]) => `<div class="kpi ${c}"><span class="l">${l}</span><span class="v">${v}</span><span class="s">${s}</span></div>`).join("");
      $("#bm-fleet").innerHTML = PE.fleetHTML(FLEET, b);
      const last = b.feed.length ? b.feed[b.feed.length - 1].id : 0;
      if (last !== this._f) { this._f = last; $("#bm-feed").innerHTML = PE.feedHTML(b.feed.slice(-60).reverse(), "biz"); }
      const tot = Object.values(book).reduce((s, x) => s + x.value, 0) || 1;
      $("#bm-book").innerHTML = `<table class="tbl"><thead><tr><th>Segment</th><th class="r">Orgs</th><th class="r">Sites</th><th class="r">GWh/yr</th><th class="r">Value/yr</th></tr></thead><tbody>${Object.entries(book).map(([k, x]) => `<tr><td><span class="tier" style="background:${SEGC[k]}"></span>${S.SEG_LABEL[k]}</td><td class="r num">${num(x.orgs)}</td><td class="r num">${num(x.sites)}</td><td class="r num">${num(x.mwh / 1000)}</td><td class="r num">${gbpk(x.value)}</td></tr>`).join("")}</tbody></table>
        <div class="tierbar" style="height:10px;margin-top:10px">${Object.entries(book).map(([k, x]) => `<i style="width:${(x.value / tot) * 100}%;background:${SEGC[k]}"></i>`).join("")}</div><p class="muted" style="font-size:12px;margin:8px 0 0">Share of value. Ten I&amp;C customers are worth more than six hundred micro businesses: autonomy limits follow value, not volume.</p>`;
      if (b.hh === 0 || !this._c) { this.charts(); this._c = 1; }
    },
    charts() {
      const b = biz(), d = today(); if (!$("#bm-curve")) return;
      const n = d + 1, labels = []; for (let x = 0; x < n; x++) if (Cal.dayOfMonth(x) === 1) labels.push([x, Cal.monthLabel(Cal.monthIndex(x))]);
      PE.barChart($("#bm-curve"), { h: 170, series: [], n, shareAxis: true, line: [{ v: [...S.CURVE.spot.slice(0, n)], color: "rgba(242,180,90,.55)", width: 1 }, { v: [...S.CURVE.win26.slice(0, n)], color: "#f5a3c7", width: 2 }, { v: [...S.CURVE.sum26.slice(0, n)], color: "#699bfb", width: 2 }], labels, padR: 10 });
      const from = Math.max(0, d - 44), e = [], g = [], lb = [];
      for (let x = from; x < d; x++) { e.push(b.metrics[x].mwh); g.push(b.metrics[x].gasMwh); if (Cal.dayOfMonth(x) === 1 || x === from) lb.push([x - from, Cal.fmtDay(x)]); }
      if (e.length > 1) PE.barChart($("#bm-demand"), { h: 170, series: [{ v: g, color: "#b9b3e6" }, { v: e, color: "#f5a3c7" }], labels: lb });
    },
    resize() { this.charts(); },
  };

  // ======================= QUOTE DESK =======================
  let selQ = null;
  PE.views["b-quotes"] = {
    mount(el) {
      el.innerHTML = `<div class="view">
        <div class="vhead"><div><h1>Quote desk</h1><p>Broker tenders and renewals flow through seven stages. The Pricing Agent builds every price from the forward curve, the site's half-hourly shape and the full non-commodity stack; the Credit Agent sets deposits; the Policy Guardian enforces margin floors, broker-uplift caps and the £250k approval limit.</p></div></div>
        <div class="kpis" id="bq-kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))"></div>
        <div class="pipe7" id="bq-pipe"></div>
        <div class="grid g2"><div class="card" id="bq-detail"></div><div class="card"><div class="ch"><span>Recent decisions</span><span class="sub">won and lost</span></div><div class="scroll" style="max-height:440px"><table class="tbl"><thead><tr><th>Quote</th><th>Customer</th><th class="r">p/kWh</th><th class="r">Value/yr</th><th>Result</th></tr></thead><tbody id="bq-hist"></tbody></table></div></div></div>
      </div>`;
      el.onclick = e => { const c = e.target.closest("[data-q]"); if (c) { selQ = c.dataset.q; this.update(true); } };
      this._sig = ""; this.update(true);
    },
    update(force) {
      if (!$("#bq-pipe")) return;
      const b = biz(), d = today();
      const open = b.quotes.filter(q => q.status === "open" || q.status === "awaiting approval");
      const sig = open.map(q => q.id + q.stage).join() + "|" + b.quotes.length + "|" + selQ;
      if (!force && sig === this._sig) return; this._sig = sig;
      const q30 = b.quotes.filter(q => q.decidedD != null && q.decidedD > d - 30), won = q30.filter(q => q.status === "won");
      const priced = b.quotes.filter(q => q.price && q.d > d - 30);
      const routed = b.exceptions.filter(e => e.type === "quote" && e.d > d - 30).length;
      $("#bq-kpis").innerHTML = [
        ["Quotes in the last 30 days", num(priced.length), `${num(open.length)} in flight now`, ""],
        ["Win rate", q30.length ? pct(won.length / q30.length, 0) : "–", `${num(won.length)} won · ${num(q30.length - won.length)} lost`, "a"],
        ["Priced without a person", priced.length ? pct(1 - routed / priced.length, 1) : "–", `${routed} sent for approval`, "ok"],
        ["Value won (annual)", gbpk(won.reduce((s, q) => s + q.annualValue, 0)), "last 30 days", ""],
      ].map(([l, v, s, c]) => `<div class="kpi ${c}"><span class="l">${l}</span><span class="v">${v}</span><span class="s">${s}</span></div>`).join("");
      const cols = S.QUOTE_STAGES.map((st, i) => {
        const items = i < 6 ? open.filter(q => (q.status === "awaiting approval" ? 4 : q.stage) === i) : b.quotes.filter(q => q.stage === 6 && q.decidedD > d - 3);
        return `<div class="qcol"><h4><span>${st}</span><span>${items.length}</span></h4>${items.slice(-6).reverse().map(q => { const o = b.orgs[q.org]; return `<div class="qcard" data-q="${q.id}" aria-current="${q.id === selQ}"><b>${esc(o.name)}</b><span>${q.id} · ${S.SEG_LABEL[q.seg]} · ${q.kind}</span><span>${num(q.mwh)} MWh${q.price ? ` · ${q.price.eUnit.toFixed(2)}p` : ""}</span>${q.status === "awaiting approval" ? '<span style="color:var(--human)">awaiting approval</span>' : q.status === "won" ? '<span style="color:var(--ok)">won</span>' : q.status === "lost" ? '<span>lost</span>' : ""}</div>`; }).join("")}</div>`;
      });
      $("#bq-pipe").innerHTML = cols.join("");
      if (!selQ || !b.quotes.find(q => q.id === selQ)) selQ = (open.find(q => q.status === "awaiting approval") ?? open.filter(q => q.price).slice(-1)[0] ?? b.quotes.filter(q => q.price).slice(-1)[0])?.id;
      this.detail(b.quotes.find(q => q.id === selQ));
      $("#bq-hist").innerHTML = b.quotes.filter(q => q.stage === 6).slice(-40).reverse().map(q => { const o = b.orgs[q.org]; return `<tr class="click" data-q="${q.id}"><td class="mono">${q.id}</td><td><a href="#" data-org="${o.i}" style="color:var(--fg)">${esc(o.name)}</a><div class="dim" style="font-size:11px">${S.SEG_LABEL[q.seg]} · ${q.kind}${q.broker ? " · " + esc(q.broker) : ""}</div></td><td class="r num">${q.price ? q.price.eUnit.toFixed(2) : "–"}</td><td class="r num">${gbpk(q.annualValue)}</td><td><span class="chip ${q.status === "won" ? "live" : ""}">${q.status}</span></td></tr>`; }).join("");
    },
    detail(q) {
      const el = $("#bq-detail"); if (!el) return;
      if (!q) { el.innerHTML = '<p class="muted">Select a quote.</p>'; return; }
      const b = biz(), o = b.orgs[q.org], p = q.price;
      const stack = p ? p.stack : [];
      const tot = stack.reduce((s, [, v]) => s + v, 0) || 1;
      let run = 0;
      const colors = ["#f5a3c7", "#699bfb", "#699bfb", "#699bfb", "#699bfb", "#b9b3e6", "#b9b3e6", "#b9b3e6", "#b9b3e6", "#b9b3e6", "#699bfb", "#aae2e5", "#4ade80", "#f2b45a"];
      el.innerHTML = `<div class="ch"><span>${q.id} · ${esc(o.name)}</span><span class="sub">${q.kind} · ${S.SEG_LABEL[q.seg]}</span></div>
        <div class="legend" style="margin-bottom:10px"><span class="chip">${o.sites.length} site${o.sites.length > 1 ? "s" : ""}</span><span class="chip">${num(q.mwh)} MWh elec</span>${q.gasMwh ? `<span class="chip">${num(q.gasMwh)} MWh gas</span>` : ""}<span class="chip">${esc(o.contract.type)} terms</span>${q.broker ? `<span class="chip biz">${esc(q.broker)}</span>` : '<span class="chip">direct</span>'}${q.credit ? `<span class="chip">${esc(q.credit)}</span>` : ""}<span class="chip ${q.status === "won" ? "live" : q.status === "awaiting approval" ? "psr" : ""}">${q.status}</span></div>
        ${p ? `<div class="ch" style="margin-bottom:6px"><span>Electricity price build-up</span><span class="sub">${p.eUnit.toFixed(2)} p/kWh before CCL and VAT</span></div>
        <div class="wf">${stack.map(([n, v], i) => { const left = (run / tot) * 100; run += v; return `<div><span>${esc(n)}</span><span class="tr"><i style="left:${left}%;width:${Math.max(0.5, (v / tot) * 100)}%;background:${colors[i % colors.length]}"></i></span><b>${v.toFixed(2)}p</b></div>`; }).join("")}</div>
        <dl class="kv" style="margin-top:12px"><dt>Gas</dt><dd>${p.gUnit.toFixed(2)} p/kWh · standing ${p.gSC.toFixed(0)}p/day</dd><dt>Standing</dt><dd>${p.eSC.toFixed(0)}p/day per meter${p.capacityPkVAday ? ` · capacity ${p.capacityPkVAday}p/kVA/day` : ""}</dd><dt>Margin</dt><dd>£${p.marginPerMWh.toFixed(1)}/MWh (floor £${S.BIZ_LIMITS.marginFloorPerMWh[q.seg]})</dd><dt>Commission</dt><dd>${p.brokerUplift ? `${p.brokerUplift.toFixed(2)}p/kWh, about ${gbp(p.brokerUplift * q.mwh * 10)} a year, shown on the quote and contract` : "None (direct)"}</dd><dt>Market</dt><dd>Benchmark ~${q.benchmark.toFixed(2)}p/kWh · annual value ${gbp(q.annualValue)}</dd></dl>` : '<p class="muted">Gathering half-hourly data and industry records…</p>'}
        <button class="pillbtn" data-org="${o.i}" style="margin-top:10px">Open ${esc(o.name)}</button>`;
    },
  };

  // ======================= ACCOUNTS (group 360 + copilot) =======================
  let af = { q: "", seg: "all" }, atab = "sites", siteSel = null;
  PE.bizChats = {};
  PE.views["b-accounts"] = {
    mount(el) {
      const b = biz();
      if (PE.state.org == null) PE.state.org = (b.orgs.find(o => o.seg === "multisite" && o.status === "live") ?? b.orgs[0]).i;
      el.innerHTML = `<div class="view"><div class="vhead"><div><h1>Accounts</h1><p>Group → legal entity → site → meter. Each organisation has an Account Agent with memory at every level; key accounts also have a named account manager working with a copilot.</p></div></div>
        <div class="cust"><div class="clist"><input id="ba-q" type="search" placeholder="Search organisation, account or postcode" aria-label="Search organisations" value="${esc(af.q)}"><div class="fchips" id="ba-f">${[["all", "All"], ["micro", "Micro"], ["sme", "SME"], ["multisite", "Multi-site"], ["ic", "I&C"], ["prospect", "Prospects"]].map(([k, l]) => `<button data-f="${k}" aria-pressed="${af.seg === k}">${l}</button>`).join("")}</div><div class="crows" id="ba-list"></div></div>
        <div class="c360" id="ba-360"></div></div></div>`;
      $("#ba-q").oninput = e => { af.q = e.target.value; this.list(); };
      $("#ba-f").onclick = e => { const x = e.target.closest("button"); if (!x) return; af.seg = x.dataset.f; $$("#ba-f button").forEach(y => y.setAttribute("aria-pressed", y === x)); this.list(); };
      $("#ba-list").onclick = e => { const r = e.target.closest("[data-oi]"); if (r) { PE.state.org = +r.dataset.oi; siteSel = null; this.list(); this.render(); } };
      this.list(); this.render();
    },
    update() { if (!$("#ba-360")) return; if (biz().hh % 6 === 0) this.stats(); if (atab === "timeline" || atab === "memory" || atab === "flex") this.tab(); },
    list() {
      const b = biz(), q = af.q.trim().toLowerCase();
      const rows = b.orgs.filter(o => (af.seg === "prospect" ? o.status === "prospect" : o.status !== "prospect" && (af.seg === "all" || o.seg === af.seg)) && (!q || o.name.toLowerCase().includes(q) || o.id.toLowerCase().includes(q) || o.sites.some(si => b.sites[si].postcode.toLowerCase().includes(q))))
        .sort((a, c) => c.annualMWh - a.annualMWh);
      $("#ba-list").innerHTML = `<div class="mono dim" style="font-size:10.5px;padding:4px 9px">${num(rows.length)} organisations${rows.length > 250 ? " · showing 250" : ""}</div>` + rows.slice(0, 250).map(o => `<div class="crow" data-oi="${o.i}" aria-current="${o.i === PE.state.org}"><b>${esc(o.name)}</b><span class="chip biz">${S.SEG_LABEL[o.seg]}</span><span>${esc(o.id)} · ${o.sites.length} site${o.sites.length > 1 ? "s" : ""}</span><span>${num(o.annualMWh)} MWh</span></div>`).join("");
    },
    render() {
      const b = biz(), o = b.orgs[PE.state.org]; if (!o) return;
      $("#ba-360").innerHTML = `
        <div class="chead"><div><h2>${esc(o.name)}</h2><div class="addr">${esc(o.sector)} · ${o.entities.map(esc).join(" · ")}</div><div class="legend" style="margin-top:8px">${segChip(o.seg)}<span class="chip ${o.status === "live" ? "live" : o.status === "administration" ? "arrears" : ""}">${o.status}</span><span class="chip">${esc(o.contract.type)} contract to ${Cal.fmtDay(Math.min(181, o.contract.end), true)}</span>${o.broker ? `<span class="chip">${esc(o.broker)}</span>` : ""}${o.am ? `<span class="chip psr">AM: ${esc(o.am)}</span>` : ""}</div></div>
          <div class="mono dim" style="font-size:11px;text-align:right;line-height:1.6">${esc(o.id)}<br>Credit score ${o.score}<br>${o.terms}-day terms${o.dd ? " · DD" : ""}<br>Deposit ${gbp(o.deposit)}</div></div>
        <div class="cstats" id="ba-stats"></div>
        <div class="tabs" id="ba-tabs">${[["sites", "Sites"], ["usage", "Usage"], ["invoices", "Invoices"], ["memory", "Account memory"], ["timeline", "Timeline"], ...(b.flex.orgs.has(o.i) ? [["flex", "Flex"]] : []), ["copilot", o.am ? "Copilot" : "Talk to the agent"]].map(([k, l]) => `<button data-t="${k}" aria-selected="${atab === k}">${l}</button>`).join("")}</div><div id="ba-tab"></div>`;
      $("#ba-tabs").onclick = e => { const x = e.target.closest("[data-t]"); if (!x) return; atab = x.dataset.t; $$("#ba-tabs button").forEach(y => y.setAttribute("aria-selected", y === x)); this.tab(true); };
      this.stats(); this.tab(true);
    },
    stats() {
      const b = biz(), o = b.orgs[PE.state.org]; if (!o || !$("#ba-stats")) return;
      const last = o.invoices.filter(i => i.status !== "held").slice(-1)[0], open = o.invoices.filter(i => i.status === "issued");
      const overdue = open.filter(i => i.due < b.d).reduce((s, i) => s + i.total, 0);
      $("#ba-stats").innerHTML = [["Electricity", num(o.annualMWh) + " MWh/yr"], ["Gas", num(o.annualGasMWh) + " MWh/yr"], ["Contract value", gbpk(b.monthlyEstimate(o) * 12) + "/yr"], ["Last invoice", last ? `${gbpk(last.total)} · ${Cal.fmtDay(last.d)}` : "–"], ["Overdue", gbp(overdue)]].map(([l, v]) => `<div><span class="l">${l}</span><span class="v">${v}</span></div>`).join("");
    },
    tab(force) {
      const b = biz(), o = b.orgs[PE.state.org], el = $("#ba-tab"); if (!o || !el) return;
      if (atab === "sites") {
        if (!force && el.dataset.t === "sites") return; el.dataset.t = "sites";
        const groups = o.entities.map((ent, k) => [ent, o.sites.filter((_, j) => o.entities.length === 1 || (j % o.entities.length) === k)]);
        el.innerHTML = `<div class="card"><div class="scroll" style="max-height:520px"><table class="tbl"><thead><tr><th>Site</th><th>Region</th><th>MPAN</th><th class="r">MWh/yr</th><th>Metering</th><th>VAT</th><th>CCL</th></tr></thead><tbody>${groups.map(([ent, sites]) => `<tr><td colspan="7" class="mono" style="color:var(--k-business);font-size:11px;padding-top:12px">${esc(ent)} · ${sites.length} site${sites.length > 1 ? "s" : ""}</td></tr>` + sites.slice(0, 120).map(si => { const s = b.sites[si]; return `<tr class="click" data-site="${si}"><td>${esc(s.name)}<div class="dim mono" style="font-size:10.5px">${esc(S.SITE_TYPES[s.type].label)} · ${esc(s.postcode)}${s.live ? "" : " · not live"}</div></td><td>${esc(s.region.name)}</td><td class="mono" style="font-size:11px">${esc(s.mpan)}</td><td class="r num">${num(s.E / 1000)}</td><td>${s.hh ? `HH · ${num(s.kva)} kVA` : "Smart/AMR"}</td><td>${s.vatE === 0.05 ? '<span class="chip">5%</span>' : "20%"}</td><td>${s.vatE === 0.05 ? "exempt" : s.cca ? "CCA reduced" : "0.775p"}</td></tr>`; }).join("")).join("")}</tbody></table></div><p class="muted" style="font-size:12px;margin:10px 0 0">Select a site to see its half-hourly profile on the Usage tab.</p></div>`;
        el.querySelector("tbody").onclick = e => { const r = e.target.closest("[data-site]"); if (r) { siteSel = +r.dataset.site; atab = "usage"; $$("#ba-tabs button").forEach(y => y.setAttribute("aria-selected", y.dataset.t === "usage")); this.tab(true); } };
      } else if (atab === "usage") {
        if (!force && el.dataset.t === "usage") return; el.dataset.t = "usage";
        const d = Math.max(0, today() - 1);
        const s = siteSel != null && b.sites[siteSel]?.org === o.i ? b.sites[siteSel] : null;
        const hh = new Array(48).fill(0), buf = new Float32Array(48);
        const list = s ? [s] : o.sites.map(si => b.sites[si]).filter(x => x.live);
        for (const x of list.slice(0, 160)) { b.siteDay(x, d, buf); for (let h = 0; h < 48; h++) hh[h] += buf[h] * (list.length > 160 ? list.length / 160 : 1); }
        const daily = [], lb = []; for (let x = Math.max(0, today() - 60); x < today(); x++) { let e = 0; for (const y of list) e += b.eK[y.i * 182 + x]; daily.push(e / 1000); if (Cal.dayOfMonth(x) === 1) lb.push([daily.length - 1, Cal.fmtDay(x)]); }
        el.innerHTML = `<div class="grid" style="gap:14px"><div class="card"><div class="ch"><span>${s ? esc(s.name) : "All sites"}: ${Cal.fmtDow(d)} ${Cal.fmtDay(d)}</span><span class="sub">kWh per half-hour</span></div><canvas class="chart" id="ba-hh"></canvas><div class="legend" style="margin-top:6px"><span><i style="background:#f5a3c7"></i>Electricity</span><span><i style="background:rgba(248,113,113,.18)"></i>DUoS red band 16:00–19:00 (weekdays)</span>${s ? '<button class="pillbtn" id="ba-all" style="margin-left:auto">Show all sites</button>' : ""}</div></div>
          <div class="card"><div class="ch"><span>Daily electricity, last 60 days</span><span class="sub">MWh</span></div><canvas class="chart" id="ba-daily"></canvas></div></div>`;
        PE.barChart($("#ba-hh"), { h: 190, series: [{ v: hh, color: "#f5a3c7" }], labels: [[0, "00:00"], [12, "06:00"], [24, "12:00"], [36, "18:00"], [47, "23:30"]], shade: [[32, 38, "rgba(248,113,113,.10)"]], fmt: v => v >= 1000 ? (v / 1000).toFixed(1) + "k" : v.toFixed(0) });
        PE.barChart($("#ba-daily"), { h: 160, series: [{ v: daily, color: "#f5a3c7" }], labels: lb, fmt: v => v.toFixed(v < 10 ? 1 : 0) });
        const all = $("#ba-all"); if (all) all.onclick = () => { siteSel = null; this.tab(true); };
      } else if (atab === "invoices") {
        if (!force && el.dataset.t === "invoices") return; el.dataset.t = "invoices";
        const inv = o.invoices.slice().reverse(), last = inv[0];
        el.innerHTML = `<div class="grid g2"><div class="card"><div class="ch"><span>Invoices</span><span class="sub">consolidated, monthly</span></div><div class="scroll" style="max-height:420px"><table class="tbl"><thead><tr><th>Invoice</th><th>Issued</th><th class="r">Net</th><th class="r">CCL</th><th class="r">VAT</th><th class="r">Total</th><th>Status</th></tr></thead><tbody>${inv.map(i => `<tr><td class="mono" style="font-size:11px">${i.id}</td><td>${Cal.fmtDay(i.d)}</td><td class="r num">${gbp(i.net)}</td><td class="r num">${gbp(i.ccl)}</td><td class="r num">${gbp(i.vat)}</td><td class="r num">${gbp(i.total)}</td><td><span class="chip ${i.status === "paid" ? "live" : i.status === "held" ? "psr" : i.due < biz().d ? "arrears" : ""}">${i.status === "issued" && i.due < biz().d ? "overdue" : i.status}</span></td></tr>`).join("") || '<tr><td colspan="7" class="muted">No invoices yet.</td></tr>'}</tbody></table></div></div>
          <div class="card"><div class="ch"><span>${last ? last.id : "Latest invoice"}</span><span class="sub">${last ? `${last.lines.length} site lines` : ""}</span></div>${last ? `<div class="scroll" style="max-height:330px"><table class="tbl"><thead><tr><th>Site</th><th class="r">kWh</th><th class="r">Energy</th><th class="r">Non-comm.</th><th class="r">CCL</th><th class="r">VAT</th><th class="r">Total</th></tr></thead><tbody>${last.lines.slice(0, 80).map(l => `<tr><td>${esc(b.sites[l.site].name)}${l.vatRate === 0.05 ? ' <span class="chip">5% VAT</span>' : ""}</td><td class="r num">${num(l.eKwh + l.gKwh)}</td><td class="r num">${gbp(l.energy + l.standing)}</td><td class="r num">${gbp(l.nonCommodity + l.capacity)}</td><td class="r num">${gbp(l.ccl)}</td><td class="r num">${gbp(l.vat)}</td><td class="r num">${gbp(l.total)}</td></tr>`).join("")}${last.adjustments.map(a => `<tr><td colspan="6">Adjustment: ${esc(a.label)}</td><td class="r num">${gbp(a.amount, 2)}</td></tr>`).join("")}</tbody></table></div>${last.commissionDisclosed ? `<p class="muted" style="font-size:12px;margin:8px 0 0">Broker commission included this month: about ${gbp(last.commissionDisclosed)} (disclosed under the non-domestic commission rules).</p>` : ""}${last.explanation ? `<p style="font-size:12.5px;color:var(--lav);margin:6px 0 0">${esc(last.explanation)}</p>` : ""}` : '<p class="muted">The first invoice is issued on the third working day of the month.</p>'}</div></div>`;
      } else if (atab === "memory") {
        el.dataset.t = "memory";
        const groups = [["fact", "Organisation facts"], ["pref", "Preferences"], ["commit", "Commitments Peak made"], ["signal", "Signals"]];
        el.innerHTML = `<div class="mem">${groups.map(([k, l]) => `<div class="memk"><h4>${l}</h4><ul>${o.memory.filter(m => m.kind === k).slice(-8).reverse().map(m => `<li>${esc(m.text)}<div class="src">${esc(m.src)}${m.d >= 0 ? " · " + Cal.fmtDay(m.d) : ""}</div></li>`).join("") || '<li class="dim" style="list-style:none;margin-left:-16px">Nothing yet</li>'}</ul></div>`).join("")}</div>
          <div class="card" style="margin-top:12px"><div class="ch"><span>Contacts and authority</span></div><table class="tbl"><tbody>${o.contacts.map(c => `<tr><td>${esc(c.name)}</td><td class="dim">${esc(c.role)}</td><td class="dim" style="font-size:12px">${/Finance|Owner/.test(c.role) ? "Signs contracts and receives invoices" : /procurement/.test(c.role) ? "Approves hedge trades above mandate" : "Site access and faults"}</td></tr>`).join("")}</tbody></table></div>`;
      } else if (atab === "timeline") {
        el.dataset.t = "timeline";
        el.innerHTML = `<div class="card"><div class="tl">${o.timeline.slice().reverse().map(t => `<div class="tli" style="--kc:${PE.kc(t.agent)}"><span class="d">${Cal.fmtDay(t.d)} ${Cal.fmtHH(t.hh)}</span><span class="bd">${t.agent}</span><span><b>${esc(t.type)}</b> · ${esc(t.text)}</span></div>`).join("") || '<p class="muted">No events yet.</p>'}</div></div>`;
      } else if (atab === "flex") {
        if (!force && el.dataset.t === "flex" && b.hh % 12) return; el.dataset.t = "flex";
        const of = b.flex.orgs.get(o.i); if (!of) { el.innerHTML = '<p class="muted">Not offered site flex.</p>'; return; }
        const tot = Object.values(of.value).reduce((s, v) => s + v, 0), env = o.memory.find(m => /Flex envelope/.test(m.text));
        const rows = of.sites.map(si => b.flex.st[si]).filter(Boolean).sort((x, y) => y.value - x.value);
        const kit = st => Object.entries(st.nominal).filter(([, v]) => v > 0).map(([k, v]) => `${S.ASSET_LABEL[k]} ${S.fmtKw(v)}`).join(" · ") + (st.genBlockedKw ? ` · generator ${S.fmtKw(st.genBlockedKw)} (no permit)` : "");
        el.innerHTML = `<div class="grid g2"><div class="card"><div class="ch"><span>Shared savings</span><span class="chip ${of.status === "live" ? "live" : ""}">${esc(of.status)}</span></div><dl class="kv"><dt>Offered</dt><dd>${Cal.fmtDay(of.offeredD, true)}</dd><dt>Live</dt><dd>${of.liveD != null ? Cal.fmtDay(of.liveD, true) : "–"}</dd><dt>Envelope</dt><dd>${esc(env ? env.text.replace("Flex envelope: ", "") : "–")}</dd><dt>Value</dt><dd>${gbp(tot)} this winter · customer's 70% ${gbp(tot * 0.7)}</dd><dt>Process moves</dt><dd>${of.processAllowance} a week${of.extraProcess ? ` (+${of.extraProcess} agreed)` : ""}</dd></dl>
          <table class="tbl" style="margin-top:10px"><tbody>${Object.entries(of.value).filter(([, v]) => v > 0.5).map(([k, v]) => `<tr><td>${esc(S.STREAM_LABEL[k])}</td><td class="r num">${gbp(v)}</td></tr>`).join("")}</tbody></table></div>
          <div class="card"><div class="ch"><span>Monthly flex statements</span><span class="sub">credited on the next invoice</span></div><table class="tbl"><thead><tr><th>Month</th><th class="r">Value</th><th class="r">Credit</th><th class="r">Fee</th></tr></thead><tbody>${of.statements.slice().reverse().map(st => `<tr><td>${["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"][st.month]}</td><td class="r num">${gbp(st.total)}</td><td class="r num" style="color:var(--ok)">${gbp(-st.credit)}</td><td class="r num">${st.fee ? gbp(st.fee) : "–"}</td></tr>`).join("") || '<tr><td colspan="4" class="muted">First statement on the 1st of next month.</td></tr>'}</tbody></table><p class="muted" style="font-size:12px;margin:8px 0 0">${o.contract.type === "fixed" ? "Fixed contract: the customer gets 70% of all flex value as a credit." : "Pass-through contract: lower red-band volumes already cut the DUoS line, so Peak's 30% of that saving is charged as a fee and 70% of everything else is credited."}</p></div></div>
          <div class="card" style="margin-top:12px"><div class="ch"><span>Sites</span><span class="sub">${rows.length} under Site Asset Agents</span></div><div class="scroll" style="max-height:340px"><table class="tbl"><thead><tr><th>Site</th><th>Assets at 17:00</th><th class="r">Value</th></tr></thead><tbody>${rows.map(st => `<tr><td>${esc(b.sites[st.site].name)}<div class="dim" style="font-size:11px">${esc(b.sites[st.site].region.name)}</div></td><td style="font-size:12px">${esc(kit(st))}</td><td class="r num">${gbp(st.value)}</td></tr>`).join("")}</tbody></table></div></div>`;
      } else if (atab === "copilot") {
        if (!force && el.dataset.t === "copilot") return; el.dataset.t = "copilot";
        this.copilot(el, o);
      }
    },
    copilot(el, o) {
      const b = biz(), am = !!o.am;
      const log = (PE.bizChats[o.i] = PE.bizChats[o.i] || [{ r: "a", t: am ? `I'm ${o.am}'s copilot for ${o.name}. I can pull invoices, site data, contract terms and the hedge position, and draft anything you need to send.` : `Hello, I'm Peak's agent for ${o.name}. Ask about invoices, sites, VAT or your contract.` }]);
      const live = !!PE.state.sample;
      const sugg = am ? ["Prepare a renewal brief", "Why did the last invoice go up?", b.flex.orgs.get(o.i)?.status === "live" ? "What has site flex earned them?" : "What's our hedge position for summer?", "Draft a reply about the DUoS charges"] : ["Why is VAT 20% on my bill?", "When does my contract end?", "Explain my last invoice", "Can I pay by Direct Debit?"];
      el.innerHTML = `<div class="chat"><div class="cbar"><span class="chip ${live ? "live" : ""}">${live ? "Live Claude" : "Simulated replies"}</span><span class="muted">${am ? `You are ${esc(o.am)}, the account manager.` : `You are ${esc(o.contacts[0].name)}, ${esc(o.contacts[0].role.toLowerCase())}.`} Tools run against the live simulation.</span></div>
        <div class="msgs" id="bc-msgs"></div><div><div class="sugg" id="bc-sugg">${sugg.map(q => `<button>${q}</button>`).join("")}</div><form class="cin" id="bc-form"><input id="bc-in" placeholder="Ask the ${am ? "copilot" : "agent"}" aria-label="Message" autocomplete="off"><button class="pillbtn pri" type="submit">Send</button></form></div></div>`;
      const draw = () => { const m = $("#bc-msgs"); if (!m) return; m.innerHTML = log.map(x => `<div class="msg ${x.r}">${esc(x.t)}</div>`).join(""); m.scrollTop = m.scrollHeight; };
      draw();
      const send = async q => { if (!q.trim()) return; log.push({ r: "u", t: q }); const bub = { r: "a", t: "…" }; log.push(bub); draw(); try { bub.t = await this.reply(o, log, q, bub, draw); } catch (e) { bub.t = this.fallback(o, q); } draw(); };
      $("#bc-form").onsubmit = e => { e.preventDefault(); const v = $("#bc-in").value; $("#bc-in").value = ""; send(v); };
      $("#bc-sugg").onclick = e => { const x = e.target.closest("button"); if (x) send(x.textContent); };
    },
    summary(o) {
      const b = biz(), p = o.contract.price, last = o.invoices.filter(i => i.status !== "held").slice(-2);
      return { name: o.name, account: o.id, segment: S.SEG_LABEL[o.seg], sector: o.sector, sites: o.sites.length, annualElectricityMWh: Math.round(o.annualMWh), annualGasMWh: Math.round(o.annualGasMWh), contract: { type: o.contract.type, ends: Cal.fmtDay(Math.min(181, o.contract.end), true) + (o.contract.end > 181 ? " (beyond simulation window)" : ""), electricityPencePerKWh: +p.eUnit.toFixed(2), gasPencePerKWh: +p.gUnit.toFixed(2), broker: o.broker, brokerUpliftPencePerKWh: +p.brokerUplift.toFixed(2) }, creditScore: o.score, paymentTermsDays: o.terms, accountManager: o.am,
        lastInvoices: last.map(i => ({ id: i.id, issued: Cal.fmtDay(i.d), netGBP: Math.round(i.net), cclGBP: Math.round(i.ccl), vatGBP: Math.round(i.vat), totalGBP: Math.round(i.total), electricityKWh: Math.round(i.lines.reduce((s, l) => s + l.eKwh, 0)), gasKWh: Math.round(i.lines.reduce((s, l) => s + l.gKwh, 0)), adjustments: i.adjustments, status: i.status })),
        vatTreatment: { sitesAt5pc: o.sites.filter(si => b.sites[si].vatE === 0.05).length, sitesAt20pc: o.sites.filter(si => b.sites[si].vatE === 0.2).length, rule: "5% VAT and no CCL below ~33 kWh/day electricity or ~145 kWh/day gas" },
        hedge: o.contract.type === "flexible" ? { "Sum-26": b.hedgePosition(o, "Sum-26"), "Win-26": b.hedgePosition(o, "Win-26") } : null, memory: o.memory.map(m => m.kind + ": " + m.text), today: Cal.fmtDay(today(), true) };
    },
    async reply(o, log, q, bub, draw) {
      if (!PE.state.sample) return this.fallback(o, q);
      const self = this, tm = t => { log.splice(log.length - 1, 0, { r: "tool", t }); draw(); };
      const tools = [
        { name: "get_account", description: "Organisation summary: contract and prices, last invoices, VAT/CCL treatment, hedge position, memory.", inputSchema: { type: "object", properties: {} }, execute: async () => { tm("get_account"); return self.summary(o); } },
        { name: "get_sites", description: "Sites with type, region, annual kWh, metering and VAT rate.", inputSchema: { type: "object", properties: {} }, execute: async () => { tm("get_sites"); return o.sites.slice(0, 60).map(si => { const s = biz().sites[si]; return { name: s.name, type: S.SITE_TYPES[s.type].label, region: s.region.name, annualKWh: Math.round(s.E), gasKWh: Math.round(s.G), halfHourly: s.hh, kVA: s.kva, vat: s.vatE }; }); } },
        { name: "get_site_flex", description: "Site flexibility for this organisation: enrolment status, sites and flexible assets, value by stream this winter, monthly shared-savings statements (customer keeps 70%).", inputSchema: { type: "object", properties: {} }, execute: async () => { tm("get_site_flex"); const of = biz().flex.orgs.get(o.i); if (!of) return { enrolled: false, reason: "Not offered: needs half-hourly sites with flexible assets" }; return { status: of.status, sites: of.sites.length, valueGBPByStream: Object.fromEntries(Object.entries(of.value).map(([k, v]) => [S.STREAM_LABEL[k], Math.round(v)])), customerShare: 0.7, statements: of.statements.map(x => ({ month: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar"][x.month], valueGBP: Math.round(x.total), creditGBP: Math.round(x.credit), feeGBP: Math.round(x.fee) })), envelope: o.memory.filter(m => /Flex envelope/.test(m.text)).map(m => m.text) }; } },
        { name: "get_forward_curve", description: "Current forward prices (£/MWh) for Summer 26 and Winter 26 and the 20-day trend.", inputSchema: { type: "object", properties: {} }, execute: async () => { tm("get_forward_curve"); const d = today(); return { sum26: +S.CURVE.sum26[d].toFixed(2), win26: +S.CURVE.win26[d].toFixed(2), sum26_20dAgo: +S.CURVE.sum26[Math.max(0, d - 20)].toFixed(2), win26_20dAgo: +S.CURVE.win26[Math.max(0, d - 20)].toFixed(2) }; } },
      ];
      const sys = `You are ${o.am ? `the account manager copilot helping ${o.am}` : "the Account Agent speaking to the customer"} for ${o.name}, a ${S.SEG_LABEL[o.seg]} customer of Peak Energy, a fictional UK business energy supplier in a demo. Use tools for every figure; never invent numbers. Plain British English, under 140 words, no headings; short lists are fine for briefs. You cannot change prices or terms; ${o.am ? "draft, and let the account manager decide" : "offer to pass contract changes to the team"}.`;
      const msgs = []; const conv = log.filter(x => x.r !== "tool" && x !== bub);
      conv.forEach((x, i) => msgs.push({ role: x.r === "u" ? "user" : "assistant", content: x.t }));
      while (msgs.length && msgs[0].role !== "user") msgs.shift();
      if (msgs.length) msgs[0].content = sys + "\n\n" + msgs[0].content;
      const res = await PE.ask(msgs, { tools, modelTier: "default", cache: false, onText: ({ text }) => { bub.t = text; draw(); } });
      biz().task(o.am ? "KM" : "AC", 2, `${o.am ? "Copilot" : "Account Agent"} answered: ${o.name}`, { org: o.i, detail: `"${q}"` });
      return res.text;
    },
    fallback(o, q) {
      const b = biz(), x = q.toLowerCase(), inv = o.invoices.filter(i => i.status !== "held").slice(-2), p = o.contract.price;
      if (/renewal|brief/.test(x)) return `Renewal brief for ${o.name}\n• Contract: ${o.contract.type}, ends ${Cal.fmtDay(Math.min(181, o.contract.end), true)}; ${p.eUnit.toFixed(2)}p/kWh electricity.\n• Volume: ${num(o.annualMWh)} MWh electricity, ${num(o.annualGasMWh)} MWh gas across ${o.sites.length} sites.\n• Market: Summer 26 £${S.CURVE.sum26[today()].toFixed(2)}/MWh, Winter 26 £${S.CURVE.win26[today()].toFixed(2)}/MWh.\n• Risks: ${o.memory.filter(m => m.kind === "signal").map(m => m.text).join("; ") || "none flagged"}.\n• Suggest: open the renewal 4 months out with a fixed and a flexible option.`;
      if (/invoice|bill|up/.test(x)) { if (inv.length < 2) return "There's only one invoice so far, so nothing to compare yet."; const [a, c] = inv, ek = i => i.lines.reduce((s, l) => s + l.eKwh, 0); return `${c.id} was ${gbp(c.total)} against ${gbp(a.total)} before. Electricity went from ${num(ek(a))} to ${num(ek(c))} kWh${c.adjustments.length ? `, and it includes ${c.adjustments.map(z => z.label).join(", ")} (${gbp(c.adjustments.reduce((s, z) => s + z.amount, 0))})` : ""}. CCL ${gbp(c.ccl)}, VAT ${gbp(c.vat)}.`; }
      if (/hedge|summer|winter/.test(x)) { if (o.contract.type !== "flexible") return `${o.name} is on a ${o.contract.type} contract, so there's no hedge to manage.`; const h = b.hedgePosition(o, "Sum-26"), w = b.hedgePosition(o, "Win-26"); return `Summer 26: ${pct(h.share, 0)} bought at £${h.avg.toFixed(2)}/MWh average; market now £${h.now.toFixed(2)} (${h.mtm >= 0 ? "+" : ""}${gbp(h.mtm)}). Winter 26: ${pct(w.share, 0)} bought at £${w.avg.toFixed(2)}; market £${w.now.toFixed(2)}.`; }
      if (/vat/.test(x)) { const low = o.sites.filter(si => b.sites[si].vatE === 0.05).length; return `${low ? `${low} of your sites use under about 33 kWh a day, so they get 5% VAT and no Climate Change Levy.` : "Your sites use more than the de minimis threshold (about 33 kWh a day of electricity), so VAT is 20% and CCL applies at 0.775p/kWh."} If most of a site's energy is for domestic or charitable use, send us a VAT declaration and we'll apply 5%.`; }
      if (/duos|reply/.test(x)) return `Draft: "DUoS covers the cost of the local network. On your pass-through contract it's billed at actual rates, with higher red-band charges between 16:00 and 19:00 on weekdays. Your half-hourly sites used about ${pct(0.16, 0)} of their electricity in the red band last month; moving load out of that window is the quickest way to reduce it."`;
      if (/flex|triad|capacity|dfs/.test(x)) { const of = b.flex.orgs.get(o.i); if (!of) return `${o.name} hasn't been offered site flex: it needs half-hourly sites with flexible assets.`; const tot = Object.values(of.value).reduce((s, v) => s + v, 0); return of.status !== "live" ? `Site flex status: ${of.status}.` : `${of.sites.length} sites are under Site Asset Agents. This winter they've earned ${gbp(tot)}: ${Object.entries(of.value).filter(([, v]) => v > 1).map(([k, v]) => `${S.STREAM_LABEL[k].toLowerCase()} ${gbp(v)}`).join(", ")}. ${o.name} keeps 70% (${gbp(tot * 0.7)}), credited monthly on the invoice.`; }
      if (/contract|end/.test(x)) return `Your ${o.contract.type} contract runs to ${Cal.fmtDay(Math.min(181, o.contract.end), true)}${o.contract.end > 181 ? " (beyond this simulation)" : ""}. We'll send renewal options about four months before.`;
      return "I can help with invoices, VAT and CCL, sites, your contract and, for flexible contracts, the hedge position.";
    },
  };

  // ======================= BILLING VALIDATION =======================
  let selRun = null;
  PE.views["b-billing"] = {
    mount(el) {
      el.innerHTML = `<div class="view"><div class="vhead"><div><h1>Billing validation</h1><p>On the third working day of each month the Invoice Validation Agent bills every organisation: site by site, with pass-through charges at actual rates, VAT and CCL treatment checked per site, and consolidated invoices issued to each customer's format. The Pass-through Agent reconciles industry rebills into the next run.</p></div><div id="bb-status"></div></div>
        <div class="pipe" id="bb-pipe"></div>
        <div class="grid g2"><div class="card"><div class="ch"><span>Checks in this run</span><span class="sub">sites or accounts</span></div><div id="bb-checks"></div></div>
          <div class="card"><div class="ch"><span>Holds</span><span class="sub" id="bb-hsub"></span></div><div class="scroll" style="max-height:300px"><table class="tbl"><thead><tr><th>Customer</th><th>Why</th><th>Outcome</th></tr></thead><tbody id="bb-holds"></tbody></table></div></div></div>
        <div class="card"><div class="ch"><span>Industry rebills (pass-through reconciliation)</span><span class="sub">fixed-price customers are unaffected</span></div><div class="scroll"><table class="tbl"><thead><tr><th>ID</th><th>Received</th><th>Rebill</th><th>Status</th><th class="r">Contracts</th><th class="r">Net £</th><th class="r">Disputes</th></tr></thead><tbody id="bb-rb"></tbody></table></div></div>
        <div class="card"><div class="ch"><span>Invoice runs</span></div><div class="scroll"><table class="tbl"><thead><tr><th>Run</th><th>Date</th><th class="r">Accounts</th><th class="r">Sites</th><th class="r">Invoiced</th><th class="r">Held</th><th class="r">Agent resolved</th><th class="r">To a person</th></tr></thead><tbody id="bb-runs"></tbody></table></div></div></div>`;
      el.onclick = e => { const r = e.target.closest("[data-run]"); if (r) { selRun = r.dataset.run; this.update(); } };
    },
    update() {
      if (!$("#bb-pipe")) return;
      const b = biz(), r = (selRun && b.runs.find(x => x.id === selRun)) || b.runs[b.runs.length - 1];
      if (!r) { $("#bb-status").innerHTML = '<span class="chip">First run: 3rd working day of November</span>'; $("#bb-pipe").innerHTML = '<div class="card muted" style="grid-column:1/-1">No business invoice run yet.</div>'; return; }
      const live = r.d === b.d && r.doneHH == null;
      $("#bb-status").innerHTML = `<span class="chip ${live ? "onboarding" : "live"}">${live ? "In flight · " + r.stageNames[r.stage] : "Complete"}</span> <span class="mono muted" style="font-size:12px">${r.id} · ${Cal.fmtDay(r.d, true)}</span>`;
      const c = r.counts;
      const st = [[r.stageNames[0], num(c.sites), "sites with volumes", "MD"], [r.stageNames[1], num(c.rated), "sites rated", "IV · PT"], [r.stageNames[2], num(c.taxChecked), "VAT and CCL treatment", "IV · CT"], [r.stageNames[3], num(c.orgs - c.held), `${c.held} held`, "PG"], [r.stageNames[4], `${c.autoResolved}/${c.held}`, `${c.escalated} to a person`, "IV → people"], [r.stageNames[5], gbpk(r.total), `${num(c.issued)} invoices`, "FI · CC"]];
      $("#bb-pipe").innerHTML = st.map(([n, v, s, a], i) => `<div class="stage ${i < r.stage || r.doneHH != null ? "done" : i === r.stage && live ? "active" : ""}"><span class="sn">${i + 1} · ${esc(n)}</span><span class="sv">${i <= r.stage || r.doneHH != null ? v : "–"}</span><span class="ss">${esc(s)}</span><span class="ag-mini">${a}</span></div>`).join("");
      $("#bb-checks").innerHTML = `<table class="tbl"><tbody>${Object.entries(r.checks).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r num">${num(v)}</td></tr>`).join("")}</tbody></table>`;
      $("#bb-hsub").textContent = `${r.holds.length} held · ${r.holds.filter(h => h.escalated).length} escalated`;
      $("#bb-holds").innerHTML = r.holds.map(h => { const o = b.orgs[h.org]; return `<tr><td><a href="#" data-org="${o.i}" style="color:var(--fg)">${esc(o.name)}</a><div class="dim" style="font-size:11px">${S.SEG_LABEL[o.seg]}</div></td><td>${esc(h.reason)}</td><td>${h.escalated ? '<span class="chip psr">To billing & pass-through</span>' : esc(h.resolution)}</td></tr>`; }).join("") || '<tr><td colspan="3" class="muted">No holds.</td></tr>';
      $("#bb-rb").innerHTML = b.rebills.slice().reverse().map(x => `<tr><td class="mono">${x.id}</td><td>${Cal.fmtDay(x.d)}</td><td>${esc(x.label)}<div class="dim" style="font-size:11px">${esc(x.detail)}</div></td><td><span class="chip ${x.status === "posted" ? "live" : "onboarding"}">${x.status}</span></td><td class="r num">${num(x.affected)}</td><td class="r num">${gbp(x.total)}</td><td class="r num">${x.disputes}</td></tr>`).join("") || '<tr><td colspan="7" class="muted">None received yet. The first arrives mid-November.</td></tr>';
      $("#bb-runs").innerHTML = b.runs.slice().reverse().map(x => `<tr class="click" data-run="${x.id}"><td class="mono">${x.id}</td><td>${Cal.fmtDay(x.d)}</td><td class="r num">${num(x.counts.orgs)}</td><td class="r num">${num(x.counts.sites)}</td><td class="r num">${gbpk(x.total)}</td><td class="r num">${x.counts.held}</td><td class="r num">${x.counts.autoResolved}</td><td class="r num">${x.counts.escalated}</td></tr>`).join("");
    },
  };

  // ======================= FLEX & TRADING =======================
  PE.views["b-trading"] = {
    mount(el) {
      el.innerHTML = `<div class="view"><div class="vhead"><div><h1>Forward trading</h1><p>I&amp;C customers on flexible purchasing buy their energy forward in tranches. The Trading Agent follows each customer's mandate (hedge path, maximum trade size) and buys on dips; anything above 25% of a season in one trade needs the customer's sign-off through their account manager.</p></div></div>
        <div class="kpis" id="bt-kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))"></div>
        <div class="card"><div class="ch"><span>Forward curve and tranches bought</span><span class="sub">£/MWh · dots are trades</span></div><canvas class="chart" id="bt-curve"></canvas><div class="legend" style="margin-top:6px"><span><i style="background:#f5a3c7"></i>Winter 26</span><span><i style="background:#699bfb"></i>Summer 26</span><span><i style="background:#4ade80"></i>Tranche bought</span></div></div>
        <div class="grid g-mc"><div class="card"><div class="ch"><span>Hedge position by customer</span><span class="sub">share of season volume bought</span></div><div class="scroll"><table class="tbl"><thead><tr><th>Customer</th><th class="r">Sum-26</th><th class="r">Avg £</th><th class="r">MtM</th><th class="r">Win-26</th><th class="r">Avg £</th><th class="r">MtM</th></tr></thead><tbody id="bt-pos"></tbody></table></div></div>
          <div class="card"><div class="ch"><span>Trading decisions</span></div><div class="feed" id="bt-feed" style="max-height:360px"></div></div></div>
        <div class="card"><div class="ch"><span>Site flexibility</span><span class="chip live">live</span></div><p class="muted" style="margin:0 0 10px;font-size:13px">Forward buying fixes the price of the energy; site flex changes when it is used. Site Asset Agents run batteries, EV depots, refrigeration, HVAC and process load at enrolled sites, and the Flex Trader sells the flexibility into triad avoidance, DFS, the Balancing Mechanism, DSO calls and the Capacity Market.</p><button class="pillbtn" data-go="b-flex">Open Site flex</button></div></div>`;
      el.onclick = e => { const g = e.target.closest("[data-go]"); if (g) PE.setView(g.dataset.go); };
      this.chart();
    },
    update() {
      if (!$("#bt-kpis")) return;
      const b = biz(), flex = b.orgs.filter(o => o.contract.type === "flexible" && o.status !== "prospect");
      const pos = flex.map(o => [o, b.hedgePosition(o, "Sum-26"), b.hedgePosition(o, "Win-26")]);
      const mtm = pos.reduce((s, [, x, y]) => s + x.mtm + y.mtm, 0), mwh = pos.reduce((s, [, x, y]) => s + x.mwh + y.mwh, 0);
      const trades = flex.reduce((s, o) => s + o.hedge.filter(h => h.d >= 0).length, 0);
      $("#bt-kpis").innerHTML = [["Flexible-purchasing customers", num(flex.length), "I&C", ""], ["Volume bought forward", num(mwh) + " MWh", "Sum-26 and Win-26", "a"], ["Tranches since 1 Oct", num(trades), `${b.exceptions.filter(e => e.type === "tranche").length} needed sign-off`, ""], ["Mark-to-market", gbpk(mtm), "vs today's curve (customer's position)", mtm >= 0 ? "ok" : "h"]].map(([l, v, s, c]) => `<div class="kpi ${c}"><span class="l">${l}</span><span class="v">${v}</span><span class="s">${s}</span></div>`).join("");
      $("#bt-pos").innerHTML = pos.map(([o, x, y]) => `<tr><td><a href="#" data-org="${o.i}" style="color:var(--fg)">${esc(o.name)}</a></td><td class="r num">${pct(x.share, 0)}</td><td class="r num">${x.avg.toFixed(1)}</td><td class="r num" style="color:${x.mtm >= 0 ? "var(--ok)" : "var(--bad)"}">${gbpk(x.mtm)}</td><td class="r num">${pct(y.share, 0)}</td><td class="r num">${y.avg.toFixed(1)}</td><td class="r num" style="color:${y.mtm >= 0 ? "var(--ok)" : "var(--bad)"}">${gbpk(y.mtm)}</td></tr>`).join("");
      $("#bt-feed").innerHTML = PE.feedHTML(b.feed.filter(f => f.agent === "TR").slice(-30).reverse(), "biz");
      if (b.hh === 23 || !this._c) { this.chart(); this._c = 1; }
    },
    chart() {
      const b = biz(), d = today(), n = d + 1; if (!$("#bt-curve")) return;
      const marksW = [], marksS = [];
      for (const o of b.orgs) for (const h of o.hedge) if (h.d >= 0 && h.d < n) (h.season === "Win-26" ? marksW : marksS).push([h.d, "#4ade80"]);
      const labels = []; for (let x = 0; x < n; x++) if (Cal.dayOfMonth(x) === 1) labels.push([x, Cal.monthLabel(Cal.monthIndex(x))]);
      PE.barChart($("#bt-curve"), { h: 210, series: [], n, shareAxis: true, line: [{ v: [...S.CURVE.win26.slice(0, n)], color: "#f5a3c7", width: 2, marks: marksW }, { v: [...S.CURVE.sum26.slice(0, n)], color: "#699bfb", width: 2, marks: marksS }], labels, padR: 10, fmt: v => v.toFixed(0) });
    },
    resize() { this.chart(); },
  };

  // ======================= BUSINESS DESK =======================
  const notes = {};
  PE.views["b-desk"] = {
    mount(el) {
      el.innerHTML = `<div class="view"><div class="vhead"><div><h1>Business desk</h1><p>Four people for the whole business book. Pricing approvals above £250k a year, credit and insolvency, large unexplained invoices, pass-through disputes, contract variations, customer sign-off on large hedge trades, and the flex decisions: Capacity Market bids, large event commitments, envelope changes and generator requests.</p></div><div class="toggle" id="bd-mode"><button data-m="auto">Simulated staff</button><button data-m="you">You're on shift</button></div></div>
        <div class="staffrow" id="bd-staff" style="grid-template-columns:repeat(4,minmax(0,1fr))"></div>
        <div class="grid g-mc"><div><div class="ch" style="margin-bottom:10px"><span>Waiting for a decision</span><span class="sub" id="bd-sub"></span></div><div class="exq" id="bd-q"></div></div>
          <div class="card"><div class="ch"><span>Recently decided</span></div><div class="scroll" style="max-height:640px"><table class="tbl"><thead><tr><th>Decision</th><th>By</th><th>When</th></tr></thead><tbody id="bd-done"></tbody></table></div></div></div></div>`;
      $("#bd-mode").onclick = e => { const x = e.target.closest("button"); if (!x) return; biz().autoStaff = x.dataset.m === "auto"; this.update(true); };
      $("#bd-q").onclick = e => { const x = e.target.closest("[data-act]"); if (!x) return; const id = +x.dataset.id; if (x.dataset.act === "ai") return this.ai(id); biz().resolveException(id, x.dataset.act, "you"); PE.toast(x.dataset.act === "approve" ? "Approved. The agent carries it out." : "Alternative chosen."); this.update(true); };
      this._sig = ""; this.update(true);
    },
    update(force) {
      if (!$("#bd-q")) return;
      const b = biz();
      $$("#bd-mode button").forEach(x => x.setAttribute("aria-pressed", (x.dataset.m === "auto") === b.autoStaff));
      const open = b.exceptions.filter(e => e.status === "open");
      $("#bd-staff").innerHTML = PE.BIZ_STAFF.map(p => { const mine = b.exceptions.filter(e => e.role === p.role), share = b.staff[p.role] || 1, w = mine.filter(e => e.status === "open").length / share, min = mine.filter(e => e.resolvedD === today()).reduce((s, e) => s + e.minutes, 0) / share; return `<div class="person"><div style="display:flex;gap:10px;align-items:center"><span class="av">${p.name.split(" ").map(x => x[0]).join("")}</span><div><b>${esc(p.name)}</b><br><span>${esc(p.role)}</span></div></div><span>${w.toFixed(w % 1 ? 1 : 0)} waiting · ${Math.round(min)} min today</span><div class="load"><i style="width:${Math.min(100, min / 450 * 100)}%"></i></div></div>`; }).join("");
      $("#bd-sub").textContent = `${open.length} open · ${b.exceptions.length} since 1 Oct`;
      const sig = open.map(e => e.id).join() + "|" + b.exceptions.length + "|" + Object.keys(notes).length;
      if (!force && sig === this._sig) return; this._sig = sig;
      $("#bd-q").innerHTML = open.slice().reverse().map(e => { const o = e.org != null ? b.orgs[e.org] : null; const age = ((b.d * 48 + b.hh) - (e.d * 48 + e.hh)) / 2; return `<article class="ex" style="border-left-color:var(--k-business)"><div class="h"><h3>${esc(e.title)}</h3><span class="meta"><span>${esc(e.role)}</span><span>${age < 1 ? "just now" : Math.round(age) + "h ago"}</span><span>raised by ${esc(PE.AG[e.agent]?.name ?? e.agent)}</span><span>rule ${esc(e.rule)}</span></span></div><p>${esc(e.summary)}</p><div class="rec"><div class="r1"><b>Agent recommends</b>${esc(e.recommendation)}</div><div class="r2"><b>Alternative</b>${esc(e.alternative)}</div></div><div class="ev">${e.evidence.map(x => `<span>${esc(x)}</span>`).join("")}</div>${notes[e.id] ? `<div class="ai-note">${esc(notes[e.id])}</div>` : ""}<div class="acts"><button class="pillbtn pri" data-act="approve" data-id="${e.id}">Approve recommendation</button><button class="pillbtn" data-act="override" data-id="${e.id}">Choose alternative</button><button class="pillbtn" data-act="ai" data-id="${e.id}">${PE.state.sample ? "Ask Claude for a second opinion" : "Explain this case"}</button>${o ? `<button class="pillbtn" data-org="${o.i}">Open ${esc(o.name)}</button>` : ""}</div></article>`; }).join("") || `<div class="card muted">Nothing waiting. Agents are handling everything inside their authority.</div>`;
      $("#bd-done").innerHTML = b.exceptions.filter(e => e.status !== "open").slice(-40).reverse().map(e => `<tr><td>${esc(e.title)}<div class="dim" style="font-size:11.5px">${e.status === "approved" ? "Approved: " + esc(e.recommendation) : "Alternative: " + esc(e.alternative)}</div></td><td>${esc(e.resolvedBy)}</td><td class="mono dim" style="font-size:11px;white-space:nowrap">${Cal.fmtDay(e.resolvedD)} ${Cal.fmtHH(e.resolvedHH)}</td></tr>`).join("");
    },
    async ai(id) {
      const b = biz(), e = b.exceptions.find(x => x.id === id); if (!e) return;
      const o = e.org != null ? b.orgs[e.org] : null;
      notes[id] = "Thinking…"; this.update(true);
      if (!PE.state.sample) { notes[id] = `Why this reached a person: ${e.summary} Rule ${e.rule} reserves it for ${e.role}.`; this.update(true); return; }
      try {
        const ctx = o ? `Customer: ${o.name}, ${S.SEG_LABEL[o.seg]}, ${o.sites.length} sites, ${Math.round(o.annualMWh)} MWh/yr, ${o.contract.type} contract, credit score ${o.score}. Memory: ${o.memory.map(m => m.text).join("; ")}.` : "";
        const r = await PE.ask(`You are a senior commercial reviewer at Peak Energy, a fictional UK business energy supplier. Give a crisp second opinion in under 90 words: agree or not with the recommendation, the main commercial or regulatory risk, and one thing to check. Plain English.\n\nCase: ${e.title}\n${e.summary}\nRule: ${e.rule}\nRecommendation: ${e.recommendation}\nAlternative: ${e.alternative}\nEvidence: ${e.evidence.join("; ")}\n${ctx}`, { modelTier: "default", cache: false, onText: ({ text }) => { notes[id] = text; this.update(true); } });
        notes[id] = r.text;
      } catch (err) { notes[id] = "Live Claude isn't available right now."; }
      this.update(true);
    },
  };

  // ======================= BUSINESS AGENT FLEET =======================
  PE.views["b-agents"] = {
    mount(el) {
      PE.state.bizAgent = PE.state.bizAgent || "AC";
      el.innerHTML = `<div class="view"><div class="vhead"><div><h1>Business agent fleet</h1><p>Thirteen business agents (including the three that run site flex) plus the shared Meter Data, Switching, Comms, Policy Guardian and Finance agents.</p></div></div>
        <div class="grid g-mc"><div class="card"><div class="scroll"><table class="tbl"><thead><tr><th>Agent</th><th>Type</th><th class="r">Tasks</th><th class="r">No model</th><th class="r">Small</th><th class="r">Large</th><th class="r">To a person</th></tr></thead><tbody id="bg-t"></tbody></table></div></div><div class="card" id="bg-d"></div></div></div>`;
      $("#bg-t").onclick = e => { const r = e.target.closest("[data-ag]"); if (r) { PE.state.bizAgent = r.dataset.ag; this.update(); } };
    },
    update() {
      if (!$("#bg-t")) return;
      const b = biz();
      $("#bg-t").innerHTML = FLEET.map(a => { const t = b.agentTotals[a.id]; return `<tr class="click" data-ag="${a.id}" style="${PE.state.bizAgent === a.id ? "background:var(--panel2)" : ""}"><td><span class="mono" style="color:${PE.KC[a.kind]}">${a.id}</span> ${esc(a.name)}</td><td class="dim">${esc(AGENT_KINDS[a.kind].label)}</td><td class="r num">${num(t.tasks)}</td><td class="r num">${num(t.t[0])}</td><td class="r num">${num(t.t[1])}</td><td class="r num">${num(t.t[2])}</td><td class="r num">${t.esc}</td></tr>`; }).join("");
      const a = PE.AG[PE.state.bizAgent], recent = b.feed.filter(f => f.agent === a.id).slice(-10).reverse();
      $("#bg-d").innerHTML = `<div class="ch"><span style="color:${PE.KC[a.kind]}">${a.id} · ${esc(a.name)}</span><span class="sub">${esc(a.count)}</span></div><p style="margin:0 0 12px;color:var(--lav)">${esc(a.job)}</p><table class="tbl"><tbody>${[["Triggers", a.triggers.join(" · ")], ["Tools", a.tools.join(" · ")], ["Memory", a.memory], ["Autonomy", a.autonomy], ["Model", a.model]].map(([k, v]) => `<tr><td class="mono dim" style="font-size:11px;width:84px">${k}</td><td>${esc(v)}</td></tr>`).join("")}</tbody></table><div class="ch" style="margin-top:14px"><span>Recent decisions</span></div><div style="display:grid;gap:2px">${PE.feedHTML(recent, "biz")}</div>`;
    },
  };
})();
