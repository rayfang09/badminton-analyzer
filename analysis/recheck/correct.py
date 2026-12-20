"""Contact audit for the two exact cuts in this directory. Frame numbers are zero based."""

from flight import camera, fit, sample
import numpy as np

# Start and last tracked instant used in the physical fit, before the return.
FINALS = {
    19375: 19389,
    20391: 20401,
    22173: 22187,
    22277: 22290,
    28469: 28487,
    28587: 28607,
    32944: 32961,
    40756: 40771,
    41982: 41994,
    43876: 43890,
    44000: 44010,
    45630: 45642,
    46151: 46163,
    46372: 46391,
    46586: 46599,
    46707: 46726,
    49359: 49378,
    51209: 51225,
    53374: 53394,
    54176: 54192,
    54893: 54907,
    65327: 65346,
    71212: 71224,
    74291: 74304,
    75676: 75694,
    78627: 78637,
    78807: 78819,
    85640: 85651,
    87370: 87384,
    87513: 87523,
    89684: 89697,
    94666: 94679,
}
SHANGHAI = {6302: 6311, 14176: 14191, 16557: 16570, 35171: 35181}
NEAR = {6302, 19375}
# Review included the old drive, smash and drop suggestions and selected merged strokes.
EDITS = {
    "old": {
        "Defend": [
            19389,
            20402,
            20457,
            22187,
            22290,
            28487,
            28607,
            32961,
            41994,
            43890,
            44010,
            45642,
            46163,
            46391,
            46599,
            46726,
            49378,
            51225,
            54907,
            71224,
            74304,
            75694,
            78637,
            78819,
            85651,
            87384,
            87523,
            89697,
            94679,
        ],
        "Exclude": [18763, 41744, 53065],
        "Net kill": [20451],
        "Clear": [42903],
        "Drop shot": [25101, 53174, 66703, 82293],
        "Net shot": [31483],
        "Uncertain": [28635, 33039, 46658, 51319, 47666],
        "Drive": [19450, 19464],
    },
    "sh": {
        "Defend": [6311, 14191, 16570, 35181],
        "Clear": [22112],
        "Uncertain": [32210, 20662],
        "Drop shot": [10188, 20791, 23014, 40882],
        "Smash": [38759, 5836],
    },
}


def estimate(c, pts, f, b, sh):
    p = {i: v[:2] for i, v in pts.items() if v and v[2] < 2}
    if f not in p or b not in p:
        return None
    t, xy = sample(p, f, b, sh)
    if len(t) < 8 or t[-1] < 0.2999 or np.diff(t).max() > 0.081:
        return None
    near = f in NEAR
    base = fit(c, t, xy, near=near)
    # RMS image error and physical plausibility. Skip boundary solutions.
    v, e, net, x, y, z, u, w, h, initial = base
    if (
        e > 7.5
        or not 1.52 <= net <= 2.4
        or w > -0.8
        or initial > 500
        or h < 0
        or abs(u) > 3.3
        or not 2.2 < z < 3.4
    ):
        return None
    speeds = [v]
    starts = [initial]
    for length, height, delta in [
        (4, 2.55, -1),
        (4, 3.15, 1),
        (5.2, 2.55, 1),
        (5.2, 3.15, -1),
        (4, 2.55, 1),
        (4, 3.15, -1),
        (5.2, 2.55, -1),
        (5.2, 3.15, 1),
    ]:
        dt = delta / (30 if sh else 25)
        ts = t * (1 + dt / t[-1])
        # A duration perturbation changes the time spanned by the same image samples.
        scenario = fit(c, ts, xy, length, height, near)
        speeds.append(scenario[0])
        starts.append(scenario[-1])
    if max(speeds) - min(speeds) > v * 0.55:
        return None
    return dict(
        end=b,
        startKmh=round(initial),
        startLow=int(np.floor(min(starts))),
        startHigh=int(np.ceil(max(starts))),
        firstGapMs=round(1000 * t[1]),
        kmh=round(v),
        low=int(np.floor(min(speeds))),
        high=int(np.ceil(max(speeds))),
        samples=len(t),
        rms=round(e, 2),
    )


def correct(data, name):
    sh = name == "sh"
    attacks = SHANGHAI if sh else FINALS
    edits = {f: k for k, frames in EDITS[name].items() for f in frames}
    cam = camera(sh)
    for r in data:
        if sh and r["no"] == 2:
            for i in range(6317, 6326):
                r["pts"][i - r["start"]] = None
        pts = dict(enumerate(r["pts"], r["start"]))
        shots = []
        r["speed"] = {}
        for f, b, label in r["shots"]:
            # Move existing boundaries by a frame or two to align the contact.
            move = (
                {6301: 6302, 35170: 35171, 35184: 35181}
                if sh
                else {53373: 53374, 54175: 54176, 85638: 85640}
            )
            f, b = move.get(f, f), move.get(b, b)
            # Avoid classifying a second contact from a spurious track on the shirt.
            # Farhan's net attack, Antonsen's block, then a floor bounce.
            if not sh and f == 20493:
                continue
            if sh and f == 6320:
                continue
            if sh and f == 6311:
                b = 6337
            if not sh and f in (40756, 54176):
                b = attacks[f]
            if sh and f == 38755:
                b = 38772
            starts = (
                [f] + sorted(i for i in set(attacks) | set(edits) if f < i < b) + [b]
            )
            for a, end in zip(starts, starts[1:]):
                k = edits.get(a, label)
                if a in attacks:
                    k = "Smash"
                    assert attacks[a] <= end
                    value = estimate(cam, pts, a, attacks[a], sh)
                    if value:
                        r["speed"][a] = value
                shots.append([a, end, k])
            if sh and f == 35171:
                shots.append([35181, 35184, "Defend"])
        r["shots"] = shots
        assert all(a[1] <= b[0] for a, b in zip(shots, shots[1:]))
    assert set(attacks) | set(edits) <= set(s[0] for r in data for s in r["shots"])
