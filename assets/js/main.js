/* ============================================================
   Saurabh Ghumnar · portfolio v4 — game shell, HUD and content
   ============================================================ */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOUCH = matchMedia('(pointer:coarse)').matches;
if (TOUCH) document.body.classList.add('touch');
const store = { get: k => { try { return JSON.parse(localStorage.getItem('sg4:' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('sg4:' + k, JSON.stringify(v)); } catch { } } };
const wait = ms => new Promise(r => setTimeout(r, RM ? 0 : ms));

/* ---------- sound (WebAudio, off by default) ---------- */
let AC = null, soundOn = !!store.get('snd');
const tone = (f, d = .1, type = 'sine', vol = .06, slide = 0, delay = 0) => { if (!soundOn) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const t0 = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + d); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); o.connect(g); g.connect(AC.destination); o.start(t0); o.stop(t0 + d + .02); } catch { } };
const sfx = {
  click: () => tone(620, .07, 'sine', .05),
  open: () => { tone(420, .14, 'triangle', .06, 840); },
  close: () => tone(700, .12, 'triangle', .05, 380),
  gem: () => [988, 1319, 1760].forEach((f, i) => tone(f, .16, 'sine', .05, 0, i * .06)),
  coin: () => { tone(988, .09, 'square', .03); tone(1319, .2, 'square', .03, 0, .08); },
  jump: () => tone(330, .14, 'sine', .04, 660),
  hit: () => { tone(140, .2, 'sawtooth', .05, 60); tone(90, .25, 'sine', .07); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .22, 'triangle', .06, 0, i * .11)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, .25, 'triangle', .05, 0, i * .14)),
};
const setSnd = on => { soundOn = on; store.set('snd', on); $('#sndBtn').setAttribute('aria-pressed', on); $('#sndIco').textContent = on ? '🔊' : '🔇'; if (on) sfx.coin(); };
$('#sndBtn').addEventListener('click', () => setSnd(!soundOn));
setSnd(soundOn);
document.addEventListener('click', e => { if (e.target.closest('.btn,.chip-btn,.lvl,.node,.saves button,.travel button,.tool')) sfx.click(); });

/* ---------- toasts ---------- */
const toasts = $('#toasts');
const toast = (title, text, icon = '🏆', cls = '') => { const t = document.createElement('div'); t.className = 'toast ' + cls; t.innerHTML = `<span class="ti">${icon}</span><div><b>${title}</b><span>${text}</span></div>`; toasts.appendChild(t); while (toasts.children.length > 3) toasts.firstChild.remove(); setTimeout(() => t.remove(), 4200); };

/* ---------- achievements & completion ---------- */
const TROPHIES = [
  { id: 'new_game', name: 'Spawned', desc: 'Pressed Play.', icon: '🎮' },
  { id: 'explorer', name: 'Road Trip', desc: 'Visited all 14 stops on the route.', icon: '🛣️' },
  { id: 'quest_accepted', name: 'Quest Accepted', desc: 'Entered the Quest Tower.', icon: '📜' },
  { id: 'level_select', name: 'Level Select', desc: 'Opened a report card.', icon: '⭐' },
  { id: 'boss_slain', name: 'Boss Slain', desc: 'Took down the Three-Day Month-End.', icon: '👾' },
  { id: 'lab_access', name: 'Lab Access', desc: 'Entered the AI Lab.', icon: '🧪' },
  { id: 'respec', name: 'Skill Check', desc: 'Inspected a skill node.', icon: '🌳' },
  { id: 'background', name: 'Background Check', desc: 'Saw every career chapter, or opened Experience and Education.', icon: '💼' },
  { id: 'loot_goblin', name: 'Loot Goblin', desc: 'Opened three loot items.', icon: '💰' },
  { id: 'gem_hunter', name: 'Gem Hunter', desc: 'Collected all 12 data gems.', icon: '💎' },
  { id: 'reconciled', name: 'Reconciled', desc: 'Scored 500+ in Reconcile Rush.', icon: '⚡' },
  { id: 'high_score', name: 'Untied? Never.', desc: 'Scored 1000+ in Reconcile Rush.', icon: '🔥', secret: true },
  { id: 'recruiter', name: 'Recruiter', desc: 'Downloaded the resume or sent an invite.', icon: '📄' },
  { id: 'god_mode', name: 'God Mode', desc: 'You know the code.', icon: '🔑', secret: true },
  { id: 'completionist', name: 'Completionist', desc: 'Reached 100% completion.', icon: '🏆' },
];
const S = { got: new Set(store.get('trophies') || []), zones: new Set(store.get('zones') || []), gems: new Set(store.get('gems') || []), extra: new Set(store.get('extra') || []), loot: store.get('loot') || 0, saves: new Set(store.get('saves') || []), boss: !!store.get('boss') };
const persist = () => { store.set('trophies', [...S.got]); store.set('zones', [...S.zones]); store.set('gems', [...S.gems]); store.set('extra', [...S.extra]); store.set('loot', S.loot); store.set('saves', [...S.saves]); store.set('boss', S.boss); };
const ZONE_IDS = ['hq', 'sppu', 'persistent', 'uiuc', 'qstn', 'dwyer', 'quests', 'boss', 'lab', 'skills', 'loot', 'arcade', 'trophies', 'party'];
const CHAPTER_IDS = ['sppu', 'persistent', 'uiuc', 'qstn', 'dwyer'];
const zonesSeen = () => ZONE_IDS.filter(id => S.zones.has(id)).length;
const EXTRA = { level: 6, boss: 7, arcade: 7, loot: 7, skill: 7 };
const pct = () => Math.min(100, zonesSeen() * 3 + S.gems.size * 2 + [...S.extra].reduce((a, k) => a + (EXTRA[k] || 0), 0));
const renderTrophies = () => { $('#trophyGrid').innerHTML = TROPHIES.map(t => { const on = S.got.has(t.id), hid = t.secret && !on; return `<div class="tro ${on ? 'on' : ''}"><span class="ti">${hid ? '❔' : t.icon}</span><div><b>${hid ? '? ? ?' : t.name}</b><span>${hid ? 'Secret achievement.' : t.desc}</span></div></div>`; }).join(''); $('#trCount').textContent = S.got.size + '/' + TROPHIES.length; };
const hud = () => { const p = pct(); $('#xpBar').style.width = p + '%'; $('#xpPct').textContent = p + '% complete'; if (p >= 100) unlock('completionist'); };
function unlock(id) { if (S.got.has(id)) return; const t = TROPHIES.find(x => x.id === id); S.got.add(id); persist(); renderTrophies(); sfx.coin(); toast('Achievement unlocked', t.name, t.icon); }
const gain = (key, label) => { if (S.extra.has(key)) return; S.extra.add(key); persist(); hud(); toast(`+${EXTRA[key]}% completion`, label, '✨', 'xp'); };
renderTrophies(); hud();
$$('[data-resume]').forEach(a => a.addEventListener('click', () => unlock('recruiter')));

/* ============================================================
   CONTENT
   ============================================================ */

/* ---------- stat bars ---------- */
const fillStats = () => $$('#stats .sbar i').forEach((b, i) => setTimeout(() => b.style.width = b.dataset.w + '%', 80 + i * 90));

/* ---------- reporting suite ---------- */
const LEVELS = [
  { f: ['exec', 'product'], t: 'Monthly Business Review', s: 'Performance vs. budget, forecast and prior year by account type, technology, vertical, brand and country. The basis for every regional MBR.', q: 'Where are we against plan this month, and which view explains the gap?', who: 'Executive leadership, President, Regional VPs, Product VPs, account-type managers', how: 'Power BI on SAP-fed semantic models; DAX time intelligence and variance measures', stars: 3, bars: [5, 7, 4, 8, 6, 9, 7] },
  { f: ['exec', 'sales'], t: 'Orders Data Report', s: 'Monthly orders from 15 brands across 11 regions, reconciled and mapped to one structure.', q: 'What did we book, by brand, region and account, on one consistent basis?', who: 'Executive leadership through sales owners', how: 'Automated reconciliation and field mapping; exact and fuzzy entity matching', stars: 3, bars: [9, 8, 7, 6, 5, 4, 3] },
  { f: ['ecom'], t: 'Digital Business KPIs', s: 'Retention, churn, new vs. existing accounts, repeat-SKU behavior, digital-to-distributor shift.', q: 'Is the digital business growing on its own, and are we keeping the customers we win?', who: 'Digital business manager, e-commerce and marketing', how: 'Cohort and retention measures in DAX; customer-level segmentation', stars: 2, bars: [3, 4, 5, 5, 6, 7, 8] },
  { f: ['ecom', 'sales'], t: 'SKU Analysis', s: 'When distributors list our SKUs, how they stock them, and which SKUs are rising or falling.', q: 'Which SKUs are moving, where, and which distributors are behind?', who: 'Broadline manager and VP', how: 'Distributor listing and stocking data joined to sales; trend and rank measures', stars: 2, bars: [6, 3, 7, 4, 8, 5, 6] },
  { f: ['sales', 'ecom'], t: 'Territory Heatmaps', s: "Each sales owner's territory on a map, from country to state to city, with customer performance.", q: 'Where in my territory is the growth, and which customers drive it?', who: 'Key account managers, sales owners, digital business managers', how: 'Map visuals with a geographic hierarchy; owner-level filtering', stars: 3, bars: [4, 6, 8, 5, 3, 7, 9] },
  { f: ['product', 'exec'], t: 'Price-Volume-Mix', s: 'A bridge showing how price, volume, mix and other factors explain YoY and QoQ change.', q: 'Did we grow because we sold more, charged more, or sold different things?', who: 'Chief Product Officer and Product VPs', how: 'Bridge visuals; decomposition measures in DAX', stars: 3, bars: [6, 7, 5, 8, 6, 9, 8] },
  { f: ['exec'], t: 'Future Backlog Waterfall', s: 'How expected shipments for coming months are shaping up against budget as orders arrive.', q: "Are next month's invoices on track before the month starts?", who: 'President', how: 'Waterfall of scheduled shipments vs. budget by month', stars: 2, bars: [2, 3, 4, 5, 6, 7, 9] },
  { f: ['sales'], t: 'Sales Incentive Performance', s: 'Each plan participant against QTD and YTD budget, with growing and declining customers.', q: 'Am I on plan, and which of my customers need attention?', who: 'Sales people and their managers', how: 'Participant-level attainment measures; growth and decline lists', stars: 2, bars: [8, 6, 9, 5, 7, 4, 6] },
];
const BARC = ['#4cc9f0', '#ffd23f', '#ff6b6b', '#2ec4b6', '#7b5cff', '#ff70a6', '#ff9f1c'];
const starStr = n => '★'.repeat(n) + '<span style="opacity:.25">' + '★'.repeat(3 - n) + '</span>';
$('#levels').innerHTML = LEVELS.map((l, i) => `<button class="lvl" data-i="${i}" data-f="${l.f.join(' ')}" aria-pressed="false"><div class="lvl-top"><span>Level 1-${i + 1}</span><em>✔ Cleared</em></div><div class="lvl-bars">${l.bars.map((h, k) => `<i style="height:${h * 10}%;background:${BARC[(k + i) % 7]}"></i>`).join('')}</div><h3>${l.t}</h3><p>${l.s}</p><div class="stars">${starStr(l.stars)}</div></button>`).join('');
let curLvl = -1;
const showLvl = i => { curLvl = (i + LEVELS.length) % LEVELS.length; const l = LEVELS[curLvl], d = $('#lvlDetail');
  $$('.lvl').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === curLvl));
  d.hidden = false; d.innerHTML = `<span class="tag t-sun">Level 1-${curLvl + 1} · cleared</span><h3>${l.t}</h3><p style="margin:0;font-weight:700">${l.s}</p><dl><dt>Objective</dt><dd>${l.q}</dd><dt>Players</dt><dd>${l.who}</dd><dt>Loadout</dt><dd>${l.how}</dd></dl><div class="nav"><button class="btn btn-cream btn-sm" data-step="-1">◀ Prev</button><button class="btn btn-sun btn-sm" data-step="1">Next ▶</button></div>`;
  d.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'nearest' }); unlock('level_select'); gain('level', 'Opened a report card'); };
$('#levels').addEventListener('click', e => { const b = e.target.closest('.lvl'); if (b) showLvl(+b.dataset.i); });
$('#lvlDetail').addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (b) showLvl(curLvl + +b.dataset.step); });
$$('.filters [data-f]').forEach(ch => ch.addEventListener('click', () => { $$('.filters [data-f]').forEach(c => c.setAttribute('aria-pressed', 'false')); ch.setAttribute('aria-pressed', 'true'); const f = ch.dataset.f; $$('.lvl').forEach(l => l.classList.toggle('hide', f !== 'all' && !l.dataset.f.split(' ').includes(f))); }));

/* ---------- boss fight ---------- */
const BOSS_HP = 72; let hpNow = BOSS_HP, autoRun = false;
const moves = $$('#moves .move'), hpBar = $('#hp i'), hpTxt = $('#hpTxt'), bossEl = $('#bossSprite'), bossState = $('#bossState'), log = $('#log');
const lines = ['Pulled straight from the model. No exports needed.', 'Every view, every region, one script run.', 'Totals tie out. The run would stop if they did not.', 'Workbooks generated for every region and sub-region.', 'Decks and HTML packs built, narratives fact-checked.', 'Published to SharePoint. ~65 people notified.'];
function bossReset(silent) { hpNow = BOSS_HP; moves.forEach(m => m.disabled = false); hpBar.style.width = '100%'; hpTxt.textContent = `${BOSS_HP}h / ${BOSS_HP}h`; bossEl.classList.remove('dead'); bossState.textContent = 'Encounter'; bossState.classList.remove('win'); log.textContent = 'A wild MONTH-END appears. Pick a move.'; if (!silent) world?.setBossDown(false); }
function bossDefeatedUI() { moves.forEach(m => m.disabled = true); hpNow = 4; hpBar.style.width = (4 / BOSS_HP * 100) + '%'; hpTxt.textContent = '4h / 72h'; bossEl.classList.add('dead'); bossState.textContent = 'Defeated'; bossState.classList.add('win'); log.textContent = 'MONTH-END defeated. 4 hours left, and all of it is analysis.'; }
function useMove(m) { if (m.disabled || hpNow <= 4) return; m.disabled = true; const d = +m.dataset.d, i = moves.indexOf(m); hpNow -= d;
  hpBar.style.width = (hpNow / BOSS_HP * 100) + '%'; hpTxt.textContent = `${hpNow}h / ${BOSS_HP}h`; log.textContent = `${m.querySelector('b').textContent}! −${d}h. ${lines[i]}`;
  const n = document.createElement('span'); n.className = 'dmg'; n.textContent = '−' + d + 'h'; n.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px'); $('#dmgs').appendChild(n); setTimeout(() => n.remove(), 900);
  bossEl.classList.remove('hit'); void bossEl.offsetWidth; bossEl.classList.add('hit'); sfx.hit();
  if (moves.every(x => x.disabled)) { setTimeout(() => { bossDefeatedUI(); sfx.win(); S.boss = true; persist(); world?.setBossDown(true); unlock('boss_slain'); gain('boss', 'Defeated the month-end boss'); autoRun = false; }, 450); } }
moves.forEach(m => m.addEventListener('click', () => useMove(m)));
$('#autoBtn').addEventListener('click', async () => { if (autoRun) return; if (hpNow <= 4) bossReset(); autoRun = true; for (const m of moves) { if (!autoRun) break; if (!m.disabled) { useMove(m); await wait(650); } } });
$('#resetBtn').addEventListener('click', () => { autoRun = false; bossReset(); });
if (S.boss) bossDefeatedUI();

/* ---------- skill tree ---------- */
const BRANCHES = [
  { n: 'Business intelligence', c: '#ffd23f', nodes: [['Power BI', 'Persistent Systems in 2023, then the full reporting suite at DwyerOmega.'], ['DAX', 'Variance, time intelligence and cohort logic across eight reports.'], ['Semantic models', 'Enterprise models fed by SAP; every number ties back.'], ['Bridges & waterfalls', 'Price-Volume-Mix and future backlog reports.'], ['Tableau', 'At-risk dashboards at Persistent; Tableau Public portfolio.'], ['PL-300', 'Next unlock: Microsoft Power BI Data Analyst Associate.', 1]] },
  { n: 'Data & engineering', c: '#4cc9f0', nodes: [['SQL', 'Daily driver since Persistent Systems, 2021.'], ['Python', 'pandas and scikit-learn; the automation pipelines at DwyerOmega.'], ['ETL & reconciliation', '~1M orders rows a month, every total tied.'], ['Entity resolution', 'Exact and tiered fuzzy matching for customer mastering.'], ['Snowflake / AWS', 'FinOps and pipeline projects at UIUC, 2024–25.']] },
  { n: 'AI & automation', c: '#ff70a6', nodes: [['Claude Code', 'Daily build tool at DwyerOmega since 2025.'], ['Claude API', 'Agents and apps on the AI team.'], ['Skills & plugins', '~200 hours a month back for five analysts.'], ['MCP', 'Claude connected to Power BI models.'], ['Agentic workflows', 'Quote Follow-Up Agent; credit-hold routing.'], ['Lovable apps', '5+ AI applications for commercial teams.']] },
];
$('#tree').innerHTML = BRANCHES.map(b => `<div class="branch" style="--bc:${b.c}"><h3>${b.n}</h3>${b.nodes.map(n => `<button class="node ${n[2] ? 'locked' : ''}" data-t="${n[0]}" data-d="${n[1]}">${n[2] ? '🔒 ' : ''}${n[0]}<small>${n[2] ? 'Next unlock' : 'Lv. max'}</small></button>`).join('')}</div>`).join('');
$('#tree').addEventListener('click', e => { const n = e.target.closest('.node'); if (!n) return; $$('.node').forEach(x => x.classList.toggle('sel', x === n)); $('#nodeInfo').innerHTML = `<b>${n.dataset.t}</b>${n.dataset.d}`; unlock('respec'); gain('skill', 'Inspected a skill node'); });

/* ---------- career chapters: route stops built from the Experience / Education cards ---------- */
const CHAPTERS = {
  sppu: { n: 1, icon: '🎓', title: 'B.E. · Pune', intro: 'Chapter 1 · Pune, India · 2017 – 2021. Where it started: a computer engineering degree, and running the college entrepreneurship cell.', cards: ['sppu'] },
  persistent: { n: 2, icon: '💼', title: 'Persistent Systems', intro: 'Chapter 2 · Pune · 2021 – 2024. First job: started as a software engineer, moved into data analysis, and was promoted to senior analyst.', cards: ['persistent'] },
  uiuc: { n: 3, icon: '🎓', title: 'M.S. · UIUC', intro: "Chapter 3 · Champaign, IL · 2024 – 2025. Moved to the US for a master's in business data analytics, finished with a 4.0, and became a course assistant at Gies.", cards: ['uiuc', 'gies'] },
  qstn: { n: 4, icon: '💼', title: 'QSTN', intro: "Chapter 4 · Champaign · Summer 2025. A practicum with a startup: analytics that moved sign-ups, engagement and retention before launch.", cards: ['qstn'] },
  dwyer: { n: 5, icon: '🏢', title: 'DwyerOmega', intro: "Chapter 5 · Austin, TX · Sep 2025 – now. Joined DwyerOmega's Commercial Excellence team, then the AI team. The next three stops show what I built here.", cards: ['dwyer'] },
};
{ const foot = $('.rec-foot');
  for (const [id, c] of Object.entries(CHAPTERS)) { const sec = document.createElement('section'); sec.className = 'zone rec-hide'; sec.id = 'z-' + id;
    sec.innerHTML = `<div class="zhead"><span>${c.icon}</span><h2>${c.title}</h2></div><div class="zbody"><p class="zintro chapter-intro"></p><div class="chapter"></div><div class="chapter-more"><button class="btn btn-cream btn-sm" data-open="exp">💼 All experience</button><button class="btn btn-cream btn-sm" data-open="edu">🎓 All education</button><a class="btn btn-cream btn-sm" href="Saurabh_Ghumnar_Resume.pdf" download data-resume>📄 Resume</a></div></div>`;
    sec.querySelector('.chapter-intro').textContent = c.intro;
    for (const k of c.cards) { const src = $(`[data-k="${k}"]`); if (!src) continue; const a = document.createElement('article'); a.className = src.className; a.innerHTML = src.innerHTML; sec.querySelector('.chapter').appendChild(a); }
    foot.before(sec); } }

/* ---------- logos ---------- */
$$('.job-logo img').forEach(img => img.addEventListener('error', () => { img.parentElement.textContent = img.alt.slice(0, 2).toUpperCase(); }));

/* ---------- loot ---------- */
$$('[data-loot]').forEach(a => a.addEventListener('click', () => { S.loot++; persist(); gain('loot', 'Opened a loot item'); if (S.loot >= 3) unlock('loot_goblin'); }));

/* ---------- Reconcile Rush ---------- */
const cv = $('#gc'), cx = cv.getContext('2d'), ov = $('#gOv'), gScore = $('#gScore'), gTime = $('#gTime'), gBest = $('#gBest');
let best = store.get('best') || 0; gBest.textContent = best;
const G = { on: false, score: 0, t: 30, items: [], pops: [], px: 480, keys: {}, last: 0, spawn: 0, dif: 1 };
const W = cv.width, H = cv.height, PW = 150, PH = 26, PY = H - 52;
const rnd = (a, b) => a + Math.random() * (b - a);
const spawn = () => { const r = Math.random(), kind = r < .62 ? 'tied' : r < .9 ? 'untied' : 'budget'; G.items.push({ kind, x: rnd(50, W - 50), y: -30, v: rnd(2.4, 3.6) * G.dif, rot: rnd(-.3, .3), w: kind === 'budget' ? 100 : kind === 'tied' ? 74 : 44, h: kind === 'budget' ? 30 : kind === 'tied' ? 38 : 44, n: kind === 'tied' ? (1000 + Math.floor(Math.random() * 8999)).toLocaleString() : kind === 'untied' ? '?' : 'BUDGET' }); };
const pop = (x, y, txt, col) => G.pops.push({ x, y, txt, col, life: 1 });
const pointer = e => { const r = cv.getBoundingClientRect(), x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left; G.px = Math.max(PW / 2, Math.min(W - PW / 2, x / r.width * W)); };
cv.addEventListener('mousemove', pointer); cv.addEventListener('touchmove', e => { pointer(e); e.preventDefault(); }, { passive: false }); cv.addEventListener('touchstart', pointer, { passive: true });
addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { G.keys[e.key] = true; if (G.on) e.preventDefault(); } });
addEventListener('keyup', e => { G.keys[e.key] = false; });
const rr = (x, y, w, h, r) => { cx.beginPath(); cx.roundRect(x, y, w, h, r); };
const COLS = { tied: '#3ddc84', untied: '#ff6b6b', budget: '#ffd23f' };
const draw = () => {
  const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8fe0ff'); g.addColorStop(1, '#e6f9ff'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  cx.fillStyle = '#ffffffaa'; for (const [x, y, s] of [[120, 70, 1], [520, 50, 1.3], [820, 110, .9]]) { cx.beginPath(); cx.arc(x, y, 26 * s, 0, 7); cx.arc(x + 30 * s, y - 10 * s, 32 * s, 0, 7); cx.arc(x + 64 * s, y, 24 * s, 0, 7); cx.fill(); }
  cx.fillStyle = '#7fd36a'; cx.fillRect(0, H - 18, W, 18); cx.fillStyle = '#6bc25a'; for (let x = 0; x < W; x += 28) cx.fillRect(x, H - 18, 14, 18);
  cx.lineWidth = 4; cx.strokeStyle = '#1d2340';
  G.items.forEach(it => { cx.save(); cx.translate(it.x, it.y); cx.rotate(it.rot); cx.fillStyle = COLS[it.kind];
    if (it.kind === 'untied') { cx.beginPath(); cx.arc(0, 0, it.w / 2, 0, 7); } else rr(-it.w / 2, -it.h / 2, it.w, it.h, 10);
    cx.fill(); cx.stroke(); cx.fillStyle = '#1d2340'; cx.font = (it.kind === 'untied' ? '28px' : '18px') + ' "Lilita One"'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(it.n, 0, 2); cx.restore(); });
  cx.fillStyle = '#fffaf0'; rr(G.px - PW / 2, PY, PW, PH, 13); cx.fill(); cx.stroke(); cx.fillStyle = '#4cc9f0'; rr(G.px - PW / 2 + 8, PY + PH - 9, PW - 16, 5, 3); cx.fill();
  cx.fillStyle = '#1d2340'; cx.font = '17px "Lilita One"'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('POWER BI', G.px, PY + PH / 2 - 1);
  G.pops.forEach(p => { cx.globalAlpha = Math.max(0, p.life); cx.fillStyle = p.col; cx.strokeStyle = '#1d2340'; cx.lineWidth = 5; cx.font = '26px "Lilita One"'; cx.strokeText(p.txt, p.x, p.y); cx.fillText(p.txt, p.x, p.y); cx.globalAlpha = 1; cx.lineWidth = 4; });
};
const step = ts => { if (!G.on) return; const dt = Math.min(40, ts - G.last) / 16.67; G.last = ts;
  if (G.keys.ArrowLeft) G.px = Math.max(PW / 2, G.px - 11 * dt); if (G.keys.ArrowRight) G.px = Math.min(W - PW / 2, G.px + 11 * dt);
  G.spawn -= dt; if (G.spawn <= 0) { spawn(); G.spawn = Math.max(13, 32 - (30 - G.t) * .7); }
  G.items.forEach(it => { it.y += it.v * dt; it.rot += .01 * dt; });
  G.items = G.items.filter(it => { if (it.y > H + 40) return false; const hit = it.y + it.h / 2 >= PY && it.y - it.h / 2 <= PY + PH && Math.abs(it.x - G.px) < PW / 2 + it.w / 2 - 10; if (!hit) return true;
    if (it.kind === 'tied') { G.score += 10; pop(it.x, PY - 20, '+10', COLS.tied); sfx.click(); } else if (it.kind === 'budget') { G.score += 30; pop(it.x, PY - 20, '+30', COLS.budget); sfx.coin(); } else { G.score = Math.max(0, G.score - 15); pop(it.x, PY - 20, '−15 untied', COLS.untied); sfx.hit(); }
    gScore.textContent = G.score; return false; });
  G.pops.forEach(p => { p.y -= 1.3 * dt; p.life -= .022 * dt; }); G.pops = G.pops.filter(p => p.life > 0);
  draw(); requestAnimationFrame(step); };
const endGame = () => { G.on = false; clearInterval(G.timer); ov.classList.remove('off'); const s = G.score; if (s > best) { best = s; store.set('best', best); gBest.textContent = best; }
  $('#gTitle').textContent = s >= 1000 ? 'Perfect reconciliation!' : s >= 500 ? 'Reconciled!' : 'Run complete'; $('#gMsg').textContent = `Score ${s}. ${s >= 500 ? 'Achievement unlocked.' : 'Score 500 to unlock an achievement.'} Best ${best}.`; $('#gStart').textContent = 'Play again';
  gain('arcade', 'Finished a round of Reconcile Rush'); if (s >= 500) unlock('reconciled'); if (s >= 1000) unlock('high_score'); s >= 500 ? sfx.win() : sfx.lose(); };
const stopGame = () => { if (G.on) { G.on = false; clearInterval(G.timer); ov.classList.remove('off'); } };
$('#gStart').addEventListener('click', () => { Object.assign(G, { on: true, score: 0, t: 30, items: [], pops: [], spawn: 0, dif: 1 }); gScore.textContent = 0; gTime.textContent = 30; ov.classList.add('off'); G.last = performance.now(); requestAnimationFrame(step); clearInterval(G.timer); G.timer = setInterval(() => { G.t--; gTime.textContent = G.t; G.dif = 1 + (30 - G.t) / 24; if (G.t <= 0) endGame(); }, 1000); });
document.fonts.ready.then(draw);

/* ---------- contact form ---------- */
const form = $('#contactForm'), status = $('#formStatus');
form.addEventListener('submit', async e => { e.preventDefault(); status.className = 'status'; status.textContent = 'Sending invite…';
  try { const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } }); if (!res.ok) throw 0; form.reset(); status.className = 'status ok'; status.textContent = 'Invite sent. I reply within a day.'; unlock('recruiter'); sfx.win(); }
  catch { status.className = 'status err'; status.textContent = 'Could not send. Email saurabhghumnar@gmail.com directly.'; } });
$('#yr').textContent = new Date().getFullYear();

/* ---------- konami ---------- */
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']; let kp = 0;
addEventListener('keydown', e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k === KONAMI[kp]) { if (++kp === KONAMI.length) { kp = 0; unlock('god_mode'); toast('God mode', '30 lives. Also, hire this person.', '🔑'); } } else kp = k === KONAMI[0] ? 1 : 0; });

/* ============================================================
   GAME SHELL
   ============================================================ */
let world = null, ZONES = [], started = false, openId = null, nearZone = null;
const title = $('#title'), hudEl = $('#hud'), panel = $('#panel'), mapPanel = $('#mapPanel'), rec = $('#rec');

/* ---------- panels: content sections move into the zone panel and back ---------- */
function openZone(id) {
  const z = ZONES.find(q => q.id === id) || PANELS[id] || { name: '', kick: '', icon: '', color: '#4cc9f0' };
  if (openId) closeZone(true);
  const sec = $('#z-' + id); if (!sec) return;
  $('#panelBody').appendChild(sec.querySelector('.zbody'));
  $('#panelTitle').textContent = z.name; $('#panelKick').textContent = z.kick; $('#panelIco').textContent = z.icon;
  $('.panel', panel).style.setProperty('--zc', z.color);
  panel.hidden = false; openId = id; if (world) world.paused = true; $('#panelBody').scrollTop = 0; sfx.open();
  $('#panelClose').focus({ preventScroll: true });
  visit(id);
  if (id === 'hq') fillStats();
  if (id === 'resume') { const f = $('#resumeFrame'); if (!f.getAttribute('src') && innerWidth > 760) f.src = 'Saurabh_Ghumnar_Resume.pdf#view=FitH'; }
  if ((S.zones.has('exp') && S.zones.has('edu')) || CHAPTER_IDS.every(c => S.zones.has(c))) unlock('background');
  const si = ZONE_IDS.indexOf(id), pf = $('#panelF'); pf.hidden = si < 0;
  if (si >= 0) { const nx = ZONES[si + 1]; $('#panelStep').textContent = `Stop ${si + 1} of ${ZONE_IDS.length}`; const b = $('#nextStopBtn'); b.dataset.go = nx ? nx.id : ZONE_IDS[0]; b.textContent = nx ? `Next stop: ${si + 2} · ${nx.name} ▶` : 'Back to the start ↺'; }
  if (id === 'quests') unlock('quest_accepted');
  if (id === 'lab') unlock('lab_access');
}
function closeZone(silent) {
  if (!openId) return; stopGame(); autoRun = false;
  const sec = $('#z-' + openId), body = $('#panelBody .zbody'); if (body) sec.appendChild(body);
  panel.hidden = true; openId = null; if (world && rec.hidden && mapPanel.hidden) world.paused = false; if (!silent) sfx.close();
}
$('#panelClose').addEventListener('click', () => closeZone());
panel.addEventListener('pointerdown', e => { if (e.target === panel) closeZone(); });

const PANELS = { resume: { name: 'Resume', kick: 'Quick access', icon: '📄', color: '#ffd23f' }, exp: { name: 'Experience', kick: 'All roles · most recent first', icon: '💼', color: '#4cc9f0' }, edu: { name: 'Education', kick: 'Degrees & certifications', icon: '🎓', color: '#5b8cff' } };
function visit(id) {
  if ((id === 'exp' || id === 'edu') && !S.zones.has(id)) { S.zones.add(id); persist(); }
  if (!ZONE_IDS.includes(id) || S.zones.has(id)) return; S.zones.add(id); persist(); hud(); renderQuest(); world?.markVisited(id);
  const z = ZONES.find(q => q.id === id); toast(`+3% · Stop ${ZONE_IDS.indexOf(id) + 1} of ${ZONE_IDS.length}`, z ? z.name : id, z?.icon || '🧭', 'xp');
  if (zonesSeen() >= ZONE_IDS.length) unlock('explorer');
  updateNext();
}

/* ---------- route tracker + next stop ---------- */
const nextId = () => ZONE_IDS.find(id => !S.zones.has(id)) || null;
function updateNext() { const id = nextId(); world?.setNext(id); const z = ZONES.find(q => q.id === id), p = $('#nextPill');
  if (z) { p.hidden = false; p.innerHTML = `<small>Next stop</small><b>${z.n} · ${z.icon} ${z.name}</b><em>▶</em>`; p.dataset.go = id; } else p.hidden = true; renderQuest(); }
$('#nextPill').addEventListener('click', e => travel(e.currentTarget.dataset.go));
$('#nextStopBtn').addEventListener('click', e => travel(e.currentTarget.dataset.go));
function renderQuest() {
  const nx = nextId();
  $('#questList').innerHTML = ZONES.map(z => `<li class="${S.zones.has(z.id) ? 'done' : ''} ${z.id === nx ? 'next' : ''}" data-id="${z.id}"><span class="qn">${z.n}</span><span class="qt">${z.icon} ${z.name}</span><em>${z.year}</em></li>`).join('');
  $('#zoneCount').textContent = `${zonesSeen()}/${ZONE_IDS.length}`; $('#gemCount').textContent = `${S.gems.size}/12`;
}
$('#questList').addEventListener('click', e => { const li = e.target.closest('li'); if (li) travel(li.dataset.id); });
$('#questToggle').addEventListener('click', e => { const c = $('#questBox').classList.toggle('closed'); e.currentTarget.setAttribute('aria-expanded', !c); });

/* ---------- recruiter mode ---------- */
let recFrom = 'title';
function openRec() { if (openId) closeZone(true); mapPanel.hidden = true; recFrom = started ? 'game' : 'title'; $('#recPlay').textContent = started ? '▶ Back to the game' : (world ? '▶ Play the game' : '⬆ Top'); rec.hidden = false; rec.scrollTop = 0; if (world) world.paused = true; fillStats(); sfx.open(); }
function closeRec() { rec.hidden = true; if (world && !openId) world.paused = false; if (!started) title.hidden = false; }
$('#recBtnTitle').addEventListener('click', () => { title.hidden = true; openRec(); });
$('#recBtnHud').addEventListener('click', openRec);
$('#recPlay').addEventListener('click', () => { if (!world) { rec.scrollTop = 0; return; } closeRec(); if (!started) { title.hidden = true; play(); } });
$$('.rec-nav a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); $(a.getAttribute('href')).scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); }));

/* ---------- map + fast travel ---------- */
const mini = $('#minimap'), mctx = mini.getContext('2d'), big = $('#bigmap'), bctx = big.getContext('2d');
function drawMap(ctx, size, opts = {}) {
  ctx.clearRect(0, 0, size, size); ctx.drawImage(world.mapImg, 0, 0, size, size);
  const s = size / 320;
  for (const g of world.gems) if (!g.taken) { const [x, y] = world.toMap(g.x, g.z, size); ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#4cc9f0'; ctx.strokeStyle = '#1d2340'; ctx.lineWidth = 1.5 * s; ctx.fillRect(-3.5 * s, -3.5 * s, 7 * s, 7 * s); ctx.strokeRect(-3.5 * s, -3.5 * s, 7 * s, 7 * s); ctx.restore(); }
  if (!opts.noZones) for (const z of ZONES) { const [x, y] = world.toMap(z.pos[0], z.pos[1], size); ctx.beginPath(); ctx.arc(x, y, 9 * s, 0, 7); ctx.fillStyle = z.color; ctx.fill(); ctx.lineWidth = 3 * s; ctx.strokeStyle = '#1d2340'; ctx.stroke(); ctx.fillStyle = '#1d2340'; ctx.font = `900 ${10 * s}px Nunito`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(S.zones.has(z.id) ? '✔' : z.n, x, y + .5); if (z.id === nextId()) { ctx.beginPath(); ctx.arc(x, y, (13 + Math.sin(performance.now() / 200) * 2) * s, 0, 7); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * s; ctx.stroke(); } }
  const p = world.player, [px, py] = world.toMap(p.x, p.z, size);
  ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI - p.head); ctx.beginPath(); ctx.moveTo(0, -12 * s); ctx.lineTo(8 * s, 9 * s); ctx.lineTo(0, 4 * s); ctx.lineTo(-8 * s, 9 * s); ctx.closePath(); ctx.fillStyle = '#ff6b6b'; ctx.fill(); ctx.lineWidth = 3 * s; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore();
}
function openMap() { if (!world || !started) return; if (openId) closeZone(true); mapPanel.hidden = false; world.paused = true; drawMap(bctx, 640, { noZones: true }); sfx.open();
  $('#bigmapPins').innerHTML = ZONES.map(z => { const [x, y] = world.toMap(z.pos[0], z.pos[1], 100); return `<button class="pin" style="left:${x}%;top:${y}%;--zc:${z.color}" data-id="${z.id}" title="${z.n}. ${z.name}">${z.n}</button>`; }).join('');
  $('#travelList').innerHTML = ZONES.map(z => `<button data-id="${z.id}" style="--zc:${z.color}"><span class="ti">${z.n}</span><span><b>${z.icon} ${z.name}</b><small>${z.kick}</small></span>${S.zones.has(z.id) ? '<span class="ok">✔</span>' : ''}</button>`).join(''); }
const closeMap = () => { mapPanel.hidden = true; if (world && !openId && rec.hidden) world.paused = false; };
$('#mapBtn').addEventListener('click', openMap); $('#mapClose').addEventListener('click', closeMap);
mapPanel.addEventListener('pointerdown', e => { if (e.target === mapPanel) closeMap(); });
mapPanel.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) travel(b.dataset.id); });
async function travel(id) { if (!world) return; const f = $('#fade'); f.classList.add('on'); tone(300, .35, 'sine', .05, 900); await wait(320); world.teleport(id); closeMap(); if (openId) closeZone(true); world.paused = false; await wait(120); f.classList.remove('on'); }
$('#trophyBtn').addEventListener('click', () => openZone('trophies'));
/* quick access: [data-open] buttons open a panel from anywhere; in recruiter mode they scroll instead */
document.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (!b) return; const id = b.dataset.open;
  if (!rec.hidden) { const t = id === 'resume' ? $('.rec-hero') : $('#z-' + id); t?.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); return; }
  openZone(id); });

/* ---------- prompt / interact ---------- */
const prompt = $('#prompt'), actBtn = $('#actBtn');
function setNear(z) { nearZone = z; if (z) { $('#promptName').textContent = z.name; prompt.hidden = false; actBtn.hidden = false; actBtn.textContent = z.icon + ' Enter'; tone(880, .06, 'sine', .03); } else { prompt.hidden = true; actBtn.hidden = true; } }
const interact = () => { if (nearZone && !openId && mapPanel.hidden && rec.hidden && started) openZone(nearZone.id); };
prompt.addEventListener('click', interact); actBtn.addEventListener('click', interact);
$('#jumpBtn').addEventListener('pointerdown', e => { e.preventDefault(); world?.jump(); });

/* ---------- keyboard ---------- */
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'Escape') { if (openId) closeZone(); else if (!mapPanel.hidden) closeMap(); else if (!rec.hidden && (started || world)) closeRec(); return; }
  if (!title.hidden && (e.key === 'Enter') && world && !started) { e.preventDefault(); play(); return; }
  if (openId === 'boss' && /^[1-6]$/.test(e.key)) { useMove(moves[+e.key - 1]); return; }
  if (!started || openId || !rec.hidden) return;
  if (e.code === 'KeyE' || e.key === 'Enter') { interact(); }
  else if (e.code === 'KeyM') { mapPanel.hidden ? openMap() : closeMap(); }
  else if (e.code === 'KeyR' && mapPanel.hidden) { openRec(); }
});

/* ---------- boot ---------- */
const TIPS = ['Tip: every number on this island ties back to the model.', 'Tip: 12 data gems are hidden around the island.', 'Tip: in a hurry? Recruiter mode is one page.', 'Tip: the boss has 72 hours of HP.'];
$('#loadTip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
const setLoad = p => { $('#loadBar').style.width = Math.round(p * 100) + '%'; };
const hasWebGL = (() => { try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl'); } catch { return false; } })();

function play() {
  if (started || !world) return; started = true; title.classList.add('out'); setTimeout(() => { title.hidden = true; title.classList.remove('out'); }, 500);
  sfx.coin(); world.start();
  world.onPlay = () => { hudEl.hidden = false; world.onPlayHooks?.(); unlock('new_game'); updateNext(); setTimeout(() => $('#help').classList.add('fade'), 9000); setTimeout(() => toast('Follow the road', 'Your career in order, stop by stop. Recruiter? Resume, Experience and Education are in the top bar.', '🛣️'), 1600); };
}
$('#playBtn').addEventListener('click', play);

async function boot() {
  setLoad(.05);
  try { await Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('800 16px Nunito')]); } catch { }
  if (!hasWebGL) { noWorld(); return; }
  try {
    const mod = await import('./world3d.js');
    ZONES = mod.ZONES;
    world = await mod.createWorld({ canvas: $('#world'), labelsEl: $('#labels'), onProgress: setLoad, takenGems: S.gems, joy: TOUCH ? { el: $('#joy'), knob: $('#joyKnob') } : null,
      onNear: setNear,
      onGem: id => { S.gems.add(id); persist(); hud(); renderQuest(); sfx.gem(); toast(`+2% · Data gem ${S.gems.size}/12`, S.gems.size === 12 ? 'All gems collected!' : 'Every number ties out.', '💎', 'gem'); if (S.gems.size >= 12) unlock('gem_hunter'); } });
  } catch (err) { console.error(err); noWorld(); return; }
  world.onJump = sfx.jump;
  const setLabelTop = () => { const q = $('#quick'); if (q && !hudEl.hidden) world.labelTop = q.getBoundingClientRect().bottom + 46; };
  addEventListener('resize', setLabelTop); world.onPlayHooks = setLabelTop;
  ZONES.forEach(z => { if (S.zones.has(z.id)) world.markVisited(z.id); });
  if (S.boss) world.setBossDown(true);
  updateNext();
  const av = world.portrait(256); $('#hudAv').src = av; $('#hqAv').src = av; $('#recAv').src = av;
  let acc = 0; world.onFrame = dt => { acc += dt; if (acc > .066 && started) { acc = 0; drawMap(mctx, 320); } };
  $('#loader').classList.add('off'); document.body.classList.remove('is-loading');
  title.hidden = false;
  if (location.hash === '#recruiter') { title.hidden = true; openRec(); }
}
function noWorld() {
  $('#loader').classList.add('off'); document.body.classList.remove('is-loading');
  $('#playBtn').hidden = true; $('#noWebgl').hidden = false; title.hidden = false; title.style.background = 'linear-gradient(#4cc9f0,#bfe9ff)';
  ['#hudAv', '#hqAv', '#recAv'].forEach(s => $(s).src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#8fdcff"/><circle cx="32" cy="26" r="13" fill="#f1c9a5"/><path d="M19 24a13 13 0 0 1 26 0c-5-4-21-4-26 0z" fill="#2a1d3a"/><rect x="16" y="42" width="32" height="22" rx="12" fill="#4cc9f0"/></svg>'));
}
boot();
