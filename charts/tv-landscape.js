/*
  "Who runs the screens": Russia's and Ukraine's biggest TV channels, 2012–2024.
  Beeswarm-style bubbles: column = ownership/status, circle size = audience share.
  D3 v7 + createBase() from The Texas Tribune's data-visuals-create (see d3-base.js).
*/
(function () {
  const DATA = window.TV_LANDSCAPE;
  const root = d3.select('#chart-tv-landscape');
  if (!DATA || root.empty()) return;

  const YEARS = [1999, 2004, 2012, 2014, 2018, 2021, 2024, 2025];
  const PARTIAL = {};
  const PARTIAL_LONG = {};
  const COUNTRIES = ['Russia', 'Ukraine'];
  const BANDS = [
    { key: 'state', label: 'State-run or state-allied', short: 'State-run / allied' },
    { key: 'oligarch', label: 'Privately owned (oligarchs or companies)', short: 'Privately owned' },
    { key: 'indep', label: 'Independent or opposition-owned', short: 'Independent / opposition' },
    { key: 'closed', label: 'Shut down or in exile', short: 'Shut / exiled' },
  ];
  const STATE = '#a4243b', ALLY = '#d6798b', PRIVATE = '#6f7a82', TEXT = '#0c151d';
  const isStateBand = b => b === 'state' || b === 'statecorp';
  // state-run = dark red; owned by state companies or government allies = light red; everyone else = gray
  const colorOf = b => b === 'state' ? STATE : b === 'statecorp' ? ALLY : PRIVATE;
  // channels owned by state companies or Kremlin allies sit in the same column as state-run ones
  const colOf = b => b === 'statecorp' ? 'state' : b;
  const AUDIENCE = d => d.country === 'Russia'
    ? (d.year <= 2021 ? 'all viewers 4+ in cities of 100,000+' : 'all viewers 4+ across Russia')
    : 'viewers 18–54 in cities of 50,000+';

  let year = YEARS[0];
  let positions = {}; // id -> {x, y}

  // ---------- controls: play button + timeline scrubber ----------
  // A native range input does the dragging (reliable with mouse, touch and keyboard);
  // it snaps to the years we have data for. Ticks sit at their real place in time.
  const controls = root.append('div').attr('class', 'tvl-controls');
  const play = controls.append('button').attr('class', 'tvl-play').attr('type', 'button')
    .attr('aria-label', 'Play through the years');
  const timeline = controls.append('div').attr('class', 'tvl-timeline');
  const readout = timeline.append('div').attr('class', 'tvl-readout');
  const readYear = readout.append('span').attr('class', 'tvl-readout__year');
  const readNote = readout.append('span').attr('class', 'tvl-readout__note');
  const scrub = timeline.append('div').attr('class', 'tvl-scrub');
  const range = scrub.append('input').attr('type', 'range').attr('class', 'tvl-range')
    .attr('min', YEARS[0]).attr('max', YEARS[YEARS.length - 1]).attr('step', 1)
    .attr('aria-label', 'Year');
  const pct = y => (y - YEARS[0]) / (YEARS[YEARS.length - 1] - YEARS[0]) * 100;
  const ticks = scrub.append('div').attr('class', 'tvl-ticks');
  const tick = ticks.selectAll('button').data(YEARS).join('button').attr('type', 'button')
    .attr('class', 'tvl-tick').style('left', d => pct(d) + '%')
    .attr('aria-label', d => 'Show ' + d)
    .on('click', (e, d) => { stop(); if (d !== year) setYear(d); });
  tick.append('span').attr('class', 'tvl-tick__mark');
  const tickLabel = tick.append('span').attr('class', 'tvl-tick__label');
  const holder = root.append('div').attr('class', 'tvl-svg');
  const tip = root.append('div').attr('class', 'tvl-tip').attr('role', 'status').attr('aria-live', 'polite').style('opacity', 0);

  const nearest = v => YEARS.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
  range.on('input', function () {
    stop();
    const y = nearest(+this.value);
    this.value = y;
    if (y !== year) setYear(y, 450);
    else updateSlider();
  });
  range.on('keydown', function (e) {
    const i = YEARS.indexOf(year);
    const next = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, PageUp: i + 1, PageDown: i - 1, Home: 0, End: YEARS.length - 1 }[e.key];
    if (next == null) return;
    e.preventDefault(); stop();
    const j = Math.max(0, Math.min(YEARS.length - 1, next));
    if (YEARS[j] !== year) setYear(YEARS[j]);
  });

  function updateSlider() {
    range.property('value', year)
      .attr('aria-valuetext', String(year) + (PARTIAL_LONG[year] ? ', ' + PARTIAL_LONG[year] : ''));
    scrub.style('--tvl-pct', pct(year) + '%');
    tick.classed('is-active', d => d === year).classed('is-past', d => d < year);
    readYear.text(year);
    readNote.text(PARTIAL[year] || '');
    // label each tick by how much room it has: full year, short year, or (when crowded) only the dot
    const w = scrub.node().offsetWidth - 14;
    const px = y => pct(y) / 100 * w;
    const short = d => '\u2019' + String(d).slice(2);
    tickLabel.text((d, i) => {
      const gap = Math.min(i > 0 ? px(d) - px(YEARS[i - 1]) : 1e9, i < YEARS.length - 1 ? px(YEARS[i + 1]) - px(d) : 1e9);
      if (gap >= 40) return d;
      if (gap >= 21) return i === 0 ? d : short(d);
      if (d === year) return short(d);
      const crowded = YEARS.filter((y, j) => Math.abs(j - i) === 1 && Math.abs(px(y) - px(d)) < 21);
      if (crowded.includes(year)) return '';
      return i === YEARS.length - 1 ? short(d) : '';
    });
  }

  let timer = null;
  const STEP = 1300, PLAY_DUR = 700;
  const ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z"/></svg>';
  play.html(ICON_PLAY);
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
    play.html(ICON_PLAY).attr('aria-label', 'Play through the years').classed('is-playing', false);
  }
  play.on('click', () => {
    if (timer) return stop();
    play.html(ICON_PAUSE).attr('aria-label', 'Pause').classed('is-playing', true);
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
      const ROWS = { Russia: 440, Ukraine: 300 }, headH = 40;
      const rowTop = COUNTRIES.map((c, i) => COUNTRIES.slice(0, i).reduce((a, k) => a + ROWS[k], 0));
      const totalH = COUNTRIES.reduce((a, k) => a + ROWS[k], 0);
      base = createBase({
        container: holder, height: headH + totalH + 10,
        margin: { top: headH, right: 4, bottom: 0, left: 64 },
        xAxis: d3.axisBottom().ticks(0), yAxis: d3.axisLeft().ticks(0), xAxisGap: 0,
      });
      const colW = base.width / BANDS.length;
      r = d3.scaleSqrt().domain([0, 15]).range([0, Math.min(32, colW * 0.22)]);
      cell = (bi, ci) => ({ x0: bi * colW, x1: (bi + 1) * colW, y0: rowTop[ci], y1: rowTop[ci] + ROWS[COUNTRIES[ci]] });
      const cols = base.g.append('g');
      BANDS.forEach((bd, i) => {
        if (i > 0) cols.append('line').attr('class', 'tvl-divider').attr('x1', i * colW).attr('x2', i * colW).attr('y1', -headH + 4).attr('y2', totalH);
        const t = base.svg.append('text').attr('class', 'tvl-head')
          .attr('x', base.margin.left + i * colW + colW / 2).attr('y', 12).attr('text-anchor', 'middle');
        wrap(t, bd.label, colW - 6);
      });
      COUNTRIES.forEach((c, i) => {
        if (i > 0) base.g.append('line').attr('class', 'tvl-rowline').attr('x1', 0).attr('x2', base.width).attr('y1', rowTop[i]).attr('y2', rowTop[i]);
        base.svg.append('text').attr('class', 'tvl-row').attr('x', 0).attr('y', base.margin.top + rowTop[i] + ROWS[c] / 2).text(c);
      });
    } else {
      const bandH = { state: 470, oligarch: 290, indep: 95, closed: 150 };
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
      'Bubble chart of the largest TV channels in Russia and Ukraine from 1999 to 2025, grouped by who owns them and sized by audience share. Use the year buttons to change the year; a data table follows the chart.');
    L = { base, cell, r, narrow, nodes: base.g.append('g').attr('class', 'tvl-nodes') };
    positions = {};
    render(0);
    drawKey();
  }

  // size key: reference circles
  function drawKey() {
    const key = d3.select('#chart-tv-landscape-key');
    if (key.empty()) return;
    key.html('');
    const vals = [3, 14];
    const rr = vals.map(v => L.r(v));
    const h = rr[1] * 2 + 4, w = rr[1] * 2 + 120;
    const svg = key.append('svg').attr('width', w).attr('height', h).attr('aria-hidden', 'true');
    vals.forEach((v, i) => {
      const cy = h - 2 - rr[i];
      svg.append('circle').attr('cx', rr[1] + 1).attr('cy', cy).attr('r', rr[i]).attr('class', 'tg-key__circle');
      svg.append('line').attr('x1', rr[1] + 1).attr('x2', rr[1] * 2 + 10).attr('y1', cy - rr[i]).attr('y2', cy - rr[i]).attr('class', 'tg-key__tick');
      svg.append('text').attr('x', rr[1] * 2 + 14).attr('y', cy - rr[i]).attr('dy', '0.35em').attr('class', 'tg-key__label').text(v + '% of TV viewers');
    });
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
      const c = L.cell(BANDS.findIndex(b => b.key === colOf(d.band)), COUNTRIES.indexOf(d.country));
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
    const clampAll = () => nodes.forEach(d => {
      const pad = d.rad + 5, c = d.c;
      d.x = Math.max(c.x0 + pad, Math.min(c.x1 - pad, d.x));
      d.y = Math.max(c.y0 + pad, Math.min(c.y1 - pad - (labelOut(d) ? 14 : 0), d.y));
    });
    for (let i = 0; i < 300; i++) { sim.tick(); clampAll(); }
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
      .attr('fill', d => colorOf(d.band))
      .attr('stroke', d => colorOf(d.band));
    all.select('text')
      .text(d => labelFor(d))
      .attr('class', d => 'tvl-label' + (labelOut(d) ? ' tvl-label--out' : '') + (d.band === 'state' ? ' tvl-label--state' : d.band === 'statecorp' ? ' tvl-label--ally' : ''))
      .transition(t)
      .attr('y', d => labelOut(d) ? d.rad + 9 : 0);

    g.exit().transition(t).attr('opacity', 0).remove();

    // a country with no published figures for the year gets a short note instead of an empty row
    const missing = COUNTRIES.filter(c => !nodes.some(n => n.country === c));
    const empty = L.nodes.selectAll('text.tvl-empty').data(missing, d => d);
    empty.exit().remove();
    empty.enter().append('text').attr('class', 'tvl-empty').attr('text-anchor', 'middle')
      .merge(empty)
      .each(function (c) {
        const ci = COUNTRIES.indexOf(c);
        const cells = BANDS.map((b, bi) => L.cell(bi, ci));
        const x = (d3.min(cells, k => k.x0) + d3.max(cells, k => k.x1)) / 2;
        const y = (d3.min(cells, k => k.y0) + d3.max(cells, k => k.y1)) / 2;
        d3.select(this).attr('x', x).attr('y', y).text('No ratings found for ' + year);
      });
    updateSlider();
    cool();
  }

  function labelFor(d) { return d.short; }

  function describe(d) {
    const share = d.share == null
      ? (d.status === 'nodata' ? 'no published figure' : d.status === 'pending' ? 'figure not published yet' : d.status === 'merged' ? 'counted in the telethon' : 'audience not measured')
      : `${d.share}% of ${d.country === 'Russia' ? 'viewers' : 'viewers 18–54'}`;
    return `${d.label}, ${d.country}, ${d.year}: ${share}. ${BANDS.find(b => b.key === colOf(d.band)).label}. ${d.owner}.`;
  }

  function showTip(e, d) {
    const src = DATA.sources[d.source] || '';
    const share = d.share == null
      ? ({ nodata: 'No published figure found', pending: 'Not published yet', merged: 'Counted in the United News telethon', closed: 'Off air', exiled: 'Not measured; broadcasting from abroad', unmeasured: 'Not measured by the ratings panel' })[d.status]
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
    d3.select(el).classed('is-hot', true);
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
        tr.append('td').text(!d ? '—' : d.share != null ? d.share.toFixed(1) + '%' : ({ nodata: 'n/a', pending: 'not yet', merged: 'in telethon', closed: 'off air', exiled: 'exiled', unmeasured: 'not measured' })[d.status]);
      });
    });
  }

  const debounce = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };
  layout();
  window.addEventListener('resize', debounce(() => { layout(); updateSlider(); }, 200));
  document.addEventListener('click', e => { if (!root.node().contains(e.target)) cool(); });
})();
