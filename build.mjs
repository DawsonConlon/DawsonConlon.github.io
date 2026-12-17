#!/usr/bin/env node
/*
 * Writes the text from content.js straight into index.html, so the page has its full content without
 * JavaScript: link previews (LinkedIn, Slack, iMessage), search engines and screen readers all see it.
 * script.js then only adds the motion and interaction on top.
 *
 *   node build.mjs           update index.html after editing content.js
 *   node build.mjs --check   exit 1 if index.html is out of date with content.js
 *
 * Each element is found by its id and its contents replaced, so running it again is safe.
 */
import fs from "node:fs";
import vm from "node:vm";

const dir = new URL(".", import.meta.url);
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(new URL("content.js", dir), "utf8"), sandbox);
const C = sandbox.window.CONTENT;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmt = (v, d = 0) => v.toLocaleString("en-CA", { minimumFractionDigits: d, maximumFractionDigits: d });
const join = (list, f) => list.map(f).join("");

/* ---------- Templates (the markup styles.css and script.js expect) ---------- */
const metric = (m) => `
          <div class="metric reveal">
            <div class="metric-value grad" data-target="${m.value}" data-dec="${m.decimals || 0}" data-pre="${esc(m.prefix || "")}" data-suf="${esc(m.suffix || "")}">${esc(m.prefix || "")}${fmt(m.value, m.decimals)}${esc(m.suffix || "")}</div>
            <p class="metric-label">${esc(m.label)}</p>
            <span class="metric-src">${esc(m.src)}</span>
          </div>`;

const job = (j, idx) => {
  const id = "job-body-" + idx, open = idx === 0;
  return `
          <li class="job reveal">
            <article class="job-card">
              <div class="job-top">
                <div><h3>${esc(j.title)}</h3><div class="job-org">${esc(j.org)} · ${esc(j.place)}</div></div>
                <span class="job-dates">${esc(j.dates)}</span>
              </div>
              <p class="job-headline">${esc(j.headline)}</p>
              <ul class="tags">${join(j.tags, (t) => `<li class="tag">${esc(t)}</li>`)}</ul>
              <button class="job-toggle" aria-expanded="${open}" aria-controls="${id}">
                <span class="chev">▸</span> <span class="lbl">${open ? "Hide details" : "Show details"}</span>
              </button>
              <div class="job-body${open ? " open" : ""}" id="${id}"><div>
                <ul class="bullets">${join(j.bullets, (b) => `<li>${esc(b)}</li>`)}</ul>
                ${j.repo ? `<a class="repo-link" href="${j.repo}" target="_blank" rel="noopener">View the RAG bot code ↗</a>` : ""}
              </div></div>
            </article>
          </li>`;
};

const project = (p) => `
          <article class="project reveal${p.featured ? " featured" : ""}" data-cats="${p.cats.join(" ")}">
            <div class="project-head">
              <div>
                <span class="badge">${esc(p.badge)}</span>
                <h3>${esc(p.title)}</h3>
                <div class="project-meta">${esc(p.dates)} · ${esc(p.kind)}</div>
              </div>
              <div class="project-stat"><b class="grad">${esc(p.stat.value)}</b><span>${esc(p.stat.label)}</span></div>
            </div>
            <p class="project-blurb">${esc(p.blurb)}</p>
            <ul class="bullets">${join(p.bullets, (b) => `<li>${esc(b)}</li>`)}</ul>
            <div class="project-foot">
              <ul class="tags">${join(p.stack, (t) => `<li class="tag">${esc(t)}</li>`)}</ul>
              ${p.repo ? `<a class="repo-link" href="${p.repo}" target="_blank" rel="noopener">Code ↗</a>` : `<span class="repo-note">${esc(p.repoNote || "")}</span>`}
            </div>
          </article>`;

const HK = C.hackathon;
const figure = (p, i, cls) => `
          <figure class="hk-photo ${cls} reveal">
            <button class="hk-zoom" data-i="${i}" aria-label="Enlarge photo: ${esc(p.caption)}" style="aspect-ratio: ${p.w} / ${p.h}">
              <img src="${p.src}" width="${p.w}" height="${p.h}" alt="${esc(p.alt)}" loading="lazy" decoding="async" />
            </button>
            <figcaption class="mono">${esc(p.caption)}</figcaption>
          </figure>`;
const photo = (p, i) => p.slot === "result"
  ? `
          <div class="hk-result">${figure(p, i, "hk-photo-result")}
            <div class="hk-result-text reveal"><span class="hk-quote-label mono">The result</span><p>${esc(HK.result || "")}</p></div>
          </div>`
  : figure(p, i, i === 0 ? "hk-photo-hero" : "hk-photo-wide");

const medal = `<svg class="medal" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2h8l-2.5 6h-3z"/><circle cx="12" cy="15" r="6"/><path d="M10.5 13.2l1.5-1v5.6"/></svg>`;
const cred = (x, icon = "") => `
            <li class="reveal"><div><b>${icon}${esc(x.title)}</b><span>${esc(x.org)}</span></div><time>${esc(x.dates)}</time></li>`;

const VOL_ICONS = {
  flag: '<path d="M6 21V4"/><path d="M6 4h11l-2.5 4.5L17 13H6"/>',
  paw: '<circle cx="7" cy="9" r="1.8"/><circle cx="11" cy="6" r="1.8"/><circle cx="15.5" cy="7" r="1.8"/><circle cx="18.5" cy="11" r="1.8"/><path d="M8.5 17.5c0-3 2-5.5 4.5-5.5s4.5 2.5 4.5 5c0 2-1.5 3-3 2.6-1-.3-1.6-.4-2.4 0-1.6.6-3.6 0-3.6-2.1z"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
};
const vol = (v) => `
          <article class="vol-card reveal">
            <div class="vol-top">
              <span class="vol-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${VOL_ICONS[v.icon] || ""}</svg></span>
              <span class="vol-dates mono">${esc(v.dates)}</span>
            </div>
            <div class="vol-stat"><b>${esc(v.stat.value)}</b><span>${esc(v.stat.label)}</span></div>
            <h3>${esc(v.title)}</h3>
            <p class="vol-org">${esc(v.org)} · ${esc(v.place)}</p>
            <p class="vol-text">${esc(v.text)}</p>
          </article>`;

/* ---------- What goes where (by element id) ---------- */
const block = (html) => html + "\n        ";
const fill = {
  status: esc(C.status),
  roleText: esc(C.roles.join(" · ")),
  pitch: esc(C.pitch),
  metrics: block(join(C.metrics, metric)),
  aboutText: block(join(C.about, (p) => `\n            <p>${esc(p)}</p>`)),
  facts: block(join(C.facts, ([k, v]) => `\n          <div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)),
  timeline: block(C.experience.map(job).join("")),
  filters: block(join(C.filters, ([key, label], i) => `\n          <button class="filter" data-key="${key}" aria-pressed="${i === 0}">${esc(label)}</button>`)),
  projectGrid: block(join(C.projects, project)),
  skillsGrid: block(join(C.skills, ([g, items]) => `
          <div class="skill-group reveal"><h3>${esc(g)}</h3>
            <ul class="chips">${join(items, (s) => `<li class="chip">${esc(s)}</li>`)}</ul></div>`)),
  eduList: block(join(C.education, (e) => cred(e))),
  awardList: block(join(C.awards, (a) => cred(a, medal))),
  mailLink: esc(C.links.email),
};
if (HK) Object.assign(fill, {
  hkMeta: esc(`${HK.event} · ${HK.date} · ${HK.place}`),
  hkIntro: esc(HK.intro),
  hkStats: block(join(HK.stats, (s) => `\n          <div class="hk-stat reveal"><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`)),
  hkGallery: block(HK.photos.map(photo).join("")),
  hkProblem: esc(`\u201C${HK.problem}\u201D`),
  hkSteps: block(HK.steps.map((s, i) => `
            <li class="reveal"><span class="hk-num mono">${String(i + 1).padStart(2, "0")}</span>
              <div><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></div></li>`).join("")),
  hkSponsors: esc(HK.sponsors),
});
if (C.volunteer) Object.assign(fill, {
  volIntro: esc(C.volunteerIntro || ""),
  volGrid: block(join(C.volunteer, vol)),
});
const hrefs = {
  resumeBtn: C.links.resume, resumeBtn2: C.links.resume,
  ghBtn: C.links.github, ghBtn2: C.links.github,
  liBtn: C.links.linkedin, liBtn2: C.links.linkedin,
  mailLink: "mailto:" + C.links.email,
  ...(HK ? { hkRepo: HK.repo } : {}),
};

/* ---------- Apply ---------- */
const file = new URL("index.html", dir);
const before = fs.readFileSync(file, "utf8");
let html = before;

const openTag = (id) => {
  const m = new RegExp(`<([a-z][\\w-]*)\\b[^>]*\\bid="${id}"[^>]*>`).exec(html);
  if (!m) throw new Error(`index.html has no element with id="${id}"`);
  return m;
};
for (const [id, inner] of Object.entries(fill)) {
  const m = openTag(id), tag = m[1], start = m.index + m[0].length;
  // find the matching close tag, counting nested tags of the same name
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "g");
  re.lastIndex = start;
  let depth = 1, end = -1, t;
  while ((t = re.exec(html))) {
    if (t[1]) depth--; else if (!t[0].endsWith("/>")) depth++;
    if (depth === 0) { end = t.index; break; }
  }
  if (end < 0) throw new Error(`no closing </${tag}> for id="${id}"`);
  html = html.slice(0, start) + inner + html.slice(end);
}
for (const [id, url] of Object.entries(hrefs)) {
  const m = openTag(id);
  if (!/\bhref="/.test(m[0])) throw new Error(`id="${id}" has no href`);
  html = html.slice(0, m.index) + m[0].replace(/\bhref="[^"]*"/, `href="${esc(url)}"`) + html.slice(m.index + m[0].length);
}

if (process.argv.includes("--check")) {
  if (html !== before) { console.error("index.html is out of date: run  node build.mjs"); process.exit(1); }
  console.log("index.html is up to date");
} else if (html === before) {
  console.log("index.html already up to date");
} else {
  fs.writeFileSync(file, html);
  console.log("index.html updated from content.js");
}
