/*
  "Who runs the screens": Russia's and Ukraine's biggest TV channels, 2012–2024.
  Beeswarm-style bubbles: column = ownership/status, circle size = audience share.
  D3 v7 + createBase() from The Texas Tribune's data-visuals-create (see d3-base.js).
*/
(function () {
  const DATA = window.TV_LANDSCAPE;
  const root = d3.select('#chart-tv-landscape');
  if (!DATA || root.empty()) return;

  const YEARS = [2012, 2014, 2018, 2021, 2024];
  const COUNTRIES = ['Russia', 'Ukraine'];
  const BANDS = [
    { key: 'state', label: 'State-run or state-coordinated', short: 'State-run' },
    { key: 'statecorp', label: 'Owned by state companies or Kremlin allies', short: 'State co. / Kremlin ally' },
    { key: 'oligarch', label: 'Owned by oligarchs', short: 'Oligarch-owned' },
    { key: 'indep', label: 'Independent or opposition-owned', short: 'Independent / opposition' },
    { key: 'closed', label: 'Shut down or in exile', short: 'Shut / exiled' },
  ];
  const STATE = '#a4243b', PRIVATE = '#6f7a82', TEXT = '#0c151d';
  const isStateBand = b => b === 'state' || b === 'statecorp';
  const AUDIENCE = d => d.country === 'Russia'
    ? (d.year <= 2021 ? 'all viewers 4+ in cities of 100,000+' : 'all viewers 4+ across Russia')
    : 'viewers 18–54 in cities of 50,000+';

  let year = YEARS[0];
  let positions = {}; // id -> {x, y}

  // ---------- controls: play button + draggable year slider ----------
  const controls = root.append('div').attr('class', 'tvl-controls');
  const play = controls.append('button').attr('class', 'tvl-play').attr('type', 'button').text('▶ Play');
  const track = controls.append('div').attr('class', 'tvl-track')
    .attr('role', 'slider').attr('tabindex', 0).attr('aria-label', 'Year')
    .attr('aria-valuemin', YEARS[0]).attr('aria-valuemax', YEARS[YEARS.length - 1]);
  const pill = track.append('div').attr('class', 'tvl-pill');
  const stops = track.selectAll('span.tvl-stop').data(YEARS).join('span').attr('class', 'tvl-stop').text(d => d);
  const holder = root.append('div').attr('class', 'tvl-svg');
  const tip = root.append('div').attr('class', 'tvl-tip').attr('role', 'status').attr('aria-live', 'polite').style('opacity', 0);

  function updateSlider(idx) {
    const i = idx == null ? YEARS.indexOf(year) : idx;
    if (!dragging) pill.style('left', (i * 100 / YEARS.length) + '%');
    stops.classed('is-active', (d, j) => j === i);
    track.attr('aria-valuenow', year).attr('aria-valuetext', String(year));
  }

  // drag the box along the timeline; the chart follows as it crosses each year
  let dragging = false, grab = 0;
  track.on('pointerdown', e => {
    stop();
    const rect = track.node().getBoundingClientRect(), seg = rect.width / YEARS.length;
    const x = e.clientX - rect.left;
    const pillLeft = YEARS.indexOf(year) * seg;
    if (x >= pillLeft && x <= pillLeft + seg) grab = x - pillLeft;
    else { grab = seg / 2; const i = Math.min(YEARS.length - 1, Math.floor(x / seg)); if (YEARS[i] !== year) setYear(YEARS[i], 500); }
    dragging = true;
    track.classed('is-dragging', true).node().setPointerCapture(e.pointerId);
    moveTo(x, rect, seg);
  });
  track.on('pointermove', e => {
    if (!dragging) return;
    const rect = track.node().getBoundingClientRect();
    moveTo(e.clientX - rect.left, rect, rect.width / YEARS.length);
  });
  function moveTo(x, rect, seg) {
    const left = Math.max(0, Math.min(rect.width - seg, x - grab));
    pill.style('left', left + 'px');
    const i = Math.round(left / seg);
    if (YEARS[i] !== year) setYear(YEARS[i], 500);
    updateSlider(i);
  }
  const endDrag = () => {
    if (!dragging) return;
    dragging = false; track.classed('is-dragging', false); updateSlider();
  };
  track.on('pointerup pointercancel lostpointercapture', endDrag);
  track.on('keydown', e => {
    const i = YEARS.indexOf(year);
    const next = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: YEARS.length - 1 }[e.key];
    if (next == null) return;
    e.preventDefault(); stop();
    const j = Math.max(0, Math.min(YEARS.length - 1, next));
    if (YEARS[j] !== year) setYear(YEARS[j]);
  });

  let timer = null;
  const STEP = 1100, PLAY_DUR = 650;
  function stop() { if (timer) { clearInterval(timer); timer = null; play.text('▶ Play'); } }
  play.on('click', () => {
    if (timer) return stop();
    play.text('❚❚ Pause');
    if (year === YEARS[YEARS.length - 1]) setYear(YEARS[0], PLAY_DUR);
    timer = setInterval(() => {
      const i = YEARS.indexOf(year);
      if (i === YEARS.length - 1) return stop();
      setYear(YEARS[i + 1], PLAY_DUR);
    }, STEP);
  });

  // ---------- layout ----------
  // Wide screens: ownership groups are columns, countries are rows.
  // Narrow screens: flipped, so ownership groups are rows and countries are columns.
  let L; // layout cache
  function layout() {
    holder.html('');
    const width = holder.node().offsetWidth;
    const narrow = width < 560;
    let base, cell, r;
    if (!narrow) {
      const rowH = 300, headH = 40;
      base = createBase({
        container: holder, height: headH + rowH * 2 + 10,
        margin: { top: headH, right: 4, bottom: 0, left: 64 },
        xAxis: d3.axisBottom().ticks(0), yAxis: d3.axisLeft().ticks(0), xAxisGap: 0,
      });
      const colW = base.width / BANDS.length;
      r = d3.scaleSqrt().domain([0, 15]).range([0, Math.min(34, colW * 0.36)]);
      cell = (bi, ci) => ({ x0: bi * colW, x1: (bi + 1) * colW, y0: ci * rowH, y1: (ci + 1) * rowH });
      const cols = base.g.append('g');
      BANDS.forEach((bd, i) => {
        if (i > 0) cols.append('line').attr('class', 'tvl-divider').attr('x1', i * colW).attr('x2', i * colW).attr('y1', -headH + 4).attr('y2', rowH * 2);
        const t = base.svg.append('text').attr('class', 'tvl-head')
          .attr('x', base.margin.left + i * colW + colW / 2).attr('y', 12).attr('text-anchor', 'middle');
        wrap(t, bd.label, colW - 6);
      });
      COUNTRIES.forEach((c, i) => {
        if (i > 0) base.g.append('line').attr('class', 'tvl-rowline').attr('x1', 0).attr('x2', base.width).attr('y1', rowH * i).attr('y2', rowH * i);
        base.svg.append('text').attr('class', 'tvl-row').attr('x', 0).attr('y', base.margin.top + rowH * i + rowH / 2).text(c);
      });
    } else {
      const bandH = { state: 180, statecorp: 165, oligarch: 270, indep: 95, closed: 150 };
      const headH = 22, labH = 18;
      const tops = []; let acc = 0;
      BANDS.forEach(bd => { tops.push(acc); acc += bandH[bd.key]; });
      base = createBase({
        container: holder, height: headH + acc + 6,
        margin: { top: headH, right: 0, bottom: 0, left: 0 },
        xAxis: d3.axisBottom().ticks(0), yAxis: d3.axisLeft().ticks(0), xAxisGap: 0,
      });
      const colW = base.width / COUNTRIES.length;
      r = d3.scaleSqrt().domain([0, 15]).range([0, Math.min(26, colW * 0.17)]);
      cell = (bi, ci) => ({ x0: ci * colW, x1: (ci + 1) * colW, y0: tops[bi] + labH, y1: tops[bi] + bandH[BANDS[bi].key] });
      COUNTRIES.forEach((c, i) => {
        base.svg.append('text').attr('class', 'tvl-row').attr('x', i * colW + colW / 2).attr('y', 14).attr('text-anchor', 'middle').text(c);
        if (i > 0) base.g.append('line').attr('class', 'tvl-divider').attr('x1', i * colW).attr('x2', i * colW).attr('y1', 0).attr('y2', acc);
      });
      BANDS.forEach((bd, i) => {
        base.g.append('line').attr('class', 'tvl-rowline').attr('x1', 0).attr('x2', base.width).attr('y1', tops[i]).attr('y2', tops[i]);
        base.g.append('text').attr('class', 'tvl-head').attr('x', 2).attr('y', tops[i] + 13).text(bd.label);
      });
    }
    base.svg.attr('role', 'img').attr('aria-label',
      'Bubble chart of the largest TV channels in Russia and Ukraine from 2012 to 2024, grouped by who owns them and sized by audience share. Use the year buttons to change the year; a data table follows the chart.');
    L = { base, cell, r, narrow, nodes: base.g.append('g').attr('class', 'tvl-nodes') };
    positions = {};
    render(0);
  }

  function wrap(textSel, str, maxW) {
    const words = str.split(' '); let line = []; let tspan = textSel.append('tspan').attr('x', textSel.attr('x')).attr('dy', 0);
    let lines = 1;
    words.forEach(w => {
      line.push(w); tspan.text(line.join(' '));
      if (tspan.node().getComputedTextLength() > maxW && line.length > 1) {
        line.pop(); tspan.text(line.join(' ')); line = [w]; lines++;
        tspan = textSel.append('tspan').attr('x', textSel.attr('x')).attr('dy', '1.15em').text(w);
      }
    });
    return lines;
  }

  function frame(y) {
    const rows = DATA.rows.filter(d => d.year === y);
    return rows.map(d => {
      const c = L.cell(BANDS.findIndex(b => b.key === d.band), COUNTRIES.indexOf(d.country));
      const rad = d.share == null ? (L.narrow ? 8 : 10) : Math.max(4, L.r(d.share));
      const prev = positions[d.id];
      const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
      return Object.assign({}, d, { rad, c, cx, cy, x: prev ? prev.x : cx, y: prev ? prev.y : cy });
    });
  }

  // label goes outside (below) the circle when it won't fit inside
  const labelOut = d => d.share == null || d.short.length * 6.4 > 2 * d.rad - 6;

  function render(dur) {
    const nodes = frame(year);
    // settle a small force layout so circles in the same column don't overlap
    const sim = d3.forceSimulation(nodes)
      .force('x', d3.forceX(d => d.cx).strength(0.25))
      .force('y', d3.forceY(d => d.cy).strength(L.narrow ? 0.2 : 0.12))
      .force('collide', d3.forceCollide(d => labelOut(d) ? d.rad + 16 : d.rad + 7).iterations(4))
      .stop();
    for (let i = 0; i < 220; i++) sim.tick();
    nodes.forEach(d => {
      const pad = d.rad + 5, c = d.c;
      d.x = Math.max(c.x0 + pad, Math.min(c.x1 - pad, d.x));
      d.y = Math.max(c.y0 + pad, Math.min(c.y1 - pad - (labelOut(d) ? 14 : 0), d.y));
      positions[d.id] = { x: d.x, y: d.y };
    });

    const t = d3.transition().duration(dur || 0).ease(d3.easeCubicInOut);
    const g = L.nodes.selectAll('g.tvl-node').data(nodes, d => d.id);

    const enter = g.enter().append('g').attr('class', 'tvl-node')
      .attr('transform', d => `translate(${d.x},${d.y})`).attr('tabindex', 0)
      .attr('opacity', 0)
      .on('mouseenter focus', function (e, d) { hot(this, e, d); })
      .on('mouseleave blur', cool)
      .on('click', function (e, d) { hot(this, e, d); });
    enter.append('circle');
    enter.append('text').attr('class', 'tvl-label').attr('text-anchor', 'middle').attr('dy', '0.35em');

    const all = enter.merge(g);
    all.attr('aria-label', d => describe(d));
    all.classed('is-na', d => d.share == null);
    all.transition(t).attr('opacity', 1).attr('transform', d => `translate(${d.x},${d.y})`);
    all.select('circle').transition(t)
      .attr('r', d => d.rad)
      .attr('fill', d => isStateBand(d.band) ? STATE : PRIVATE)
      .attr('stroke', d => isStateBand(d.band) ? STATE : PRIVATE);
    all.select('text')
      .text(d => labelFor(d))
      .attr('class', d => 'tvl-label' + (labelOut(d) ? ' tvl-label--out' : '') + (isStateBand(d.band) ? ' tvl-label--state' : ''))
      .transition(t)
      .attr('y', d => labelOut(d) ? d.rad + 9 : 0);

    g.exit().transition(t).attr('opacity', 0).remove();
    updateSlider();
    cool();
  }

  function labelFor(d) { return d.short; }

  function describe(d) {
    const share = d.share == null
      ? (d.status === 'nodata' ? 'no published figure' : d.status === 'merged' ? 'counted in the telethon' : 'audience not measured')
      : `${d.share}% of ${d.country === 'Russia' ? 'viewers' : 'viewers 18–54'}`;
    return `${d.label}, ${d.country}, ${d.year}: ${share}. ${BANDS.find(b => b.key === d.band).label}. ${d.owner}.`;
  }

  function showTip(e, d) {
    const src = DATA.sources[d.source] || '';
    const share = d.share == null
      ? ({ nodata: 'No published annual figure found', merged: 'Counted in the United News telethon', closed: 'Off air', exiled: 'Not measured; broadcasting from abroad', unmeasured: 'Not measured by the ratings panel' })[d.status]
      : `<b>${d.share}%</b> of TV viewers (${AUDIENCE(d)})`;
    tip.html(`<strong>${d.label}</strong> <span class="tvl-tip__yr">${d.year}</span><br>${share}<br><span class="tvl-tip__own">${d.owner}</span>` +
      (d.note ? `<br>${d.note}` : '') + (src ? `<br><span class="tvl-tip__src">Source: ${src}</span>` : ''));
    const box = root.node().getBoundingClientRect();
    const node = e.currentTarget.getBoundingClientRect();
    const w = Math.min(280, box.width - 16);
    let left = node.left - box.left + node.width / 2 - w / 2;
    left = Math.max(4, Math.min(box.width - w - 4, left));
    tip.style('width', w + 'px').style('left', left + 'px').style('top', (node.bottom - box.top + 6) + 'px').style('opacity', 1);
  }
  function hideTip() { tip.style('opacity', 0); }
  // highlight one circle: full fill, solid stroke, others fade back
  function hot(el, e, d) {
    L.nodes.selectAll('.tvl-node').classed('is-hot', false);
    d3.select(el).classed('is-hot', true).raise();
    holder.classed('has-hot', true);
    showTip(e, d);
  }
  function cool() {
    if (L) L.nodes.selectAll('.tvl-node').classed('is-hot', false);
    holder.classed('has-hot', false);
    hideTip();
  }

  function setYear(y, dur) { year = y; render(dur == null ? 700 : dur); }

  // ---------- data table (accessible + checkable) ----------
  const tableWrap = d3.select('#chart-tv-landscape-table');
  if (!tableWrap.empty()) {
    const ids = Array.from(new Set(DATA.rows.map(d => d.id)));
    const tbl = tableWrap.append('table').attr('class', 'tvl-table');
    tbl.append('thead').append('tr').selectAll('th').data(['Channel', 'Country', ...YEARS]).join('th').text(d => d);
    tbl.append('tbody').selectAll('tr').data(ids).join('tr').each(function (id) {
      const rows = DATA.rows.filter(d => d.id === id);
      const tr = d3.select(this);
      tr.append('th').attr('scope', 'row').text(rows[0].label);
      tr.append('td').text(rows[0].country);
      YEARS.forEach(y => {
        const d = rows.find(r => r.year === y);
        tr.append('td').text(!d ? '—' : d.share != null ? d.share.toFixed(1) + '%' : ({ nodata: 'n/a', merged: 'in telethon', closed: 'off air', exiled: 'exiled', unmeasured: 'not measured' })[d.status]);
      });
    });
  }

  const debounce = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };
  layout();
  window.addEventListener('resize', debounce(layout, 200));
  document.addEventListener('click', e => { if (!root.node().contains(e.target)) cool(); });
})();
