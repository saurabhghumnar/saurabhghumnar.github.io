# saurabhghumnar.github.io — Island edition (v4)

My portfolio as a playable 3D game: explore a low-poly island where every building is a section of my resume. In a hurry? **Recruiter mode** shows everything on one page.

## Play
- **Move:** WASD / arrow keys (joystick on mobile) · **Sprint:** Shift · **Jump:** Space
- **Enter a zone:** E (or tap *Enter*) · **Map / fast travel:** M · **Recruiter mode:** R · **Close:** Esc
- Drag to look around, scroll to zoom. 12 data gems sit on the road between stops; 15 achievements to unlock.
- Direct link to the one-page view: `/#recruiter`

## The route
One road across the island, in career order. A beacon marks the next stop and an arrow on the ground points along the road.

| # | Stop | What's inside |
|---|---|---|
| 1 | About me | Intro, stats |
| 2 | B.E. · Pune (2017) | Computer engineering, SPPU |
| 3 | Persistent Systems (2021) | Software engineer → data analyst → senior analyst |
| 4 | M.S. · UIUC (2024) | Business data analytics, 4.0; course assistant |
| 5 | QSTN (2025) | Data analyst practicum |
| 6 | DwyerOmega (2025) | Current role |
| 7 | Power BI reports | The eight-report suite |
| 8 | Automation | Month-end automation boss fight |
| 9 | AI projects | AI team work: Quote Follow-Up Agent, MBR AI automation… |
| 10 | Skills | Skill tree |
| 11 | Projects | Loot vault |
| 12 | Arcade | Reconcile Rush |
| 13 | Trophies | Achievements |
| 14 | Contact | Campfire finale: links and contact form |

City gates mark each chapter: Pune · 2017, Champaign · 2024, Austin · 2025, AI team · now.
The top **Recruiters** bar opens Resume, Experience, Education, Skills and Contact from anywhere.

## Tech
Static site, no build step. Three.js (tree-shaken, vendored in `assets/js/vendor/`), plain ES modules, CSS. Every model on the island is built in code from primitives. All content lives once in `index.html`; zone panels and recruiter mode share it. Progress is saved in `localStorage`. Falls back to recruiter mode when WebGL isn't available.

```
index.html               content + UI shell
assets/css/world.css     game UI styles
assets/js/main.js        HUD, panels, achievements, mini-games
assets/js/world3d.js     3D island, character, landmarks
assets/js/vendor/        three.min.js
```

Run locally: `python3 -m http.server` then open http://localhost:8000 (ES modules don't load from `file://`).
