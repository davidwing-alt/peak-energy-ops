// View: residential flex layer (Asset Agents and the Flex Portfolio Agent).
(function () {
  const { $, $$, esc, gbp, num, pct, Cal } = PE;
  const sim = () => PE.sim;
  let sel = null;
  const kit = a => [a.c.load.battery ? `${a.c.load.battery.kwh} kWh battery` : "", a.c.load.solar ? `${a.c.load.solar.kwp.toFixed(1)} kWp solar` : "", a.c.load.hp ? "heat pump" : "", a.c.load.ev ? "EV" : ""].filter(Boolean);

  PE.views.flex = {
    mount(el) {
      el.innerHTML = `<div class="view">
        <div class="vhead"><div><h1>Flex layer</h1><p>Each home with a battery, EV or heat pump gets an Asset Agent. It plans the day against Peak Flex Home prices (8.5p overnight, about 1.45× the day rate from 16:00 to 19:00) and never breaks a limit the Customer Agent holds: ready-by times, comfort temperature, battery reserve.</p></div></div>
        <div id="fx-banner"></div>
        <div class="kpis" id="fx-kpis"></div>
        <div class="grid g2">
          <div class="card"><div class="ch"><span>Managed homes yesterday: without vs with Asset Agents</span><span class="sub">MW, half-hourly</span></div><canvas class="chart" id="fx-port"></canvas><div class="legend" style="margin-top:6px"><span><i style="background:rgba(105,155,251,.55)"></i>Without flex (same homes)</span><span><i style="background:#7dd3a8"></i>With Asset Agents</span><span><i style="background:rgba(242,180,90,.18)"></i>16:00–19:00 peak</span></div></div>
          <div class="card"><div class="ch"><span>Evening peak removed per day</span><span class="sub">kWh 16:00–19:00 · £ saved</span></div><canvas class="chart" id="fx-trend"></canvas><div class="legend" style="margin-top:6px"><span><i style="background:rgba(105,155,251,.55)"></i>Peak without flex</span><span><i style="background:#7dd3a8"></i>Peak with flex</span><span><i style="background:#f2b45a"></i>Customer savings £/day</span></div></div>
        </div>
        <div class="grid g-mc">
          <div class="card"><div class="ch"><span>One home, yesterday</span><span class="sub" id="fx-hsub"></span></div><div id="fx-home"></div></div>
          <div class="card"><div class="ch"><span>Managed homes</span><span class="sub">by savings to date</span></div><div class="homes" id="fx-list"></div></div>
        </div>
        <div class="card"><div class="ch"><span>Flex decisions</span><span class="sub">Asset Agents, Flex Portfolio Agent, consent conversations</span></div><div class="feed" id="fx-feed" style="max-height:340px"></div></div>
      </div>`;
      $("#fx-list").onclick = e => { const r = e.target.closest("[data-i]"); if (r) { sel = +r.dataset.i; this.update(true); } };
      el.onclick = e => { const b = e.target.closest("#fx-on"); if (b) { PE.toast(sim().enableFlex()); this.update(true); } };
      this._d = -1; this.update(true);
    },
    update(force) {
      if (!$("#fx-kpis")) return;
      const s = sim(), F = s.flexSummary(), y = Math.max(0, Math.min(s.d - 1, 181));
      $("#fx-banner").innerHTML = s.flexStart == null
        ? `<div class="banner off"><div><b>The flex layer is off</b><p>${num(F.eligible)} homes have a battery, EV or heat pump. Switching on asks each household for consent through its Customer Agent, using the limits already in memory. If you don't, it switches on by itself on 5 January.</p></div><button class="pillbtn pri" id="fx-on">Switch on the flex layer</button></div>`
        : `<div class="banner"><div><b>Live since ${Cal.fmtDay(s.flexStart, true)}</b><p>${num(F.managed)} homes managed · ${num(F.declined)} declined · ${num(F.awaiting)} still to be asked. Customers can override any plan from the app; the Asset Agent learns from overrides through the Customer Agent's memory.</p></div><span class="chip live">Asset Agents running</span></div>`;
      const m = s.metrics[y] || {};
      const removed = (m.flexPeakBase || 0) - (m.flexPeakOpt || 0);
      $("#fx-kpis").innerHTML = [
        ["Homes with assets", num(F.eligible), `${num(F.battery)} batteries · ${num(F.hp)} heat pumps · ${num(F.ev)} EVs`, ""],
        ["Managed by Asset Agents", num(F.managed), F.managed ? pct(F.managed / Math.max(1, F.managed + F.declined), 0) + " said yes" : "waiting for go-live", "a"],
        ["Peak removed yesterday", num(removed) + " kWh", `${num(removed / 3)} kW less on average, 16:00–19:00`, "ok"],
        ["Customer savings to date", gbp(F.savings), F.managed ? `${gbp(F.savings / F.managed, 2)} per managed home` : "–", "a"],
        ["Battery energy cycled", num(m.flexBatt || 0) + " kWh", "yesterday, charged off-peak or from solar", ""],
        ["Shifted out of the peak", num(F.shifted / 1000) + " MWh", "since go-live", ""],
      ].map(([l, v, sub, c]) => `<div class="kpi ${c}"><span class="l">${l}</span><span class="v">${v}</span><span class="s">${sub}</span></div>`).join("");
      const managed = s.accts.filter(a => a.flex?.on).sort((a, b) => b.flex.savings - a.flex.savings);
      if (sel == null || !s.accts[sel]?.flex?.on) sel = managed[0]?.i ?? s.accts.find(a => a.c.load.battery && a.c.load.hp)?.i ?? s.accts.find(a => a.c.load.battery)?.i;
      if (force || this._d !== s.d || this._n !== managed.length) {
        this._d = s.d; this._n = managed.length;
        $("#fx-list").innerHTML = managed.slice(0, 200).map(a => `<div class="home" data-i="${a.i}" aria-current="${a.i === sel}"><b>${esc(a.name)}</b><span style="color:var(--ok)">${gbp(a.flex.savings, 2)}</span><span class="kit">${kit(a).map(k => `<i>${esc(k)}</i>`).join("")}</span><span>${esc(PE.S.PRODUCTS[a.product].short)}</span></div>`).join("") || `<p class="muted" style="padding:8px">No homes managed yet. Switch the flex layer on to start consent conversations.</p>`;
        this.portfolio(managed, y); this.trend(); this.home(sel, y);
      }
      const items = s.feed.filter(f => f.agent === "AA" || f.agent === "FP" || /[Ff]lex/.test(f.title)).slice(-40).reverse();
      $("#fx-feed").innerHTML = PE.feedHTML(items, "res");
    },
    portfolio(managed, y) {
      const s = sim(), c = $("#fx-port"); if (!c) return;
      const base = new Array(48).fill(0), opt = new Array(48).fill(0);
      const set = managed.length ? managed : s.accts.filter(a => (a.c.load.battery || a.c.load.hp) && a.status === "live").slice(0, 400);
      for (const a of set) { const b = s.dayLoad(a.i, y, false), o = s.dayLoad(a.i, y, true); for (let h = 0; h < 48; h++) { base[h] += b.imp[h] * 2 / 1000; opt[h] += o.imp[h] * 2 / 1000; } }
      PE.barChart(c, { h: 190, series: [], n: 48, shareAxis: true, line: [{ v: base, color: "rgba(105,155,251,.85)", width: 2 }, { v: opt, color: "#7dd3a8", width: 2.4 }], labels: [[0, "00:00"], [12, "06:00"], [24, "12:00"], [36, "18:00"], [47, "23:30"]], shade: [[32, 38, "rgba(242,180,90,.10)"], [0, 11, "rgba(170,226,229,.05)"]], fmt: v => v.toFixed(1), padR: 10 });
      if (!managed.length) $("#fx-port").title = "Preview: 400 eligible homes, if flex were on";
    },
    trend() {
      const s = sim(), c = $("#fx-trend"); if (!c) return;
      const from = s.flexStart ?? Math.max(0, s.d - 30), to = Math.max(from + 1, Math.min(s.d, 182));
      const pb = [], po = [], sv = [], labels = [];
      for (let d = from; d < to; d++) { const m = s.metrics[d] || {}; pb.push(m.flexPeakBase || 0); po.push(m.flexPeakOpt || 0); sv.push(m.flexSavings || 0); if (Cal.dayOfMonth(d) === 1 || d === from) labels.push([d - from, Cal.fmtDay(d)]); }
      PE.barChart(c, { h: 190, series: [{ v: po, color: "#7dd3a8" }, { v: pb.map((b, i) => Math.max(0, b - po[i])), color: "rgba(105,155,251,.45)" }], line: { v: sv, color: "#f2b45a", label: "£", min: 0 }, labels });
    },
    home(i, y) {
      const s = sim(), el = $("#fx-home"); if (i == null || !el) return;
      const a = s.accts[i], b = s.dayLoad(i, y, false), o = s.dayLoad(i, y, true);
      const prefs = a.memory.filter(m => m.kind === "pref").map(m => m.text);
      const peakB = b.imp.slice(32, 38).reduce((x, v) => x + v, 0), peakO = o.imp.slice(32, 38).reduce((x, v) => x + v, 0);
      const nightO = [...o.imp.slice(0, 11)].reduce((x, v) => x + v, 0) - [...b.imp.slice(0, 11)].reduce((x, v) => x + v, 0);
      const plan = [];
      if (a.c.load.battery) plan.push(`Battery: ${nightO > 0.2 ? `topped up ${nightO.toFixed(1)} kWh between 00:00 and 05:30 at 8.5p, ` : ""}stored midday solar, then discharged through 16:00–19:00, keeping the ${Math.round(a.c.load.battery.reserve * 100)}% reserve.`);
      if (a.c.load.hp) plan.push("Heat pump: pre-heated between 12:00 and 16:00 so the house holds 20°C through the evening peak with less running from 16:00.");
      if (a.c.load.ev) plan.push("EV: charged entirely in the off-peak window, ready by 07:30.");
      $("#fx-hsub").textContent = `${a.name} · ${PE.S.PRODUCTS[a.product].short} · ${Cal.fmtDay(y)}`;
      el.innerHTML = `<div class="legend" style="margin-bottom:8px">${kit(a).map(k => `<span class="chip">${esc(k)}</span>`).join("")}${a.flex?.on ? `<span class="chip live">saved ${gbp(a.flex.savings, 2)} so far</span>` : `<span class="chip">not managed</span>`}</div>
        <canvas class="chart" id="fx-hc"></canvas>
        <div class="legend" style="margin-top:6px"><span><i style="background:rgba(105,155,251,.55)"></i>Without flex</span><span><i style="background:#7dd3a8"></i>Asset Agent plan</span></div>
        <div class="grid g2" style="margin-top:12px;gap:12px"><div><div class="ch" style="margin-bottom:6px"><span>Limits from the Customer Agent</span></div><ul style="margin:0;padding-left:18px;font-size:13px;color:var(--lav);display:grid;gap:3px">${prefs.map(p => `<li>${esc(p)}</li>`).join("") || "<li>No limits set</li>"}</ul></div>
        <div><div class="ch" style="margin-bottom:6px"><span>Yesterday's plan</span><span class="sub">peak ${peakB.toFixed(1)} → ${peakO.toFixed(1)} kWh</span></div><ul style="margin:0;padding-left:18px;font-size:13px;color:var(--lav);display:grid;gap:3px">${plan.map(p => `<li>${esc(p)}</li>`).join("")}</ul></div></div>
        <button class="pillbtn" data-acct="${a.i}" style="margin-top:12px">Open ${esc(a.name)} in Customers</button>`;
      PE.barChart($("#fx-hc"), { h: 180, series: [], n: 48, shareAxis: true, line: [{ v: [...b.imp], color: "rgba(105,155,251,.85)", width: 2 }, { v: [...o.imp], color: "#7dd3a8", width: 2.4 }], labels: [[0, "00:00"], [12, "06:00"], [24, "12:00"], [36, "18:00"], [47, "23:30"]], shade: [[32, 38, "rgba(242,180,90,.10)"], [0, 11, "rgba(170,226,229,.05)"]], fmt: v => v.toFixed(1), padR: 10 });
    },
    resize() { this.update(true); },
  };
})();
