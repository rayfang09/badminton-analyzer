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

Shot suggestions use changes in projected velocity and image geometry. Some contacts were adjusted from visual inspection, including Finals point 2 and the opening Shanghai rally. No stroke recognition model or ground truth labels were available. Opening fragments, uncertain strokes and excluded entries are kept separate from the eight labels. Projection can confuse clears with net lifts, flat drives with blocks and steep drops with smashes. The chart describes proposed labels only. Editing a label updates the current session. Use Export shot log to keep the edits. Error attribution remains unavailable.

## Smash estimates

Run report.py from this folder with NumPy and SciPy after producing both tracker passes. The corrections in correct.py are an annotation layer for these exact two edits only. They split selected merged attacks and distinguish defensive returns, including Shanghai frame 6311. Finals point 3 includes a tentative Farhan net kill at 20451 and an Antonsen defense around 20457. The bounce at 20493 ends the shot. The shot CSV records detection counts over inclusive spans, so adjacent shots can share the contact frame. Flags indicate which segments need review. A blank flag does not certify accuracy.

The speed CSV includes every suggested smash. Blank speed cells mean that the contact or track was insufficient for a fit. The comparison sorts the **modeled speed at the selected starting frame** and also shows the 300 ms mean. The first value comes directly from the magnitude of the fitted initial velocity. If contact timing is off, the model may overestimate or underestimate launch speed. The time to the second observation is shown because early gaps weaken this estimate. Both metrics have scenario ranges in the CSV. It cannot establish the fastest launch in a match. No tracker weights, recordings or private paths are needed for the synthetic tests. Run `python -m unittest test_flight`.

- flight.py fits a perspective camera to approximate court corners, short service lines and net posts for each 854 × 480 recording. Coordinates are in metres. The visible court must remain fixed.
- The Finals repeat at frame index 2 modulo 6 maps to the preceding instant at 25 Hz. Shanghai uses the 30 Hz file clock. The fit uses at least eight distinct observations, omits interpolation, and rejects missing endpoints, gaps over 81 ms or spans shorter than 300 ms.
- The flight model approximates quadratic drag by using the gravity-free speed in the drag coefficient, then integrates gravity with that coefficient. It uses soft priors for starting height, receiver height and depth. The nominal drag length is 4.6 m. See [Cohen et al.](https://doi.org/10.1088/1367-2630/17/6/063001) for shuttle aerodynamics and [MonoTrack](https://cs.stanford.edu/people/paulliu/files/cvpr-2022.pdf) for single-camera reconstruction challenges.
- The range spans the nominal fit and eight scenarios with 4.0 or 5.2 m drag length, 2.55 or 3.15 m contact-height prior, and the fitted duration rescaled by one source frame in either direction. Shortened scenarios can extrapolate up to one frame. These are sensitivity checks. They omit camera uncertainty and possible wrong detections. Projected RMS residual in pixels measures agreement with detections only. No radar reference was available.
- The review rejects large nominal residuals, implausible net crossings, extreme launch fits and excessive sensitivity. The remaining values are exploratory. Coverage favors recognizable far-side attacks. User changes affect ranking and export in the current session. Adding a Smash label cannot generate a new fit in the browser.
