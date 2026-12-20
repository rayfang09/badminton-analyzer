// Reproduce the analysis of this specific BWF broadcast edit, not an arbitrary video.
const fs = require("node:fs"),
  path = require("node:path"),
  { spawnSync } = require("node:child_process");
const input = path.resolve(process.argv[2] || ""),
  dest = path.resolve(process.argv[3] || "match-results"),
  ffmpeg = process.env.FFMPEG || "ffmpeg";
if (!fs.statSync(input).isFile())
  throw Error("Pass the untrimmed 854x480 MP4 as argument one");
if (fs.existsSync(dest)) throw Error("Choose a new output directory");
fs.mkdirSync(dest, { recursive: true });
const cwd = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "shuttle-"));
process.env.DEST = dest + path.sep;
process.env.FFMPEG = ffmpeg;
function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd, stdio: "inherit" });
  if (r.error || r.status) throw r.error || Error(cmd + " failed");
}
function script(file, ...args) {
  run(process.execPath, [path.join(__dirname, file), ...args]);
}
try {
  fs.copyFileSync(
    path.join(__dirname, "viewer.html"),
    path.join(cwd, "viewer.html"),
  );
  for (const t of [613, 1250, 1887, 2524])
    script("extract.cjs", input, String(t), String(Math.min(t + 637, 3160)));
  run(ffmpeg, [
    "-loglevel",
    "error",
    "-ss",
    "613",
    "-i",
    input,
    "-t",
    "2547",
    "-map",
    "0:v:0",
    "-vf",
    "fps=5,scale=107:60",
    "-an",
    "-pix_fmt",
    "gray",
    "-f",
    "rawvideo",
    "scene.raw",
  ]);
  const b = fs.readFileSync(path.join(cwd, "scene.raw")),
    diff = [];
  for (let i = 0; i < b.length / 6420; i++) {
    let d = 0,
      n = 0;
    for (let y = 15; y < 59; y += 2)
      for (let x = 4; x < 103; x += 2) {
        const k = y * 107 + x;
        d += Math.abs(b[i * 6420 + k] - b[15 * 6420 + k]);
        n++;
      }
    diff.push(d / n);
  }
  fs.writeFileSync(path.join(cwd, "diff.json"), JSON.stringify(diff));
  script("paths.cjs");
  script("measure.cjs");
  script("build.cjs");
  console.log("Review files saved to", dest);
} finally {
  fs.rmSync(cwd, { recursive: true, force: true });
}
