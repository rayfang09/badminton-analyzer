// Coordinates are pixels in a uniformly scaled analysis frame. Time is media seconds.
const Engine = (() => {
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function speed(path, scale) {
    if (!scale || path.length < 2) return null;
    const first = path[0],
      last = path.find((p) => p.t - first.t >= 0.065) || path.at(-1);
    return last.t > first.t
      ? (3.6 * distance(first, last) * scale) / (last.t - first.t)
      : null;
  }
  function classify(path, scale) {
    const a = path[0],
      b = path.at(-1),
      d = distance(a, b) * scale;
    const vy = (b.y - a.y) * scale,
      rise = (a.y - Math.min(...path.map((p) => p.y))) * scale;
    // Calibrated side views only. A steep descent alone also fits a soft drop.
    const early = speed(path, scale);
    if (!early) return "Other";
    const descending = vy > d * 0.18 && rise < 0.6;
    if (descending && early > 85 && d >= 2) return "Smash";
    if (descending && early < 65 && d >= 3.2 && b.t - a.t >= 0.35)
      return "Drop shot";
    if (rise > 1.35 || vy < -1.25) return "Clear";
    if (d < 3.2) return "Net shot";
    if (Math.abs(vy) < 0.16 * d && rise < 0.7 && early >= 32) return "Drive";
    return "Other";
  }
  // Connected components of new bright, low-chroma pixels. Suppress stationary lines.
  function targets(data, previous, w, h) {
    const mask = new Uint8Array(w * h),
      found = [];
    for (let i = 0; i < mask.length; i++) {
      const k = i * 4,
        r = data[k],
        g = data[k + 1],
        b = data[k + 2];
      if (
        Math.min(r, g, b) > 149 &&
        Math.max(r, g, b) - Math.min(r, g, b) < 75 &&
        r + g + b - previous[k] - previous[k + 1] - previous[k + 2] > 125
      )
        mask[i] = 1;
    }
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue;
      const queue = [i];
      mask[i] = 0;
      let x = 0,
        y = 0;
      for (let j = 0; j < queue.length; j++) {
        const n = queue[j];
        x += n % w;
        y += Math.floor(n / w);
        for (const m of [n - w, n + w, n - 1, n + 1])
          if (mask[m] && Math.abs((m % w) - (n % w)) <= 1) {
            mask[m] = 0;
            queue.push(m);
          }
      }
      const size = queue.length;
      if (size >= 2 && size < 190)
        found.push({ x: x / size, y: y / size, size });
    }
    return found
      .sort((a, b) => Math.abs(a.size - 14) - Math.abs(b.size - 14))
      .slice(0, 24);
  }
  function tracker(scale, emit) {
    let tracks = [],
      lastEnd = -1;
    function finish(path) {
      if (
        path.length < 4 ||
        path[0].t < lastEnd - 0.04 ||
        distance(path[0], path.at(-1)) * scale < 0.7
      )
        return;
      const v = speed(path, scale);
      if (v < 5 || v > 550) return;
      emit({ path, type: classify(path, scale), auto: true, error: false });
      lastEnd = path.at(-1).t;
    }
    return function feed(points, t) {
      const used = new Set(),
        next = [];
      for (const path of tracks) {
        const a = path.at(-1),
          b = path.at(-2),
          dt = t - a.t;
        const factor = b ? dt / (a.t - b.t) : 0;
        const dx = b ? (a.x - b.x) * factor : 0,
          dy = b ? (a.y - b.y) * factor : 0;
        let best = null,
          cost = b
            ? 0.24 / scale + 0.47 * Math.hypot(dx, dy)
            : Math.min(6, dt * 150) / scale;
        for (const p of points) {
          if (used.has(p) || distance(p, a) < 1) continue;
          const c = Math.hypot(p.x - a.x - dx, p.y - a.y - dy);
          if (c < cost) {
            cost = c;
            best = p;
          }
        }
        if (best && dt <= 0.14 && dt > 0) {
          used.add(best);
          path.push({ ...best, t });
          next.push(path);
        } else if (!best && dt < 0.075) next.push(path);
        else finish(path);
      }
      for (const p of points) if (!used.has(p)) next.push([{ ...p, t }]);
      tracks = next.sort((a, b) => b.length - a.length).slice(0, 48);
    };
  }
  return { distance, speed, classify, targets, tracker };
})();
if (typeof module !== "undefined") module.exports = Engine;
