# ShuttleScope · badminton-analyzer

A phone-friendly, browser-based badminton video review tool. Version 0.1.0 is an experimental side-view tracker. The opening rally is simulated and has no connection to your match.

## Start reviewing

Open web/index.html directly or serve web/ from an HTTPS static host for home-screen installation. No compilation, account in the app, or external vision API is needed. On iPhone use Safari → Share → Add to Home Screen. On Android use Chrome → Install app or Add to Home screen. An authenticated host may ask you to sign in separately.

1. Film from the side, keeping the camera still, court level and shuttle visible against a contrasting background. Prefer normal-speed, high-frame-rate MP4. Avoid camera pans and slow-motion exports.
2. Import a video. Tap Set scale and select two points of known separation near the shuttle's plane of motion. Enter meters and apply. The default 13.4 m assumes the two full-court baselines.
3. Scan match plays through the entire recording at 0.75×. Keep it visible and awake. The scan uses video timestamps. It can miss frames on slower phones. Cancel preserves earlier results.
4. Check the chart, replay the fastest estimated smash and review each shot. Correct labels, remove false detections, and tag mistakes manually. A mistake is an outcome, so it can overlap a shot type. Counts combine both sides.
5. For missed shots pause at contact, choose Mark shot, tap the shuttle, advance and tap again. The 33 ms step approximates one frame at 30 fps. Choose the type and save. Use several points for curved paths.
6. Export CSV before leaving or changing recordings. Video stays in browser memory, and the app does not persist session data. Each CSV row contains seconds, type, estimated km/h, mistake flag, source, and pipe-separated time/x/y samples in the analysis frame (long edge 800 px).

## What the numbers mean

web/engine.js extracts small newly bright, low-chroma pixel clusters, links them by predicted motion and splits tracks on gaps or sharp direction changes. Distance, rise, speed and angle suggest a type. The fastest smash is the maximum among current smash labels. Speed is 3.6 times projected displacement in meters divided by video seconds, from the first tracked point to the first sample at least 65 ms later or the last available point.

This is a 2D early-flight estimate. It cannot recover true 3D launch speed or reliably infer a fault. Foreshortening, changing depth, motion blur, white clothing, lights, occlusions, camera motion and dropped frames can all distort rankings or counts. Short fragments may be mistaken for net shots. Validate on annotated footage before relying on metrics.

## Development

Open this folder in VS Code. Run node --test with Node 20+ for deterministic geometry and pixel-tracking checks. The UI uses vanilla JavaScript, Canvas, HTML video, a web manifest and a service worker. When changing assets bump the cache name in web/sw.js. Only deploy web/. Keep private footage and CSV reports outside source control.

## Broadcast review

The separate [offline match analysis](analysis/) reproduces the Farhan–Antonsen case study from the original local MP4. It uses match-specific camera and timing annotations. It does not modify the live browser scanner.

## Two-pass tracking audit

See [the two-match review](analysis/recheck/) for the GPU-based offline workflow and editable replay reports. The independent browser scanner has eight selectable shot types plus Other. It suggests Smash, Drop shot, Drive, Clear or Net shot from calibrated side views. Defend, Net lift and Net kill require manual selection in that scanner. The match-specific speed comparison lives in the offline reports.
