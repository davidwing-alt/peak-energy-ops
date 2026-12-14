// View: business site flexibility (Site Asset Agents, Flex Trader, Flex Settlement Agent).
(function () {
  const { $, $$, esc, gbp, gbpk, num, pct, Cal } = PE;
  const biz = () => PE.biz, F = () => PE.biz.flex, S = PE.S;
  const SC = { duos: "#f2b45a", wholesale: "#699bfb", dfs: "#f5a3c7", bm: "#b9b3e6", dso: "#aae2e5", triad: "#7dd3a8", cm: "#4ade80" };
  const AC = { hvac: "#699bfb", refrig: "#aae2e5", process: "#b9b3e6", battery: "#7dd3a8", ev: "#f5a3c7", gen: "#f2b45a" };
  const SVC = { DFS: "#f5a3c7", BM: "#b9b3e6", DSO: "#aae2e5", Triad: "#7dd3a8", "CM test": "#4ade80" };
  const today = () => Math.min(biz().d, 181);
  const mw = kw => S.fmtKw(kw);
  const HHL = [[0, "00:00"], [12, "06:00"], [24, "12:00"], [32, "16:00"], [38, "19:00"], [47, "23:30"]];
  let selSite = null;

  PE.views["b-flex"] = {
    mount(el) {
      el.innerHTML = `<div class="view">
        <div class="vhead"><div><h1>Site flex</h1><p>A Site Asset Agent runs each enrolled half-hourly site's HVAC, refrigeration, process lines, batteries, EV depot charging and permitted standby generation inside the envelope the customer agreed. Every weekday it moves load out of the 16:00–19:00 red band. The Flex Trader sells what is left, once per half-hour, into triad avoidance, NESO's Demand Flexibility Service, the Balancing Mechanism, DSO constraint calls and the Capacity Market. Customers keep 70% of the value.</p></div></div>
        <div id="sf-banner"></div>
        <div class="kpis" id="sf-kpis"></div>
        <div class="grid g2">
          <div class="card"><div class="ch"><span>Enrolled sites: <span id="sf-pday"></span></span><span class="sub">MW, half-hourly</span></div><canvas class="chart" id="sf-port"></canvas><div class="legend" style="margin-top:6px"><span><i style="background:rgba(105,155,251,.85)"></i>No flex</span><span><i style="background:#f2b45a"></i>Everyday optimisation</span><span><i style="background:#7dd3a8"></i>With events</span><span><i style="background:rgba(248,113,113,.14)"></i>Red band</span><span><i style="background:rgba(245,163,199,.16)"></i>Event windows</span></div></div>
          <div class="card"><div class="ch"><span>Value by week</span><span class="sub">£, all streams before the 70/30 split</span></div><canvas class="chart" id="sf-val"></canvas><div class="legend" id="sf-vleg" style="margin-top:6px"></div></div>
        </div>
        <div class="grid g-mc">
          <div class="card"><div class="ch"><span>Events</span><span class="sub">committed, delivered and coming up</span></div><div class="scroll" style="max-height:360px"><table class="tbl"><thead><tr><th>Day</th><th>Service</th><th>Window</th><th class="r">MW committed</th><th class="r">Delivered</th><th class="r">£/MWh</th><th class="r">Value</th></tr></thead><tbody id="sf-ev"></tbody></table></div></div>
          <div class="card"><div class="ch"><span>Flexible capacity at 17:00</span><span class="sub">by asset, winter weekday</span></div><div id="sf-mix"></div><div class="ch" style="margin-top:14px"><span>Policy Guardian exclusions</span><span class="sub" id="sf-bsub"></span></div><div class="scroll" style="max-height:150px" id="sf-block"></div></div>
        </div>
        <div class="grid g2">
          <div class="card"><div class="ch"><span>Triad tracker</span><span class="sub">TNUoS on the three highest-demand half-hours, Nov–Feb</span></div><div id="sf-triad"></div></div>
          <div class="card"><div class="ch"><span>Capacity Market</span><span class="sub">aggregated DSR unit</span></div><div id="sf-cm"></div></div>
        </div>
        <div class="grid g-mc">
          <div class="card"><div class="ch"><span>One site, kW</span><span class="sub" id="sf-ssub"></span></div><div id="sf-site"></div></div>
          <div class="card"><div class="ch"><span>Customers</span><span class="sub">value this winter · customer share</span></div><div class="scroll" style="max-height:520px"><table class="tbl"><thead><tr><th>Group</th><th class="r">Sites</th><th class="r">MW</th><th class="r">Value</th><th class="r">Their 70%</th></tr></thead><tbody id="sf-orgs"></tbody></table></div></div>
        </div>
        <div class="card"><div class="ch"><span>Flex decisions</span><span class="sub">Site Asset Agents, Flex Trader, Flex Settlement Agent</span></div><div class="feed" id="sf-feed" style="max-height:340px"></div></div>
      </div>`;
      el.onclick = e => {
        if (e.target.closest("#sf-on")) { PE.toast(F().inject("siteFlexOn")); this.update(true); return; }
        const r = e.target.closest("[data-sfo]"); if (r && !e.target.closest("[data-org]")) { const of = F().orgs.get(+r.dataset.sfo); if (of) { selSite = of.sites.slice().sort((a, b) => (F().st[b]?.value ?? 0) - (F().st[a]?.value ?? 0))[0]; this.site(); } }
        const sb = e.target.closest("[data-sfs]"); if (sb) { selSite = +sb.dataset.sfs; this.site(); }
      };
      this._d = -1; this._f = -1; this.update(true);
    },
    update(force) {
      if (!$("#sf-kpis")) return;
      const b = biz(), f = F(), Sm = f.summary(), d = today();
      $("#sf-banner").innerHTML = !Sm.on
        ? `<div class="banner off"><div><b>Site flex hasn't launched</b><p>Half-hourly sites at multi-site and I&amp;C customers can join on shared savings. Launching asks each group through its Account Agent or account manager. It launches by itself on 29 October.</p></div><button class="pillbtn pri" id="sf-on">Launch site flex</button></div>`
        : `<div class="banner"><div><b>${num(Sm.live)} groups and ${num(Sm.sites)} sites under Site Asset Agents</b><p>${num(Sm.offered)} groups offered · ${num(Sm.declined)} declined${Sm.pending ? ` · ${num(Sm.pending)} deciding or connecting` : ""}. Only half-hourly settled sites take part, because delivery is measured on half-hourly data; more sites become eligible as market-wide half-hourly settlement arrives.</p></div><span class="chip live">Flex Trader running</span></div>`;
      let wy = Math.max(0, d - 1); while (wy > Math.max(0, d - 7) && !(f.days[wy] && Cal.isWorkingDay(wy))) wy--; const agg = f.days[wy], red = agg ? agg.redKwh : 0, cust = Sm.total * S.FLEX_LIMITS.customerShare;
      const cmWon = f.cm.auctions.filter(a => a.status === "won");
      $("#sf-kpis").innerHTML = [
        ["Flexible at 17:00", Sm.mw.toFixed(1) + " MW", `${num(Sm.sites)} sites · ${mw(Sm.blockedGen)} of generators excluded`, "a"],
        ["Value this winter", gbpk(Sm.total), `customers' 70%: ${gbpk(cust)}`, "ok"],
        ["Events delivered", num(Sm.events), Sm.events ? `${pct(Sm.delivery, 0)} of committed MW delivered` : "first events after go-live", ""],
        ["Red band moved", (red / 1000).toFixed(1) + " MWh", agg ? `${Cal.fmtDow(wy)} ${Cal.fmtDay(wy)} · ${gbp(agg.value.duos)} DUoS avoided` : "–", ""],
        ["Triad warnings", num([...f.triadWarn].filter(x => x <= d).length), f.triadsKnown ? `triads confirmed: ${gbpk(Sm.value.triad)} avoided` : "triads confirmed in March", ""],
        ["Capacity Market", cmWon.length ? gbpk(cmWon.reduce((s, a) => s + a.value, 0)) + "/yr" : f.cm.testD != null ? f.cm.deratedMW.toFixed(1) + " MW" : "DSR test in Jan", cmWon.length ? `${cmWon.map(a => a.name).join(", ")} won` : f.cm.testD != null ? "de-rated, proven by test" : "unproven DSR unit", "a"],
      ].map(([l, v, s, c]) => `<div class="kpi ${c}"><span class="l">${l}</span><span class="v">${v}</span><span class="s">${s}</span></div>`).join("");
      const last = b.feed.length ? b.feed[b.feed.length - 1].id : 0;
      if (last !== this._f) { this._f = last; $("#sf-feed").innerHTML = PE.feedHTML(b.feed.filter(x => x.agent === "SA" || x.agent === "FX" || x.agent === "FS" || /[Ff]lex/.test(x.title)).slice(-50).reverse(), "biz"); }
      if (force || this._d !== b.d || b.hh % 8 === 0) { this._d = b.d; this.events(); this.mix(Sm); this.triad(); this.cmCard(); this.orgs(); }
      if (force || this._cd !== b.d) { this._cd = b.d; this.charts(); this.site(); }
    },
    charts() {
      const f = F(), d = today();
      // most recent day with data; prefer the latest day that had an event
      const y = f.showDay(d), agg = f.days[y], c = $("#sf-port");
      if (c) {
        if (!agg) { c.getContext("2d").clearRect(0, 0, c.width, c.height); $("#sf-pday").textContent = "no data yet"; }
        else {
          const k = v => [...v].map(x => x * 2 / 1000);
          const evs = f.eventsFor(y).filter(e => e.mwCommitted > 0);
          $("#sf-pday").textContent = `${Cal.fmtDow(y)} ${Cal.fmtDay(y)}${evs.length ? " · " + evs.map(e => e.service).join(", ") : ""}`;
          PE.barChart(c, { h: 200, series: [], n: 48, shareAxis: true, line: [{ v: k(agg.base), color: "rgba(105,155,251,.85)", width: 2 }, { v: k(agg.bau), color: "#f2b45a", width: 1.6, dash: [4, 3] }, { v: k(agg.act), color: "#7dd3a8", width: 2.4 }], labels: HHL, shade: [[32, 38, "rgba(248,113,113,.08)"], ...evs.map(e => [e.from, e.to + 1, "rgba(245,163,199,.14)"])], fmt: v => v.toFixed(0), padR: 10 });
        }
      }
      // value by ISO week since launch
      const from = f.launchD, weeks = [], labels = [];
      for (let x = from; x < d; x++) { const w = Math.floor((x - from) / 7); if (!weeks[w]) { weeks[w] = { duos: 0, wholesale: 0, dfs: 0, bm: 0, dso: 0, triad: 0 }; if (w % 3 === 0) labels.push([w, Cal.fmtDay(x)]); } const a = f.days[x]; if (a) for (const s in weeks[w]) weeks[w][s] += a.value[s]; }
      const keys = ["duos", "wholesale", "dfs", "bm", "dso", "triad"];
      if ($("#sf-val") && weeks.length) PE.barChart($("#sf-val"), { h: 200, series: keys.map(k => ({ v: weeks.map(w => w ? w[k] : 0), color: SC[k] })), labels, fmt: v => v >= 1000 ? "£" + Math.round(v / 1000) + "k" : "£" + Math.round(v) });
      $("#sf-vleg").innerHTML = keys.map(k => `<span><i style="background:${SC[k]}"></i>${esc(S.STREAM_LABEL[k])}</span>`).join("");
    },
    events() {
      const f = F(), d = today(), all = f.allEvents().filter(e => e.d <= d + 1 && (e.mwCommitted > 0 || e.status === "delivered"));
      const rows = all.slice(-60).reverse();
      $("#sf-ev").innerHTML = rows.map(e => {
        const done = e.status === "delivered", tri = e.service === "Triad";
        const del = done ? (tri ? mw(e.mwDelivered * 1000) + " lower" : pct(e.mwDelivered / Math.max(0.001, e.mwCommitted), 0)) : '<span class="chip onboarding">planned</span>';
        return `<tr><td class="mono" style="font-size:11.5px;white-space:nowrap">${Cal.fmtDow(e.d)} ${Cal.fmtDay(e.d)}</td><td><span class="tier" style="background:${SVC[e.service]}"></span>${esc(tri ? "Triad warning" : e.service === "DSO" ? "DSO · " + e.zone : e.service)}</td><td class="mono" style="font-size:11.5px">${Cal.fmtHH(e.from)}–${Cal.fmtHH(e.to + 1)}</td><td class="r num">${tri ? "–" : e.mwCommitted.toFixed(1)}</td><td class="r num">${del}</td><td class="r num">${e.price || "–"}</td><td class="r num">${done && e.value ? gbp(e.value) : tri ? "March" : "–"}</td></tr>`;
      }).join("") || '<tr><td colspan="7" class="muted">No events yet.</td></tr>';
    },
    mix(Sm) {
      const tot = Object.values(Sm.mix).reduce((s, v) => s + v, 0) || 1, mx = Math.max(...Object.values(Sm.mix), 1);
      $("#sf-mix").innerHTML = `<div style="display:grid;gap:7px">${Object.entries(Sm.mix).map(([k, v]) => `<div style="display:grid;grid-template-columns:140px 1fr 70px;gap:10px;align-items:center;font-size:12.5px"><span>${esc(S.ASSET_LABEL[k])}</span><span style="height:9px;border-radius:5px;background:rgba(222,218,244,.07);overflow:hidden"><i style="display:block;height:100%;width:${(v / mx) * 100}%;background:${AC[k]}"></i></span><span class="num r" style="text-align:right">${mw(v)}</span></div>`).join("")}</div><p class="muted" style="font-size:12px;margin:8px 0 0">${pct(Sm.mix.battery / tot, 0)} batteries, ${pct((Sm.mix.hvac + Sm.mix.refrig) / tot, 0)} buildings and cold chain. Generators count only with a Specified Generator permit.</p>`;
      const bl = F().blocked.slice().reverse();
      $("#sf-bsub").textContent = `${bl.length} assets`;
      $("#sf-block").innerHTML = bl.slice(0, 40).map(x => `<div style="font-size:12px;padding:5px 0;border-bottom:1px solid var(--line)"><span class="mono" style="color:var(--human);font-size:10.5px">${esc(x.rule)}</span> <span style="color:var(--lav)">${esc(x.text)}</span></div>`).join("") || '<p class="muted" style="font-size:12px">None yet.</p>';
    },
    triad() {
      const f = F(), d = today(), warn = [...f.triadWarn].sort((a, b) => a - b);
      const evs = f.allEvents().filter(e => e.service === "Triad");
      $("#sf-triad").innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:6px">${warn.map(x => { const e = evs.find(v => v.d === x), isT = f.triadsKnown && f.triads.includes(x); return `<span class="chip ${isT ? "live" : x <= d ? "" : "onboarding"}" title="${e && e.status === "delivered" ? mw(e.mwDelivered * 1000) + " lower" : ""}">${Cal.fmtDay(x)}${isT ? " · triad" : x > d ? " · forecast" : ""}</span>`; }).filter((_, i) => warn[i] <= d + 1 || f.triadsKnown).join("") || '<span class="muted">Triad season runs from 1 November.</span>'}</div>
        <p class="muted" style="font-size:12.5px;margin:10px 0 0">${f.triadsKnown ? `NESO's provisional triads were ${f.triads.map(t => Cal.fmtDay(t)).join(", ")}: all three fell on warning days. Flex sites avoided ${gbp(F().summary().value.triad)} of locational TNUoS (illustrative regional £/kW).` : "The Flex Trader warns on days in the top band of national demand. The charge is the site's average demand over the three triad half-hours (at least ten days apart), so a missed warning costs a whole year's locational charge and a false alarm costs little. Triads are confirmed in March; standby generators without a permit can't be used."}</p>`;
    },
    cmCard() {
      const f = F(), c = f.cm;
      $("#sf-cm").innerHTML = `<dl class="kv"><dt>Unit</dt><dd>${esc(c.cmu)} · aggregated demand-side response</dd><dt>DSR test</dt><dd>${c.testD != null ? `${Cal.fmtDay(c.testD, true)}: ${c.testedMW.toFixed(1)} MW proven · ${c.deratedMW.toFixed(1)} MW de-rated (illustrative)` : "Booked for late January: unproven DSR must prove capacity first"}</dd></dl>
        <table class="tbl" style="margin-top:10px"><thead><tr><th>Auction</th><th>Delivery</th><th class="r">£/kW/yr</th><th class="r">MW</th><th>Status</th></tr></thead><tbody>${c.auctions.map(a => `<tr><td>${esc(a.name)}<div class="dim mono" style="font-size:10.5px">${Cal.fmtDay(a.d, true)}</div></td><td style="font-size:12px">${esc(a.delivery)}</td><td class="r num">${a.status === "won" ? a.price.toFixed(2) : "–"}</td><td class="r num">${a.mw ? a.mw.toFixed(1) : "–"}</td><td><span class="chip ${a.status === "won" ? "live" : a.status === "awaiting sign-off" ? "psr" : ""}">${esc(a.status)}</span>${a.status === "won" ? `<div class="dim" style="font-size:11px">${gbp(a.value)}/yr</div>` : ""}</td></tr>`).join("")}</tbody></table>
        <p class="muted" style="font-size:12px;margin:8px 0 0">Clearing prices are the published GB results (T-4 2029/30 £27.10, T-1 2026/27 £5.00 per kW per year). Bids create a year-long obligation with penalties, so a person signs them off.</p>`;
    },
    orgs() {
      const b = biz(), f = F();
      const list = [...f.orgs.values()].map(of => [of, Object.values(of.value).reduce((s, v) => s + v, 0)]).sort((x, y) => y[1] - x[1]);
      $("#sf-orgs").innerHTML = list.map(([of, v]) => { const o = b.orgs[of.org]; const kw = of.sites.reduce((s, si) => s + Object.values(f.st[si]?.nominal ?? {}).reduce((a, x) => a + x, 0), 0); return `<tr class="click" data-sfo="${of.org}"><td><a href="#" data-org="${o.i}" style="color:var(--fg)">${esc(o.name)}</a><div class="dim" style="font-size:11px">${esc(o.sector)} · <span style="color:${of.status === "live" ? "var(--ok)" : of.status === "declined" || of.status === "unsuitable" ? "var(--dim)" : "var(--aqua)"}">${esc(of.status === "unsuitable" ? "no flexible assets" : of.status)}</span></div></td><td class="r num">${of.sites.length || "–"}</td><td class="r num">${kw ? (kw / 1000).toFixed(1) : "–"}</td><td class="r num">${v ? gbp(v) : "–"}</td><td class="r num" style="color:var(--ok)">${v ? gbp(v * 0.7) : "–"}</td></tr>`; }).join("") || '<tr><td colspan="5" class="muted">No offers yet.</td></tr>';
    },
    site() {
      const b = biz(), f = F(), el = $("#sf-site"); if (!el) return;
      const live = f.liveSites();
      if (selSite == null || !f.st[selSite]) selSite = live.slice().sort((a, c) => c.value - a.value).find(st => st.assets.battery && (st.assets.hvac || st.assets.refrig))?.site ?? live[0]?.site;
      if (selSite == null) { el.innerHTML = '<p class="muted">No sites live yet.</p>'; $("#sf-ssub").textContent = ""; return; }
      const st = f.st[selSite], s = b.sites[st.site], o = b.orgs[st.org], A = st.assets, d = today();
      const y = Math.max(st.liveD, f.showDay(d, x => x >= st.liveD));
      if (y >= d) { el.innerHTML = `<p class="muted">${esc(s.name)} goes live on ${Cal.fmtDay(st.liveD)}.</p>`; return; }
      const evs = f.eventsFor(y).filter(e => e.service !== "DSO" || e.zone === s.region.name);
      const r = f.siteRun(st, y, evs, true), base = [...r.base], bau = [...r.bau], act = [...r.act];
      const kit = [A.hvac && s.type !== "carehome" ? `HVAC ${mw(st.nominal.hvac)}` : "", A.refrig ? `refrigeration ${mw(st.nominal.refrig)}` : "", A.process ? `process ${mw(st.nominal.process)}` : "", A.battery ? `battery ${mw(A.battery)} / ${num(A.batteryKwh)} kWh` : "", A.ev ? `EV depot ${mw(A.ev)}` : "", A.gen ? `generator ${mw(A.gen)}${A.genPermit ? "" : " (no permit)"}` : ""].filter(Boolean);
      const env = o.memory.filter(m => /Flex envelope/.test(m.text)).map(m => m.text.replace("Flex envelope: ", ""))[0] ?? "";
      const redB = base.slice(32, 38).reduce((x, v) => x + v, 0), redA = act.slice(32, 38).reduce((x, v) => x + v, 0);
      $("#sf-ssub").textContent = `${s.name} · ${Cal.fmtDay(y)}`;
      const sites = f.orgs.get(st.org).sites;
      el.innerHTML = `<div class="legend" style="margin-bottom:8px"><span class="chip biz">${esc(o.name)}</span>${kit.map(k => `<span class="chip">${esc(k)}</span>`).join("")}<span class="chip live">${gbp(st.value)} value so far</span></div>
        <canvas class="chart" id="sf-sc"></canvas>
        <div class="legend" style="margin-top:6px"><span><i style="background:rgba(105,155,251,.85)"></i>No flex</span><span><i style="background:#f2b45a"></i>Everyday optimisation (the baseline events are paid against)</span><span><i style="background:#7dd3a8"></i>Actual</span></div>
        <div class="grid g2" style="margin-top:12px;gap:12px"><div><div class="ch" style="margin-bottom:6px"><span>Envelope from the Account Agent</span></div><p style="margin:0;font-size:13px;color:var(--lav)">${esc(env || "Agreed per site")}</p>${st.overrides.length ? `<p class="muted" style="font-size:12px;margin:6px 0 0">Site team overrides: ${st.overrides.slice(-4).map(x => Cal.fmtDay(x)).join(", ")}</p>` : ""}</div>
        <div><div class="ch" style="margin-bottom:6px"><span>That day</span><span class="sub">red band ${num(redB)} → ${num(redA)} kWh</span></div><ul style="margin:0;padding-left:18px;font-size:13px;color:var(--lav);display:grid;gap:3px">${evs.filter(e => e.mwCommitted > 0).map(e => `<li>${esc(e.service === "Triad" ? "Triad warning" : e.service)} ${Cal.fmtHH(e.from)}–${Cal.fmtHH(e.to + 1)}${e.price ? ` at £${e.price}/MWh` : ""}</li>`).join("") || "<li>No events: red-band optimisation only</li>"}${A.ev ? "<li>Depot charging moved after 22:00; vans ready by 06:00</li>" : ""}</ul></div></div>
        ${sites.length > 1 ? `<div class="ch" style="margin-top:12px"><span>Other sites in ${esc(o.name)}</span></div><div style="display:flex;flex-wrap:wrap;gap:5px">${sites.slice(0, 24).map(si => `<button class="pillbtn" data-sfs="${si}" aria-pressed="${si === st.site}" style="font-size:11px;padding:3px 9px">${esc(b.sites[si].name.split(" · ").pop())}</button>`).join("")}</div>` : ""}`;
      PE.barChart($("#sf-sc"), { h: 180, series: [], n: 48, shareAxis: true, line: [{ v: base.map(x => x * 2), color: "rgba(105,155,251,.85)", width: 2 }, { v: bau.map(x => x * 2), color: "#f2b45a", width: 1.6, dash: [4, 3] }, { v: act.map(x => x * 2), color: "#7dd3a8", width: 2.4 }], labels: HHL, shade: [[32, 38, "rgba(248,113,113,.08)"], ...evs.filter(e => e.mwCommitted > 0).map(e => [e.from, e.to + 1, "rgba(245,163,199,.14)"])], fmt: v => v >= 1000 ? (v / 1000).toFixed(1) + "k" : v.toFixed(0), padR: 10 });
    },
    resize() { this.charts(); this.site(); },
  };
})();
