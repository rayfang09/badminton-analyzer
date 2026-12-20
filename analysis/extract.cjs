const fs = require("fs"),
  { spawn } = require("child_process");
const [file, start, end] = process.argv.slice(2),
  w = 854,
  h = 480,
  N = w * h;
const proc = spawn(
  process.env.FFMPEG || "node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe",
  [
    "-v",
    "error",
    "-threads",
    "3",
    "-ss",
    start,
    "-i",
    file,
    "-t",
    String(end - start),
    "-map",
    "0:v:0",
    "-an",
    "-pix_fmt",
    "yuv420p",
    "-f",
    "rawvideo",
    "-",
  ],
);
proc.stderr.pipe(process.stderr);
let n = 0,
  buf = Buffer.alloc(N * 1.5),
  used = 0,
  queue = [],
  out = fs.createWriteStream(start + ".jsonl");
function frame(a) {
  queue.push(a);
  if (queue.length === 5) {
    const [before, , b, , after] = queue;
    queue.shift();
    let f = n + start * 30 - 2,
      red = 0,
      lines = 0,
      bright = 0,
      board = 0;
    for (let y = 300; y < 420; y += 6)
      for (let x = 285; x < 565; x += 6) {
        let i = y * w + x;
        if (b[N * 1.25 + (y >> 1) * 427 + (x >> 1)] > 175) red++;
        if (b[i] > 195) bright++;
      }
    for (let y = 24; y < 60; y += 2)
      for (let x = 95; x < 132; x += 2) board += b[y * w + x] > 180;
    let pts = [];
    if (red > 600 && board > 150) {
      for (let y = 0; y < 480; y += 2) if (b[y * w + 430] > 190) lines++;
      for (let y = 12; y < 449; y++) {
        const stop = y * w + 742;
        for (let i = y * w + (y < 69 ? 213 : 130); i < stop; i++) {
          let v = b[i];
          if (
            v < 118 ||
            v - before[i] < 26 ||
            v - after[i] < 26 ||
            v < b[i - 1] ||
            v <= b[i + 1] ||
            v < b[i - w] ||
            v <= b[i + w]
          )
            continue;
          const d1 = v - Math.max(b[i - 5], b[i + 5]),
            d2 = v - Math.max(b[i - 5 * w], b[i + 5 * w]),
            d3 = v - Math.max(b[i - 4 * w - 4], b[i + 4 * w + 4]),
            d4 = v - Math.max(b[i - 4 * w + 4], b[i + 4 * w - 4]);
          if ((d1 > 26) + (d2 > 26) + (d3 > 26) + (d4 > 26) < 3) continue;
          let count = 0,
            motion = 0,
            quality = 0;
          for (let r = -3; r <= 3; r++)
            for (let k = i + r * w - 3; k <= i + r * w + 3; k++) {
              const diff = b[k] - Math.max(before[k], after[k]);
              if (diff > 20 && b[k] > 105) {
                count++;
                quality += diff;
              }
            }
          if (count < 3 || count > 43) continue;
          for (let r = -12; r <= 12; r += 3)
            for (let k = i + r * w - 12; k <= i + r * w + 12; k += 3)
              motion += Math.abs(b[k] - before[k]) > 26;
          const q = Math.round(
            quality / count + (d1 + d2 + d3 + d4) / 7 - 2.2 * motion,
          );
          if (q > 8) pts.push([i % w, y, q, count]);
        }
      }
    }
    out.write(
      JSON.stringify([
        f,
        red,
        board,
        bright,
        pts.sort((a, b) => b[2] - a[2]).slice(0, 24),
      ]) + "\n",
    );
  }
  n++;
}
proc.stdout.on("data", (data) => {
  let j = 0;
  while (j < data.length) {
    let l = Math.min(data.length - j, buf.length - used);
    data.copy(buf, used, j, j + l);
    used += l;
    j += l;
    if (used === buf.length) {
      frame(buf);
      used = 0;
      buf = Buffer.allocUnsafe(N * 1.5);
    }
  }
});
proc.on("close", (code) => {
  out.end();
  if (code || n !== (end - start) * 30) process.exitCode = 1;
  console.log(start, n, code);
});
