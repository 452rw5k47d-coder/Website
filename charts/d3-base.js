/*
  createBase() — adapted from The Texas Tribune's data-visuals-create
  (templates/__common__/app/scripts/utils/d3-base.js)
  https://github.com/texastribune/data-visuals-create
  MIT License, Copyright (c) 2018 The Texas Tribune.
  Changed only to run as a plain script with the global d3 (no build step).
*/
window.createBase = function createBase({
  margin,
  container,
  width,
  height,
  x,
  y,
  xAxis = d3.axisBottom(),
  yAxis = d3.axisLeft(),
  xAxisGap = 5,
} = {}) {
  margin = Object.assign({ top: 20, right: 20, bottom: 20, left: 20 }, margin);
  margin.bottom += xAxisGap;

  const parent = container.node();
  const containerWidth = width || parent.offsetWidth;
  const containerHeight = height || parent.offsetHeight;
  const innerWidth = containerWidth - margin.left - margin.right;
  const innerHeight = containerHeight - margin.top - margin.bottom;

  const svg = container.append('svg').attr('width', containerWidth).attr('height', containerHeight);
  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xScale = x || d3.scaleLinear().range([0, innerWidth]);
  const yScale = y || d3.scaleLinear().range([innerHeight, 0]);
  xAxis.scale(xScale);
  yAxis.scale(yScale);

  const drawAxis = () => {
    g.append('g').attr('class', 'axis axis--x').attr('transform', `translate(0,${innerHeight + xAxisGap})`).call(xAxis);
    g.append('g').attr('class', 'axis axis--y').call(yAxis);
  };

  return { margin, container, containerWidth, containerHeight, width: innerWidth, height: innerHeight, svg, g, x: xScale, y: yScale, xAxis, yAxis, drawAxis };
};
