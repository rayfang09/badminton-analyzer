const $ = (id) => document.getElementById(id),
  video = document.querySelector("video"),
  canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d");
const types = [
    "Smash",
    "Drive",
    "Clear",
    "Net shot",
    "Drop shot",
    "Net lift",
    "Net kill",
    "Defend",
    "Other",
  ],
  colors = [
    "#c2fa69",
    "#88caff",
    "#bc9aff",
    "#65e2ce",
    "#f9c97a",
    "#77d3ee",
    "#ff9bbb",
    "#a2e8fb",
    "#b7bec5",
    "#ff907e",
  ];
const options = types.map((t) => "<option>" + t + "</option>").join("");
$("kind").innerHTML = options;
let raf;
let demo = true,
  playing = false,
  t = 0.12,
  scale = 0.02,
  mode = "",
  points = [],
  shots = [],
  source,
  dirty = false,
  previousTime = 0;
const clock = (s) => {
  const ticks = Math.round(100 * s);
  return (
    Math.floor(ticks / 6000) +
    ":" +
    ((ticks % 6000) / 100).toFixed(2).padStart(5, "0")
  );
};
const speed = (s) => Engine.speed(s.path, scale);
const start = (s) => s.path[0].t;
function sample() {
  let time = 0;
  for (const [i, type] of [
    "Smash",
    "Drive",
    "Clear",
    "Smash",
    "Drive",
    "Net shot",
    "Net shot",
    "Clear",
    "Drive",
    "Smash",
    "Drive",
    "Clear",
  ].entries()) {
    const duration = {
        Smash: i === 0 ? 0.19 : 0.26,
        Clear: 1.25,
        Drive: 0.56,
        "Net shot": 0.62,
      }[type],
      path = [];
    for (let j = 0; j <= 24; j++) {
      const u = j / 24,
        x = type === "Net shot" ? 315 + 170 * u : 110 + 580 * u;
      const y =
        type === "Clear"
          ? 270 - 220 * 4 * u * (1 - u)
          : type === "Smash"
            ? 85 + 220 * u
            : 260 - 75 * 4 * u * (1 - u);
      path.push({ t: time + duration * u, x: i % 2 ? 800 - x : x, y });
    }
    shots.push({ path, type, error: i === 6 || i === 11 });
    time += duration + 0.18;
  }
  $("seek").max = time;
}
function line(path, color, width = 2) {
  ctx.beginPath();
  for (const p of path) ctx.lineTo(p.x, p.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function court() {
  const g = ctx.createLinearGradient(0, 0, 0, 450);
  g.addColorStop(0, "#101f32");
  g.addColorStop(0.65, "#334a60");
  g.addColorStop(0.651, "#19383e");
  g.addColorStop(1, "#0e232d");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 800, 450);
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = "#12243766";
    ctx.fillRect(i * 100, 0, 5, 290);
    ctx.fillStyle = "#b8efff";
    ctx.shadowBlur = 24;
    ctx.shadowColor = "#94eaff";
    ctx.fillRect(i * 100 + 20, 15, 60, 4);
    ctx.shadowBlur = 0;
  }
  ctx.fillStyle = "#ffffff0c";
  ctx.font = "bold 110px system-ui";
  ctx.fillText("01", 555, 219);
  ctx.fillStyle = "#162b39";
  ctx.fillRect(0, 245, 800, 50);
  ctx.beginPath();
  ctx.moveTo(112, 300);
  ctx.lineTo(688, 300);
  ctx.lineTo(780, 425);
  ctx.lineTo(20, 425);
  ctx.closePath();
  ctx.fillStyle = "#217a70";
  ctx.fill();
  ctx.strokeStyle = "#d4ede1";
  ctx.stroke();
  for (const x of [146, 315, 485, 654])
    line(
      [
        { x, y: 300 },
        { x: 400 + (x - 400) * 1.32, y: 425 },
      ],
      "#c2e5d9",
    );
  for (const y of [312, 360, 407])
    line(
      [
        { x: 112 - (y - 300) * 0.736, y },
        { x: 688 + (y - 300) * 0.736, y },
      ],
      "#c2e5d9",
    );
  ctx.fillStyle = "#102635a0";
  ctx.fillRect(383, 193, 34, 109);
  for (let y = 194; y < 302; y += 6) ctx.fillRect(383, y, 34, 2);
  ctx.fillStyle = "#f6faff";
  ctx.fillRect(382, 190, 36, 5);
  ctx.fillRect(413, 190, 5, 235);
  ctx.fillRect(382, 190, 4, 110);
  ctx.fillStyle = "#111e28";
  ctx.fillRect(395, 417, 40, 10);
}
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (demo) court();
  const active = shots.find(
    (s) => start(s) <= t + 0.001 && s.path.at(-1).t + 0.15 >= t,
  );
  const unit = canvas.width / 800;
  if (active && mode !== "scale") {
    const path = active.path;
    if ($("trail").checked) {
      ctx.setLineDash([6 * unit, 6 * unit]);
      line(path, "#fff9", 2 * unit);
      ctx.setLineDash([]);
      line(
        path.filter((p) => p.t <= t),
        "#c2fa69",
        4 * unit,
      );
    }
    const p = path.filter((p) => p.t <= t + 0.001).at(-1) || path[0];
    if (demo || $("trail").checked) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9 * unit, 0, Math.PI * 2);
      ctx.fillStyle = "#c2fa69";
      ctx.shadowBlur = 15;
      ctx.shadowColor = "#c2fa69";
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "white";
      ctx.stroke();
    }
    if (demo) {
      ctx.fillStyle = "#11212d";
      ctx.fillRect(17, 35, 206, 35);
      ctx.fillStyle = "#c2fa69";
      ctx.font = "bold 16px system-ui";
      ctx.fillText(
        active.type.toUpperCase() +
          "   /   " +
          Math.round(speed(active)) +
          " km/h",
        31,
        58,
      );
    }
  }
  line(points, "#ffae6b", 3 * unit);
  for (const p of points) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6 * unit, 0, 7);
    ctx.fillStyle = "#ffae6b";
    ctx.fill();
  }
  $("seek").value = t;
  $("time").textContent = clock(t) + " / " + clock(+$("seek").max);
  $("play").textContent = playing ? "Ⅱ" : "▶";
}
function pause() {
  cancelAnimationFrame(raf);
  playing = false;
  video.pause();
  draw();
}
function seek(s) {
  pause();
  t = Math.min(+$("seek").max, Math.max(0, s));
  if (!demo) video.currentTime = t;
  draw();
}
function tick(now) {
  if (!playing) return;
  t = demo ? t + (now - previousTime) / 1000 : video.currentTime;
  previousTime = now;
  if (t >= +$("seek").max || video.ended) {
    pause();
    return;
  }
  draw();
  raf = requestAnimationFrame(tick);
}
$("play").onclick = () => {
  if (playing) return pause();
  if (t >= +$("seek").max - 0.001) seek(0);
  playing = true;
  previousTime = performance.now();
  if (!demo)
    video.play().catch(() => {
      pause();
      statusText("Playback failed. Try an H.264 MP4.");
    });
  raf = requestAnimationFrame(tick);
};
$("seek").oninput = (e) => seek(+e.target.value);
$("trail").onchange = draw;
$("help").onclick = () => document.querySelector("dialog").showModal();
function render() {
  shots.sort((a, b) => start(a) - start(b));
  const top = shots
    .filter((s) => s.type === "Smash" && speed(s))
    .sort((a, b) => speed(b) - speed(a))[0];
  $("speed").textContent = top ? Math.round(speed(top)) : "—";
  $("jump").textContent = top
    ? "▶  Replay at " + clock(start(top))
    : "No measured smashes";
  $("jump").disabled = !top || mode === "scan";
  $("jump").onclick = () => {
    seek(start(top));
    screen.scrollIntoView({ block: "center" });
    play.click();
  };
  $("total").textContent =
    shots.length + (shots.length === 1 ? " shot" : " shots");
  $("chart").replaceChildren();
  const rows = [...types, "Mistakes"].map((label, i) => ({
    label,
    n: shots.filter((s) => (label === "Mistakes" ? s.error : s.type === label))
      .length,
  }));
  const max = Math.max(1, ...rows.map((r) => r.n));
  rows.forEach(({ label, n }, i) => {
    if (label === "Other" && !n) return;
    $("chart").insertAdjacentHTML(
      "beforeend",
      '<div class="item"><div class="row">' +
        label +
        "<b>" +
        n +
        '</b></div><div class="meter"><div style="background:' +
        colors[i] +
        ";width:" +
        (100 * n) / max +
        '%"></div></div></div>',
    );
  });
  $("events").replaceChildren();
  for (const s of shots) {
    const row = document.createElement("div");
    row.className = "event";
    row.innerHTML =
      '<button class="stamp">' +
      clock(start(s)) +
      '</button><select aria-label="Shot type">' +
      options +
      "</select><strong>" +
      Math.round(speed(s)) +
      ' km/h</strong><label><input type="checkbox"> Mistake</label><button aria-label="Remove shot">×</button>';
    row.firstChild.onclick = () => {
      seek(start(s));
      screen.scrollIntoView({ block: "center" });
    };
    const select = row.querySelector("select"),
      box = row.querySelector("input");
    select.value = s.type;
    box.checked = s.error;
    select.onchange = () => {
      s.edited = true;
      s.type = select.value;
      dirty = true;
      render();
    };
    box.onchange = () => {
      s.error = box.checked;
      dirty = true;
      render();
    };
    row.lastChild.onclick = () => {
      shots.splice(shots.indexOf(s), 1);
      dirty = true;
      render();
    };
    $("events").append(row);
  }
  $("export").disabled = !shots.length;
  draw();
}
function statusText(s) {
  $("status").textContent = s;
}
function setMode(m = "") {
  pause();
  mode = m;
  points = [];
  $("measure").hidden = m !== "scale";
  $("mark").hidden = m !== "mark";
  $("cancel").hidden = !m;
  $("scan").disabled = $("manual").disabled = !!m || !scale;
  $("calibrate").disabled = !!m;
  for (const id of ["play", "seek", "importBtn", "jump"])
    $(id).disabled = m === "scan";
  $("events").inert = m === "scan";
  $("screen").style.cursor =
    m === "scale" || m === "mark" ? "crosshair" : "default";
  draw();
}
$("importBtn").onclick = () => {
  if (
    demo ||
    !dirty ||
    confirm("Replace this session? Export first to keep your results.")
  )
    $("file").click();
};
$("file").onchange = (e) => {
  const f = e.target.files[0];
  if (!f) return;
  pause();
  demo = false;
  shots = [];
  scale = null;
  dirty = false;
  t = 0;
  if (source) URL.revokeObjectURL(source);
  $("title").textContent = f.name;
  $("badge").textContent = "MATCH REVIEW";
  $("tools").hidden = true;
  video.src = source = URL.createObjectURL(f);
  e.target.value = "";
  setMode();
  render();
  statusText("Loading video…");
};
video.onerror = () =>
  statusText("Unable to read video. Try importing an H.264 MP4.");
video.onloadedmetadata = () => {
  if (!Number.isFinite(video.duration) || !video.videoWidth)
    return video.onerror();
  const ratio = video.videoWidth / video.videoHeight;
  canvas.width = Math.round(Math.min(800, 800 * ratio));
  canvas.height = Math.round(canvas.width / ratio);
  $("screen").style.maxWidth = ratio < 1 ? ratio * 540 + "px" : "none";
  $("seek").max = video.duration;
  $("tools").hidden = false;
  statusText("Set scale to enable automatic scanning and manual shots.");
  render();
};
$("calibrate").onclick = () => {
  setMode("scale");
  statusText(
    "Tap two points a known distance apart, then enter the distance and apply.",
  );
};
$("manual").onclick = () => {
  setMode("mark");
  statusText(
    "Tap the shuttle, advance to another frame and tap again. Add at least two points.",
  );
};
canvas.onclick = (e) => {
  if (!["scale", "mark"].includes(mode) || video.seeking) return;
  const r = canvas.getBoundingClientRect(),
    p = {
      x: ((e.clientX - r.left) * canvas.width) / r.width,
      y: ((e.clientY - r.top) * canvas.height) / r.height,
      t,
    };
  if (mode === "scale" && points.length === 2) points = [];
  if (mode === "mark") points = points.filter((a) => a.t < t - 0.001);
  points.push(p);
  draw();
};
$("apply").onclick = () => {
  const m = +$("meters").value;
  if (
    points.length !== 2 ||
    Engine.distance(...points) < 10 ||
    m <= 0 ||
    !Number.isFinite(m)
  )
    return statusText("Select two distinct points and a positive distance.");
  scale = m / Engine.distance(...points);
  for (const s of shots)
    if (s.auto && !s.edited) s.type = Engine.classify(s.path, scale);
  setMode();
  render();
  statusText("Scale set. Scan the full match or mark a shot manually.");
};
$("back").onclick = () => seek(t - 1 / 30);
$("next").onclick = () => seek(t + 1 / 30);
$("save").onclick = () => {
  if (points.length < 2)
    return statusText("Advance the video and tap the shuttle again.");
  shots.push({ path: points, type: $("kind").value, error: false });
  dirty = true;
  setMode();
  render();
  statusText("Shot added. Check the log below.");
};
let run = 0;
$("cancel").onclick = () => {
  run++;
  video.playbackRate = 1;
  setMode();
  render();
  statusText("Cancelled. Existing shots preserved.");
};
$("scan").onclick = async () => {
  if (
    shots.some((s) => s.auto) &&
    !confirm(
      "Replace previous automatic shots and their edits? Manual shots will stay.",
    )
  )
    return;
  setMode("scan");
  const id = ++run;
  const buffer = document.createElement("canvas"),
    w = (buffer.width = canvas.width),
    h = (buffer.height = canvas.height);
  const c = buffer.getContext("2d", { willReadFrequently: true }),
    results = [],
    feed = Engine.tracker(scale, (s) => results.push(s));
  let prev,
    last = -1;
  statusText("Scanning… Keep this tab in front.");
  video.currentTime = 0;
  video.playbackRate = 0.75;
  function end(error) {
    if (run !== id) return;
    run++;
    video.playbackRate = 1;
    setMode();
    if (!error) {
      shots = shots.filter((s) => !s.auto);
      const manual = shots.slice();
      shots.push(
        ...results.filter(
          (s) => !manual.some((a) => Math.abs(start(a) - start(s)) < 0.12),
        ),
      );
      dirty = true;
      seek(shots.length ? start(shots[0]) : 0);
    }
    render();
    statusText(
      error ||
        (shots.length
          ? "Scan complete. Review suggested shots and tag mistakes below."
          : "No tracks found. Try marking shots manually."),
    );
  }
  function frame(now, meta) {
    if (run !== id) return;
    if (video.ended) {
      feed([], Infinity);
      return end();
    }
    if (video.error || video.paused)
      return end("Scan interrupted. Please retry.");
    const time = meta ? meta.mediaTime : video.currentTime;
    if (time > last && video.readyState >= 2) {
      c.drawImage(video, 0, 0, w, h);
      const pixels = c.getImageData(0, 0, w, h).data;
      if (prev) feed(Engine.targets(pixels, prev, w, h), time);
      prev = pixels;
      last = t = time;
      draw();
      statusText(
        "Scanning " +
          Math.floor((t / video.duration) * 100) +
          "% · " +
          results.length +
          " candidate shots",
      );
    }
    schedule();
  }
  function schedule() {
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(frame);
    else requestAnimationFrame(frame);
  }
  video.onended = () => {
    if (run === id) {
      feed([], Infinity);
      end();
    }
  };
  try {
    await video.play();
    if (run === id) schedule();
  } catch {
    end("Could not play video. Try MP4.");
  }
};
$("export").onclick = () => {
  const csv = [
    "seconds,type,estimated_kmh,mistake,source,path_t_x_y",
    ...shots.map((s) =>
      [
        start(s).toFixed(3),
        s.type,
        speed(s).toFixed(2),
        +s.error,
        demo ? "sample" : s.auto ? "scan" : "manual",
        s.path
          .map((p) => [p.t, p.x, p.y].map((v) => v.toFixed(3)).join(" "))
          .join("|"),
      ].join(","),
    ),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv.join("\n")], { type: "text/csv" }),
  );
  a.download = demo ? "sample.csv" : "match.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};
sample();
render();
if ("serviceWorker" in navigator && location.protocol !== "file:")
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => statusText("Offline mode unavailable. Keep this page open."));
