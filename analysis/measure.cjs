const fs = require("fs");
const zones =
  `614-626 642-652 676-686 703-712 728-749 772-789 815-858 900-916 938-958 979-1011
1045-1053.5 1068-1078 1091-1106 1126-1150 1199-1206 1252-1258 1278-1284 1349-1361 1389-1406 1420-1437
1456-1474 1497-1503 1515-1561 1586-1606 1630-1657 1682-1688.4 1702-1713 1767-1783 1801-1810 1822-1839
1978-1985.6 1999-2009 2068-2075 2095-2110 2128-2140 2164-2180 2220-2253 2298-2309 2343-2350 2369-2379
2393-2420 2467-2482 2509-2540 2571-2581 2602-2608 2617-2640 2718-2724 2737-2748 2816-2821 2831-2836
2846-2862 2883-2891 2909-2926 2952-2962 2983-3009 3036-3043 3056-3057.95 3075-3088 3121-3132 3147-3158.4`
    .split(/\s+/)
    .map((s) => s.split("-").map(Number));
// Farhan running scores after each rally, transcribed from the broadcast scoreboard
const scores = [
  [1, 8, 11, 12, 14, 16, 20, 21, 22],
  [2, 8, 10, 14, 15, 21, 26, 28, 29],
].map((w) =>
  Array.from({ length: 30 }, (_, i) => w.filter((n) => n <= i + 1).length).join(
    "",
  ),
);
if (scores.some((s) => s.length !== 30))
  throw Error(scores.map((s) => s.length));
let all = JSON.parse(fs.readFileSync("all.json")),
  P = [];
for (let a of [613, 1250, 1887, 2524])
  for (let l of fs
    .readFileSync(a + ".jsonl", "utf8")
    .trim()
    .split("\n")) {
    const [f, , , , pts] = JSON.parse(l);
    P[f] = pts;
  }
const net = P.slice(91711, 91726).flatMap((a, i) => {
  const p = a.find(([x, y]) => x >= 405 && x <= 418 && y >= 215 && y < 252);
  return p ? [{ f: i + 91711, x: p[0], y: p[1], q: p[2] }] : [];
});
all.push({
  path: net,
  start: 91711,
  n: net.length,
  q: 110,
  travel: 37,
  minY: 217,
  maxY: 249,
});
let rows = [],
  coords = [],
  summary = [];
const fmt = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let id = 0;
const rallies = zones.map(([begin, end], j) => {
  let game = 1 + Math.floor(j / 30),
    no = (j % 30) + 1,
    s = scores[game - 1],
    far = +s[no - 1],
    ant = no - far,
    win = far > +(s[no - 2] || 0) ? "Farhan" : "Antonsen";
  let paths = [],
    last = 0;
  for (let a of all.filter(
    (p) => p.start >= begin * 30 && p.start < end * 30 && p.n >= 5,
  )) {
    let z = a.path.filter((p) => p.f / 30 < end && p.f > last);
    if (
      (a.start / 30 > 626 && a.start / 30 < 627) ||
      (a.start / 30 > 1656.45 && a.start / 30 < 1657) ||
      (a.start / 30 > 1597.6 && a.start / 30 < 1597.7)
    )
      continue;
    if (z.length < 5 || (a.q < 73 && a.n < 11)) continue;
    if (a.n < 8 && (a.q < 90 || a.travel < 60) && j !== 56) continue;
    if (a.minY > 266 || (a.maxY < 95 && a.q < 126)) continue;
    // Remove outlying end points picked up on players
    for (let k = 0; k < 2; k++) {
      while (z.length > 5) {
        let [a, b, c] = z,
          m = (a.f - b.f) / (b.f - c.f);
        if (
          dist(a, { x: b.x + m * (b.x - c.x), y: b.y + m * (b.y - c.y) }) <
          13 + 0.45 * dist(a, b)
        )
          break;
        z.shift();
      }
      z.reverse();
    }
    let path = [];
    for (let i = 0; i < z.length; i++) {
      let b = z[i],
        a = z[i - 1];
      if (i)
        for (let f = a.f + 1; f < b.f; f++) {
          let u = (f - a.f) / (b.f - a.f),
            x = a.x + (b.x - a.x) * u,
            y = a.y + (b.y - a.y) * u;
          let p = P[f]?.find(
            ([X, Y, Q]) => Q > 48 && Math.hypot(X - x, Y - y) < 6,
          );
          if (p) path.push({ f, x: p[0], y: p[1], q: p[2] });
        }
      path.push(b);
    }
    if (
      path.some(
        (p, k) => k && dist(p, path[k - 1]) / (p.f - path[k - 1].f) > 66,
      )
    )
      continue;
    let first = path[0],
      final = path.at(-1),
      span = final.f - first.f;
    let min = Math.min(...path.map((p) => p.y)),
      max = Math.max(...path.map((p) => p.y)),
      dx = Math.abs(first.x - final.x),
      dy = final.y - first.y;
    let q = Math.round(path.reduce((s, p) => s + p.q, 0) / path.length);
    let travel = path.slice(1).reduce((s, p, i) => s + dist(path[i], p), 0);
    if (
      j !== 56 &&
      (Math.hypot(dx, max - min) < 43 ||
        travel / span < 3.6 ||
        travel / span > 42 ||
        span < 5 ||
        travel > 2.5 * Math.hypot(dx, max - min))
    )
      continue;
    let kind = "Other";
    if (j === 56) kind = "Net area";
    else if (
      ![746.567, 1597.633, 1656.5, 2533.2, 2857.667, 2303.467, 2518.5].some(
        (t) => Math.abs(t - first.f / 30) < 0.03,
      ) &&
      first.y > 70 &&
      first.y < 190 &&
      first.y - min < 12 &&
      dy > 90 &&
      dy / span > 8 &&
      q >= 78
    )
      kind = "Smash candidate";
    else if (min < 123 && first.y - min > 35 && max - min > 90)
      kind = "High arc";
    else if (max - min < 62 && dx > 95) kind = "Flat crossing";
    else if (min >= 175 && max < 307 && dx < 100 && span >= 9)
      kind = "Net area";
    let tier =
      path.length >= 12 && q >= 100 && span <= path.length * 1.35
        ? "Stronger"
        : "Review";
    let pts = path.map((p) => [p.f, p.x, p.y]);
    id++;
    last = final.f;
    paths.push({ id, kind, tier, pts });
    rows.push([
      game,
      no,
      id,
      fmt(first.f / 30),
      (first.f / 30).toFixed(3),
      (final.f / 30).toFixed(3),
      kind,
      tier,
      pts.length,
      Math.round((30 * travel) / span),
    ]);
    coords.push(
      ...pts.map(([f, x, y]) => [game, no, id, f, (f / 30).toFixed(4), x, y]),
    );
  }
  summary.push([
    game,
    no,
    far,
    ant,
    win,
    fmt(begin),
    fmt(end),
    begin,
    end,
    paths.length,
    paths.reduce((n, p) => n + p.pts.length, 0),
  ]);
  return { game, no, far, ant, win, begin, end, paths };
});
const dir = process.env.DEST || "../outputs/";
function csv(name, h, rows) {
  fs.writeFileSync(
    dir + name + ".csv",
    h + "\n" + rows.map((r) => r.join(",")).join("\n") + "\n",
  );
}
csv(
  "Rallies",
  "game,point,Farhan,Antonsen,point_winner,review_from,review_to,from_s,to_s,segments,observed_positions",
  summary,
);
csv(
  "Flights",
  "game,point,segment,start_label,start_s,end_s,visual_pattern,evidence,observed_positions,mean_image_speed_px_per_s",
  rows,
);
csv(
  "Positions",
  "game,point,segment,frame_30fps,video_seconds,x_px,y_px",
  coords,
);
fs.writeFileSync("rallies.json", JSON.stringify(rallies));
console.log(
  summary.filter((r) => r[9] < 2),
  rows.length,
  coords.length,
  rows.filter((r) => r[7] == "Stronger").length,
);
console.log(
  rows
    .filter((r) => r[6] == "Smash candidate")
    .map((r) => r[4])
    .join(" "),
);
console.log(
  scores.map((s) =>
    s
      .split("")
      .map((v, i) => v + "-" + (i + 1 - v))
      .join(" "),
  ),
);
