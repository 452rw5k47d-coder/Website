{
  const S = window.SITE || {featured:null, articles:[], designs:[]};
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const pic = (img, alt) => img ? `<img class="ph" src="${esc(fix(img))}" alt="${esc(alt)}" loading="lazy">` : `<span class="ph" role="img" aria-label="${esc(alt)}"></span>`;
  const $ = id => document.getElementById(id);
  // Pages inside a folder (like articles/) set data-base="../" so links and images from content.js still work.
  const base = document.body.dataset.base || "";
  const fix = u => (!u || /^([a-z]+:|\/|#)/i.test(u)) ? (u || "#") : base + u;
  const here = location.pathname.split("/").pop();

  const today = $("today");
  if (today) today.textContent = new Date().toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"});

  const lead = $("lead"), f = S.featured;
  if (lead && f) lead.innerHTML =
    `<a class="frame" href="${esc(fix(f.link))}">${pic(f.img, f.title)}</a>
     <div><span class="tag">${esc(f.pub)}</span><h2><a href="${esc(fix(f.link))}">${esc(f.title)}</a></h2>
     <time class="date">${esc(f.date)}</time><p>${esc(f.summary)}</p><a class="read" href="${esc(fix(f.link))}">Read the story</a></div>`;

  const piece = p => `<a class="piece" href="${esc(fix(p.link))}">${pic(p.img,p.title)}<div class="meta"><time>${esc(p.date)}</time><h3>${esc(p.title)}</h3></div></a>`;
  const story = a => `<li><a href="${esc(fix(a.link))}"><div><span class="tag">${esc(a.pub)}</span><h3>${esc(a.title)}</h3><time class="date">${esc(a.date)}</time></div><span class="frame">${pic(a.img,a.title)}</span></a></li>`;

  // Fill a list; data-limit shows only the first N and reveals the matching "see all" link if there are more.
  const fill = (el, items, render, seeAllId, noun) => {
    if (!el) return;
    const limit = +el.dataset.limit || Infinity;
    el.innerHTML = items.slice(0, limit).map(render).join("");
    const more = $(seeAllId);
    if (more) { more.hidden = items.length <= limit; more.textContent = `See all ${items.length} ${noun}`; }
    const count = $(el.id + "-count");
    if (count) count.textContent = `${items.length} ${items.length === 1 ? noun.replace(/s$/,"") : noun}`;
  };
  fill($("dgrid"), S.designs, piece, "dmore", "pieces");
  fill($("alist"), S.articles, story, "amore", "articles");

  // Article pages: show up to 3 other stories at the end.
  const others = S.articles.filter(a => !(a.link || "").endsWith(here) || !here);
  fill($("morelist"), others, story, null, "articles");

  const note = $("note");
  if (note) note.hidden = !S.sample;
}
