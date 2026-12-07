/*
  Charts for "Why Russians Stay With State Media While Ukrainians Look Elsewhere."
  Built with D3 v7 and createBase() from The Texas Tribune's data-visuals-create (see d3-base.js).
  Each chart redraws itself when the window is resized, the same pattern the Tribune's graphic template uses.
*/
(function () {
  const STATE = '#a4243b';  // site claret: pro-government / state media
  const INDEP = '#6f7a82';  // muted gray: opposition / independent
  const TEXT = '#0c151d';

  const debounce = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };

  /* Chart 1: who Russian Telegram news readers follow (Cedar 2025) */
  function drawTelegramSplit() {
    const container = d3.select('#chart-telegram-split');
    if (container.empty()) return;
    container.html('');

    const data = [
      { label: 'Pro-government channels', value: 44, color: STATE },
      { label: 'Oppositional channels', value: 14, color: INDEP },
    ];
    const narrow = container.node().offsetWidth < 480;

    const base = createBase({
      container,
      height: narrow ? 170 : 150,
      margin: { top: narrow ? 24 : 10, right: 46, bottom: 22, left: narrow ? 10 : 178 },
      y: d3.scaleBand().padding(narrow ? 0.5 : 0.32),
      xAxis: d3.axisBottom().ticks(5).tickFormat(d => d + '%'),
      yAxis: d3.axisLeft().tickSize(0).tickPadding(10),
    });
    const { g, x, y, width, height } = base;
    x.domain([0, 50]);
    y.domain(data.map(d => d.label)).range([0, height]);

    base.xAxis.tickSize(-height);
    base.drawAxis();
    if (narrow) g.select('.axis--y').remove();

    const rows = g.selectAll('.bar-row').data(data).join('g').attr('class', 'bar-row');
    rows.append('rect')
      .attr('x', 0).attr('y', d => y(d.label))
      .attr('width', d => x(d.value)).attr('height', y.bandwidth())
      .attr('fill', d => d.color);
    rows.append('text')
      .attr('class', 'value-label')
      .attr('x', d => x(d.value) + 6).attr('y', d => y(d.label) + y.bandwidth() / 2)
      .attr('dy', '0.35em').text(d => d.value + '%');
    if (narrow) {
      rows.append('text').attr('class', 'bar-label')
        .attr('x', 0).attr('y', d => y(d.label) - 4).text(d => d.label);
    }

    base.svg.attr('role', 'img').attr('aria-label',
      'Bar chart. Among Russians who read news on Telegram, 44% follow pro-government channels and 14% follow oppositional channels.');
  }

  /* Chart 2: views lost after Russia's 2026 Telegram block (Domańska, OSW 2026) */
  function drawBlockSlope() {
    const container = d3.select('#chart-telegram-block');
    if (container.empty()) return;
    container.html('');

    const series = [
      { label: 'Pro-government channels', change: -40, color: STATE },
      { label: 'Opposition channels', change: -17, color: INDEP },
    ];
    const narrow = container.node().offsetWidth < 480;

    const base = createBase({
      container,
      height: 300,
      margin: { top: 24, right: narrow ? 112 : 190, bottom: 30, left: 44 },
      x: d3.scalePoint().padding(0.15),
      xAxis: d3.axisBottom().tickSize(0).tickPadding(10),
      yAxis: d3.axisLeft().ticks(5),
    });
    const { g, x, y, width, height } = base;
    x.domain(['Before the block', 'After the block']).range([0, width]);
    y.domain([50, 100]);

    base.yAxis.tickSize(-width);
    base.drawAxis();

    // y-axis title
    g.append('text').attr('class', 'axis-title').attr('x', -base.margin.left).attr('y', -10)
      .text('Views (before the block = 100)');

    const pts = s => [[x('Before the block'), y(100)], [x('After the block'), y(100 + s.change)]];
    const lines = g.selectAll('.slope').data(series).join('g').attr('class', 'slope');
    lines.append('line')
      .attr('x1', s => pts(s)[0][0]).attr('y1', s => pts(s)[0][1])
      .attr('x2', s => pts(s)[1][0]).attr('y2', s => pts(s)[1][1])
      .attr('stroke', s => s.color).attr('stroke-width', 3).attr('stroke-linecap', 'round');
    lines.selectAll('circle').data(s => pts(s).map(p => ({ p, s }))).join('circle')
      .attr('cx', d => d.p[0]).attr('cy', d => d.p[1]).attr('r', 5).attr('fill', d => d.s.color);

    // direct labels at the end of each line (no legend)
    const lab = lines.append('text').attr('class', 'line-label')
      .attr('x', s => pts(s)[1][0] + 12).attr('y', s => pts(s)[1][1]).attr('fill', s => s.color);
    lab.append('tspan').attr('class', 'line-label__value').attr('dy', '-0.1em').text(s => s.change + '%');
    lab.append('tspan').attr('x', s => pts(s)[1][0] + 12).attr('dy', '1.25em').text(s => narrow ? s.label.replace(' channels', '') : s.label);

    base.svg.attr('role', 'img').attr('aria-label',
      'Slope chart. After Russia blocked Telegram, pro-government channels lost about 40% of their views, while opposition channels lost about 17%.');
  }

  const renderAll = () => { drawTelegramSplit(); drawBlockSlope(); };
  renderAll();
  window.addEventListener('resize', debounce(renderAll, 150));
})();
