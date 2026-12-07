/*
  The biggest Telegram news channels in Russia and Ukraine, grouped by who runs them
  and sized by subscribers (one snapshot, fall 2026).
  Same look as the TV chart (tv-landscape.js). D3 v7 + createBase() (Texas Tribune, MIT).
*/
(function () {
  const DATA = window.TG_CHANNELS;
  const root = d3.select('#chart-telegram-channels');
  if (!DATA || root.empty()) return;

  const COUNTRIES = ['Russia', 'Ukraine'];
  const BANDS = [
    { key: 'official', label: 'State or official' },
    { key: 'progov', label: 'Pro-government outlets' },
    { key: 'media', label: 'Established private media' },
    { key: 'anon', label: 'Owners not disclosed' },
    { key: 'indep', label: 'Independent, public or exiled' },
  ];
  const STATE = '#a4243b', PRIVATE = '#6f7a82';
  const isState = b => b === 'official' || b === 'progov';
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : Math.round(n / 1e3) + 'K';
  const MAX = d3.max(DATA.rows, d => d.subs);

  const holder = root.append('div').attr('class', 'tvl-svg');
  const tip = root.append('div').attr('class', 'tvl-tip').attr('role', 'status').attr('aria-live', 'polite').style('opacity', 0);
  let L;

  function layout() {
    holder.html('');
    const width = holder.node().offsetWidth;
    const narrow = width < 560;
    let base, cell, r;
    if (!narrow) {
      const rowH = 320, headH = 40;
      base = createBase({
        container: holder, height: headH + rowH * 2 + 10,
        margin: { top: headH, right: 4, bottom: 0, left: 64 },
        xAxis: d3.axisBottom().ticks(0), yAxis: d3.axisLeft().ticks(0), xAxisGap: 0,
      });
      const colW = base.width / BANDS.length;
      r = d3.scaleSqrt().domain([0, MAX]).range([0, Math.min(40, colW * 0.3)]);
      cell = (bi, ci) => ({ x0: bi * colW, x1: (bi + 1) * colW, y0: ci * rowH, y1: (ci + 1) * rowH });
      BANDS.forEach((bd, i) => {
        if (i > 0) base.g.append('line').attr('class', 'tvl-divider').attr('x1', i * colW).attr('x2', i * colW).attr('y1', -headH + 4).attr('y2', rowH * 2);
        const t = base.svg.append('text').attr('class', 'tvl-head')
          .attr('x', base.margin.left + i * colW + colW / 2).attr('y', 12).attr('text-anchor', 'middle');
        wrap(t, bd.label, colW - 6);
      });
      COUNTRIES.forEach((c, i) => {
        if (i > 0) base.g.append('line').attr('class', 'tvl-rowline').attr('x1', 0).attr('x2', base.width).attr('y1', rowH * i).attr('y2', rowH * i);
        base.svg.append('text').attr('class', 'tvl-row').attr('x', 0).attr('y', base.margin.top + rowH * i + rowH / 2).text(c);
      });
    } else {
      const bandH = { official: 175, progov: 230, media: 110, anon: 330, indep: 140 };
      const headH = 22, labH = 18;
      const tops = []; let acc = 0;
      BANDS.forEach(bd => { tops.push(acc); acc += bandH[bd.key]; });
      base = createBase({
        container: holder, height: headH + acc + 6,
        margin: { top: headH, right: 0, bottom: 0, left: 0 },
        xAxis: d3.axisBottom().ticks(0), yAxis: d3.axisLeft().ticks(0), xAxisGap: 0,
      });
      const colW = base.width / COUNTRIES.length;
      r = d3.scaleSqrt().domain([0, MAX]).range([0, Math.min(36, colW * 0.21)]);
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
      'Bubble chart of the largest Telegram news channels in Russia and Ukraine in fall 2026, grouped by who runs them and sized by subscribers. A data table follows the chart.');
    L = { base, cell, r, narrow, nodes: base.g.append('g').attr('class', 'tvl-nodes') };
    render();
    drawKey();
  }

  function wrap(textSel, str, maxW) {
    const words = str.split(' '); let line = [];
    let tspan = textSel.append('tspan').attr('x', textSel.attr('x')).attr('dy', 0);
    words.forEach(w => {
      line.push(w); tspan.text(line.join(' '));
      if (tspan.node().getComputedTextLength() > maxW && line.length > 1) {
        line.pop(); tspan.text(line.join(' ')); line = [w];
        tspan = textSel.append('tspan').attr('x', textSel.attr('x')).attr('dy', '1.15em').text(w);
      }
    });
  }

  const labelOut = d => d.short.length * 6.4 > 2 * d.rad - 6;

  function render() {
    const nodes = DATA.rows.map(d => {
      const c = L.cell(BANDS.findIndex(b => b.key === d.band), COUNTRIES.indexOf(d.country));
      const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
      return Object.assign({}, d, { rad: Math.max(5, L.r(d.subs)), c, cx, cy, x: cx, y: cy });
    });
    const sim = d3.forceSimulation(nodes)
      .force('x', d3.forceX(d => d.cx).strength(0.25))
      .force('y', d3.forceY(d => d.cy).strength(L.narrow ? 0.2 : 0.12))
      .force('collide', d3.forceCollide(d => labelOut(d) ? d.rad + 16 : d.rad + 7).iterations(4))
      .stop();
    const clamp = () => nodes.forEach(d => {
      const pad = d.rad + 5, c = d.c;
      d.x = Math.max(c.x0 + pad, Math.min(c.x1 - pad, d.x));
      d.y = Math.max(c.y0 + pad, Math.min(c.y1 - pad - (labelOut(d) ? 14 : 0), d.y));
    });
    // keep circles inside their cell on every tick so the collision force can work around the walls
    for (let i = 0; i < 300; i++) { sim.tick(); clamp(); }

    const g = L.nodes.selectAll('g.tvl-node').data(nodes, d => d.id).join(enter => {
      const e = enter.append('g').attr('class', 'tvl-node').attr('tabindex', 0)
        .on('mouseenter focus', function (ev, d) { hot(this, ev, d); })
        .on('mouseleave blur', cool)
        .on('click', function (ev, d) { hot(this, ev, d); });
      e.append('circle');
      e.append('text').attr('text-anchor', 'middle').attr('dy', '0.35em');
      return e;
    });
    g.attr('transform', d => `translate(${d.x},${d.y})`)
      .attr('aria-label', d => `${d.label}, ${d.country}: ${d.subs.toLocaleString('en-US')} subscribers. ${BANDS.find(b => b.key === d.band).label}. ${d.owner}.`);
    g.select('circle').attr('r', d => d.rad)
      .attr('fill', d => isState(d.band) ? STATE : PRIVATE)
      .attr('stroke', d => isState(d.band) ? STATE : PRIVATE);
    g.select('text').text(d => d.short)
      .attr('class', d => 'tvl-label' + (labelOut(d) ? ' tvl-label--out' : '') + (isState(d.band) ? ' tvl-label--state' : ''))
      .attr('y', d => labelOut(d) ? d.rad + 9 : 0);
  }

  // size key: two reference circles
  function drawKey() {
    const key = d3.select('#chart-telegram-channels-key');
    if (key.empty()) return;
    key.html('');
    const vals = [1e6, 4e6];
    const rr = vals.map(v => L.r(v));
    const h = rr[1] * 2 + 4, w = rr[1] * 2 + 110;
    const svg = key.append('svg').attr('width', w).attr('height', h).attr('aria-hidden', 'true');
    vals.forEach((v, i) => {
      const cy = h - 2 - rr[i];
      svg.append('circle').attr('cx', rr[1] + 1).attr('cy', cy).attr('r', rr[i]).attr('class', 'tg-key__circle');
      svg.append('line').attr('x1', rr[1] + 1).attr('x2', rr[1] * 2 + 10).attr('y1', cy - rr[i]).attr('y2', cy - rr[i]).attr('class', 'tg-key__tick');
      svg.append('text').attr('x', rr[1] * 2 + 14).attr('y', cy - rr[i]).attr('dy', '0.35em').attr('class', 'tg-key__label').text(fmt(v) + ' subscribers');
    });
  }

  function hot(el, e, d) {
    L.nodes.selectAll('.tvl-node').classed('is-hot', false);
    d3.select(el).classed('is-hot', true).raise();
    holder.classed('has-hot', true);
    const src = d.source.split(';').map(k => DATA.sources[k]).filter(Boolean).join('; ');
    tip.html(`<strong>${d.label}</strong> <span class="tvl-tip__yr">${d.country}</span><br><b>${d.subs.toLocaleString('en-US')}</b> subscribers<br><span class="tvl-tip__own">${d.owner}</span>` +
      (d.note ? `<br>${d.note}` : '') + `<br><span class="tvl-tip__src">Source: ${src}</span>`);
    const box = root.node().getBoundingClientRect();
    const node = e.currentTarget.getBoundingClientRect();
    const w = Math.min(290, box.width - 16);
    let left = node.left - box.left + node.width / 2 - w / 2;
    left = Math.max(4, Math.min(box.width - w - 4, left));
    tip.style('width', w + 'px').style('left', left + 'px').style('top', (node.bottom - box.top + 6) + 'px').style('opacity', 1);
  }
  function cool() {
    if (L) L.nodes.selectAll('.tvl-node').classed('is-hot', false);
    holder.classed('has-hot', false);
    tip.style('opacity', 0);
  }

  // data table
  const tableWrap = d3.select('#chart-telegram-channels-table');
  if (!tableWrap.empty()) {
    const tbl = tableWrap.append('table').attr('class', 'tvl-table');
    tbl.append('thead').append('tr').selectAll('th').data(['Channel', 'Country', 'Who runs it', 'Subscribers']).join('th').text(d => d);
    tbl.append('tbody').selectAll('tr').data(DATA.rows.slice().sort((a, b) => b.subs - a.subs)).join('tr').each(function (d) {
      const tr = d3.select(this);
      tr.append('th').attr('scope', 'row').text(d.label);
      tr.append('td').text(d.country);
      tr.append('td').attr('class', 'tg-table__who').text(BANDS.find(b => b.key === d.band).label);
      tr.append('td').text(d.subs.toLocaleString('en-US'));
    });
  }

  const debounce = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };
  layout();
  window.addEventListener('resize', debounce(layout, 200));
  document.addEventListener('click', e => { if (!root.node().contains(e.target)) cool(); });
})();
