# Two-pass shuttle review

For these two specific broadcast edits only. Use the untrimmed 854 × 480, 30 fps MP4s. The Finals clip lasts 65:30, the Shanghai clip 25:00. The cut lists, identifying scoreboard changes, camera transitions and selected manual corrections are specific to the files. The code does not automatically find all rallies in unrelated footage.

## Reproduce

Use an NVIDIA GPU and a local Python environment. Tested on Windows with Python 3.11, PyTorch 2.6.0 CUDA 12.4, numpy 2.2.6, opencv-python-headless 4.11.0.86 and scipy 1.17.1. The architecture follows [TrackNetV3](https://github.com/qaz812345/TrackNetV3). Supply [TrackNet_best.pt](https://huggingface.co/rahulanantharama/TrackNetV3-badminton/tree/main) in this directory as net.pt. The inference code checks its SHA-256 and uses weights-only loading. The repository does not distribute weights, videos or predictions.

Run from analysis/recheck in PowerShell, setting the two paths below. Use only old or only sh in both commands for a single recording.

    $env:OLD = 'D:/Video/Finals.mp4'
    $env:VID = 'D:/Video/Shanghai.mp4'
    python track.py old sh
    python report.py old sh

The reports folder contains portable HTML replay viewers and CSV tables. Choose the matching MP4 locally. To prelink a file for personal use, set LINK_LOCAL=1 before generating the reports. Prelinked HTML contains the local path and should stay private.

## How to interpret the audit

The old and sh text files list frame windows used for inference. The second pass flips the picture horizontally and shifts the eight-frame sequence boundaries by four frames. The two passes share model weights. Agreement within seven pixels is supporting evidence, not independent validation. The tracker prefers temporal continuity, removes isolated and stationary peaks and linearly interpolates gaps up to four frames with a displacement limit. Larger gaps are left blank. Coordinates are in source pixels from the upper left. Frames start at zero.

Review windows exclude most breaks, replays and camera changes. The denominator is limited to the selected first through last frame for each point. Missing activity before and after those windows cannot be counted by the gap log. A visible dot can still be incorrect. Positions and gaps are provided separately so that interpolations can be excluded.

Shot suggestions use changes in projected velocity and image geometry. Some contacts were adjusted from visual inspection, including Finals point 2 and the opening Shanghai rally. No stroke recognition model or ground truth labels were available. Opening fragments, uncertain strokes and excluded entries are kept separate from the seven labels. Projection can confuse clears with net lifts, flat drives with blocks and steep drops with smashes. The chart describes proposed labels only. Editing a label updates the current session. Use Export shot log to keep the edits. No speed or error statistics are derived from those proposals.
