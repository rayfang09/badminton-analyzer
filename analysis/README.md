# Farhan vs Antonsen · match review

This is a case study for the 65:30, 854 × 480, 30 fps BWF TV broadcast (YouTube ID ugCJYEHd4JQ). Supply your own untrimmed MP4. Other edits or matches will produce invalid results. Use Node 20+ and FFmpeg on PATH, or set FFMPEG to the executable path.

From the repository root run

    node analysis/analyze.cjs "path/to/match.mp4"

Open match-results/Match-review.html and choose that same file for playback. The report also has a schematic mode. No footage is bundled or sent to a server. An optional second argument selects a new output folder. FFmpeg and the script use temporary disk space for downscaled frames and motion candidates.

## Method

1. Decode video only from 10:13 to 52:40. Compare luminance changes two frames before and after each frame. Prefer small, isolated, locally bright peaks. Chunk boundaries omit two frames on either side.
2. Gate candidates by the red floor, light scoreboard and similarity to a downscaled reference view. Link peaks into tracks by projecting motion over short gaps. Reject many slow or irregular tracks and resolve overlapping candidates.
3. Apply the 60 manually reviewed point windows and scoreboard annotations in measure.cjs. This step includes broadcast-specific exclusions and a near-net recovery at 50:57. A few individual patterns were adjusted after checking frame samples. Breaks and reviews are largely outside the windows. Some serves, alternate views, early or late shots may be missing.
4. Export Rallies.csv (score after each point and approximate playback windows), Flights.csv (one row per partial segment) and Positions.csv (observed pixels). Frame numbers are zero-based in the full recording. The origin is top left. Positive x points right, positive y points down. Use frame/30 for seconds. The segment ID joins the latter two files. Numeric seconds take precedence over rounded or truncated display labels.

## Interpretation

The viewer draws lines between detections, including short gaps. Stronger tracks have at least 12 observations, mean contrast score at least 100 and a frame span no greater than 1.35 times their sample count. This is a visibility heuristic. Repeated source frames, clothing, court markings, fast motion and edits can cause omissions and false positives even within a strong segment.

High arcs can be lifts or clears. A flat crossing could be a drive. A net-area fragment could be part of a longer shot. The smash shortlist favors steep descending tracks from the far court. It undercounts near-side attacks. Segment counts are unsuitable for player comparisons. No automated fault attribution is attempted. Mean pixel speed measures apparent path length divided by observed time and is affected by perspective, gaps and noise. It cannot identify the fastest physical smash.
