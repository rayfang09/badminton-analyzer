const fs = require("fs"),
  d = JSON.parse(fs.readFileSync("diff.json"));
const P = [],
  raw = [],
  dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
for (let a of [613, 1250, 1887, 2524]) {
  for (let line of fs
    .readFileSync(a + ".jsonl", "utf8")
    .trim()
    .split("\n")) {
    let [f, r, b, l, pts] = JSON.parse(line);
    if (
      d[Math.floor((f - 18390) / 6)] > 18 ||
      b < 200 ||
      (f >= 1840 * 30 && f < 1960 * 30)
    )
      continue;
    let z = (P[f] = []);
    for (let [x, y, q, size] of pts) {
      if (
        x < 185 ||
        x > 692 ||
        q < 36 ||
        y > 426 ||
        size < 4 ||
        z.some((p) => Math.hypot(p.x - x, p.y - y) < 6)
      )
        continue;
      z.push({ x, y, q, f });
    }
  }
}
function extend(path) {
  let a = path.at(-1),
    b = path[0],
    vx = (a.x - b.x) / (a.f - b.f),
    vy = (a.y - b.y) / (a.f - b.f);
  while (path.length < 95) {
    let found = null,
      weight = 0;
    for (let t = 1; t <= 4; t++) {
      for (let p of P[a.f + t] || []) {
        const error = Math.hypot(
          p.x - a.x - vx * t,
          p.y - a.y - vy * t - 0.36 * t * t,
        );
        let limit = 3 + 1.35 * t + 0.32 * Math.hypot(vx, vy) * t;
        if (error > limit || dist(p, a) < 0.9) continue;
        let score =
          120 + Math.min(140, p.q) * 0.4 - 21 * t - (82 * error) / limit;
        if (score > weight) {
          found = p;
          weight = score;
        }
      }
    }
    if (!found) break;
    const c = path.at(-2),
      dt = found.f - c.f;
    vx = (found.x - c.x) / dt;
    vy = (found.y - c.y) / dt + 0.35 * dt;
    a = found;
    path.push(a);
  }
  return path;
}
for (let z of P)
  for (let a of z || []) {
    if (a.q < 58) continue;
    for (let t = 1; t <= 2; t++)
      for (let b of P[a.f + t] || []) {
        let len = dist(a, b) / t;
        if (len < 1.8 || len > 48) continue;
        let path = extend([a, b]),
          n = path.length,
          last = path.at(-1),
          span = last.f - a.f + 1;
        if (n < 5 || n / span < 0.5) continue;
        let q = path.reduce((s, p) => s + p.q, 0) / n;
        let travel = path.slice(1).reduce((s, p, i) => s + dist(p, path[i]), 0);
        let maxY = Math.max(...path.map((p) => p.y)),
          minY = Math.min(...path.map((p) => p.y));
        const width =
          Math.max(...path.map((p) => p.x)) - Math.min(...path.map((p) => p.x));
        if (
          Math.hypot(width, maxY - minY) < 32 ||
          travel / span < 3.3 ||
          q < 68 ||
          travel > 2.8 * Math.hypot(width, maxY - minY)
        )
          continue;
        if (maxY < 130 && q < 100) continue;
        if (minY > 305 && (q < 107 || travel / span < 6)) continue;
        raw.push({
          path,
          n,
          q,
          rank: n * (q + 40),
          start: a.f,
          end: last.f,
          minY,
          maxY,
          width,
          travel,
        });
      }
  }
let marks = new Set(),
  all = [];
for (let p of raw.sort((a, b) => b.rank - a.rank)) {
  if (p.path.filter((x) => marks.has(x.f)).length > 1) continue;
  for (let x of p.path) marks.add(x.f);
  all.push(p);
}
all.sort((a, b) => a.start - b.start);
fs.writeFileSync("all.json", JSON.stringify(all));
