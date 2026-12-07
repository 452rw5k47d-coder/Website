/*
  Where people get their news: TV vs. Telegram, Ukraine and Russia.
  Two small-multiple line charts on the same time scale.
  D3 v7 + createBase() from The Texas Tribune's data-visuals-create (see d3-base.js).
*/
(function () {
  const DATA = window.NEWS_SOURCES;
  const root = d3.select('#chart-news-sources');
  if (!DATA || root.empty()) return;

  const COUNTRIES = ['Ukraine', 'Russia'];
  const SERIES = [
    { key: 'TV', label: 'TV', color: '#5b646b' },
    { key: 'Telegram', label: 'Telegram', color: '#2475b0' },
  ];
  const EVENTS = {
    Ukraine: [{ t: 2022.15, text: 'Full-scale invasion' }],
    Russia: [{ t: 2022.15, text: 'Full-scale invasion' }, { t: 2026.2, text: 'Telegram blocked', anchor: 'end', at: 42 }],
  };
  const X_DOMAIN = [2009, 2027];

  const wrap = root.append('div').attr('class', 'ns-panels');
  const tip = root.append('div').attr('class', 'tvl-tip ns-tip').attr('role', 'status').attr('aria-live', 'polite').style('opacity', 0);

  function draw() {
    wrap.html('');
    const total = root.node().offsetWidth;
    const narrow = total < 600;
    wrap.classed('is-stacked', narrow);

    COUNTRIES.forEach(country => {
      const panel = wrap.append('div').attr('class', 'ns-panel');
      panel.append('h5').attr('class', 'ns-panel__title').text(country);
      const holder = panel.append('div');
      const base = createBase({
        container: holder,
        height: narrow ? 230 : 260,
        margin: { top: 10, right: narrow ? 70 : 74, bottom: 26, left: 42 },
        xAxis: d3.axisBottom().tickValues([2010, 2014, 2018, 2022, 2026]).tickFormat(d3.format('d')).tickSize(4),
        yAxis: d3.axisLeft().tickValues([0, 25, 50, 75, 100]).tickFormat(d => d + (d === 100 ? '%' : '')),
        xAxisGap: 6,
      });
      const { g, x, y, width, height } = base;
      x.domain(X_DOMAIN);
      y.domain([0, 100]);
      base.svg.attr('role', 'img').attr('aria-label', describe(country));

      // gridlines
      g.append('g').attr('class', 'ns-grid').selectAll('line').data([25, 50, 75, 100]).join('line')
        .attr('x1', 0).attr('x2', width).attr('y1', d => y(d)).attr('y2', d => y(d));
      base.drawAxis();
      

      // event markers
      (EVENTS[country] || []).forEach((ev, i) => {
        const ex = x(ev.t);
        g.append('line').attr('class', 'ns-event').attr('x1', ex).attr('x2', ex).attr('y1', 0).attr('y2', height);
        g.append('text').attr('class', 'ns-event__label')
          .attr('x', ev.anchor === 'end' ? ex - 4 : ex + 4).attr('y', ev.at != null ? y(ev.at) : 10)
          .attr('text-anchor', ev.anchor === 'end' ? 'end' : 'start').text(ev.text);
      });

      const line = d3.line().x(d => x(d.date)).y(d => y(d.value)).curve(d3.curveMonotoneX);
      const labels = [];
      SERIES.forEach(s => {
        const pts = DATA.rows.filter(r => r.country === country && r.source === s.key).sort((a, b) => a.date - b.date);
        if (!pts.length) return;
        g.append('path').datum(pts).attr('class', 'ns-line').attr('stroke', s.color).attr('d', line);
        const dots = g.append('g').selectAll('g').data(pts).join('g')
          .attr('transform', d => `translate(${x(d.date)},${y(d.value)})`);
        dots.append('circle').attr('class', 'ns-dot').attr('r', 2.6).attr('fill', s.color);
        dots.append('circle').attr('class', 'ns-hit').attr('r', 9).attr('tabindex', 0)
          .attr('aria-label', d => `${country}, ${d.label}: ${d.value}% get news from ${s.label}`)
          .on('mouseenter focus click', (e, d) => showTip(e, d, s))
          .on('mouseleave blur', hideTip);
        const last = pts[pts.length - 1];
        labels.push({ s, last, y: y(last.value) });
      });
      // direct labels at the end of each line, nudged apart if they collide
      labels.sort((a, b) => a.y - b.y);
      for (let i = 1; i < labels.length; i++) {
        if (labels[i].y - labels[i - 1].y < 28) labels[i].y = labels[i - 1].y + 28;
      }
      labels.forEach(l => {
        const t = g.append('text').attr('class', 'line-label ns-end').attr('x', width + 8).attr('y', l.y).attr('fill', l.s.color);
        t.append('tspan').attr('x', width + 8).attr('dy', '-0.15em').attr('class', 'ns-end__name').text(l.s.label);
        t.append('tspan').attr('x', width + 8).attr('dy', '1.15em').attr('class', 'ns-end__value').text(l.last.value + '%');
      });
    });
  }

  function describe(country) {
    const parts = SERIES.map(s => {
      const pts = DATA.rows.filter(r => r.country === country && r.source === s.key).sort((a, b) => a.date - b.date);
      if (!pts.length) return '';
      return `${s.label} went from ${pts[0].value}% (${pts[0].label}) to ${pts[pts.length - 1].value}% (${pts[pts.length - 1].label})`;
    }).filter(Boolean);
    return `Line chart, ${country}: share of adults who get news from each source. ${parts.join('; ')}.`;
  }

  function showTip(e, d, s) {
    tip.html(`<strong>${d.country}, ${d.label}</strong><br><b style="color:${s.color}">${d.value}%</b> get news from ${s.label}<br><span class="tvl-tip__src">${d.survey}</span>`);
    const box = root.node().getBoundingClientRect();
    const node = e.currentTarget.getBoundingClientRect();
    const w = Math.min(230, box.width - 16);
    let left = node.left - box.left + node.width / 2 - w / 2;
    left = Math.max(4, Math.min(box.width - w - 4, left));
    tip.style('width', w + 'px').style('left', left + 'px').style('top', (node.bottom - box.top + 6) + 'px').style('opacity', 1);
  }
  function hideTip() { tip.style('opacity', 0); }

  const debounce = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };
  draw();
  window.addEventListener('resize', debounce(draw, 200));
})();
