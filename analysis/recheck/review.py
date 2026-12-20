from clean import *
from pathlib import Path
import collections

# Seconds of full-court coverage, excluding identified replay cuts
windows = [
    (190, 196.6),
    (205.4, 220.8),
    (227, 239.4),
    (246.2, 261.4),
    (274.2, 283.4),
    (296, 314.2),
    (325.2, 348.4),
    (360.2, 376.8),
    (388.4, 397),
    (409.2, 418.6),
    (429.2, 439.2),
    (446.4, 459),
    (471.6, 480.6),
    (487.6, 494.4),
    (519, 536),
    (551.2, 555),
    (563, 581.6),
    (599, 609.4),
    (642.8, 650.8),
    (665.8, 676.6),
    (685.8, 697.2),
    (714, 721.6),
    (727.6, 750.4),
    (762.6, 775.4),
    (781.4, 798.6),
    (869, 879.7),
    (896.2, 902),
    (907, 919),
    (933, 952.8),
    (963, 974),
    (982, 997.4),
    (1012.8, 1037.8),
    (1051.6, 1063),
    (1071.6, 1083.2),
    (1097.4, 1099.4),
    (1110, 1119),
    (1127.6, 1138.4),
    (1145.6, 1155.4),
    (1168.8, 1185.2),
    (1191.2, 1196.1),
    (1212.2, 1232),
    (1241.2, 1256.6),
    (1283, 1294.2),
    (1310, 1319.8),
    (1328.8, 1341.8),
    (1358, 1365.8),
    (1372.8, 1394.4),
    (1419.6, 1431.6),
    (1446.4, 1455.4),
]
ye = {1, 3, 5, 8, 11, 17, 18, 19, 24, 26, 32, 33, 37, 38, 42, 43, 44, 47}


def combine(z, v):
    # Pick a temporally plausible track from two passes, retaining agreement status
    cand = np.stack((z[:, 2:4], v[:, 2:4]), 1)
    q = np.stack((z[:, 4], v[:, 4]), 1)
    agree = (np.linalg.norm(cand[:, 0] - cand[:, 1], axis=1) < 7) & (q.min(1) > 0.29)
    n = len(z)
    cost = np.zeros((n, 2))
    prev = np.zeros((n, 2), int)
    for i in range(1, n):
        dist = np.linalg.norm(cand[i - 1, :, None, :] - cand[i, None, :, :], axis=2)
        loss = np.minimum(2.4, np.maximum(dist - 22, 0) / 22) + 0.015 * (1 - np.eye(2))
        val = loss + cost[i - 1, :, None]
        prev[i] = val.argmin(0)
        cost[i] = val.min(0) - q[i]
    idx = np.empty(n, int)
    idx[-1] = cost[-1].argmin()
    for i in reversed(range(1, n)):
        idx[i - 1] = prev[i, idx[i]]
    ids = np.arange(n)
    a = z.copy()
    a[:, 2:4] = cand[ids, idx]
    a[:, 4] = q[ids, idx]
    a[agree, 2:4] = cand[agree].mean(1)
    a[agree, 4] = np.maximum(0.52, q.max(1)[agree])
    return a, agree


def label(xy, mask, i, j, net):
    p = xy[i : j + 1][mask[i : j + 1] > 0]
    if len(p) < 6 or len(p) < (j - i) * 0.86:
        return "Uncertain"
    a, b = p[0], p[-1]
    dx = abs(b[0] - a[0])
    dy = b[1] - a[1]
    h = a[1] - min(p[:, 1])
    dt = j - i
    if min(p[:, 1]) < net - 115 and h > 55:
        return "Net lift" if a[1] > net + 8 else "Clear"
    if a[1] < net - 42 and dy > 83 and dt <= 16 and h < 12:
        return "Smash"
    if a[1] < net - 40 and abs(b[1] - net) < 54 and h < 32 and dt >= 15:
        return "Drop shot"
    if net - 46 < a[1] < net and dy > 60 and dt <= 9 and h < 8:
        return "Net kill"
    if h < 38 and dx > 75 and abs(dy) < 60 and dt < 19:
        return "Drive"
    if max(abs(a[1] - net), abs(b[1] - net)) < 62 and dx < 102 and h < 58 and dt >= 9:
        return "Net shot"
    return "Uncertain"


def process(name, partial=False):
    sh = name == "sh"
    rows = json.load(open("finals.json")) if not sh else []
    if not partial and not Path(name + "2.tsv").exists():
        raise ValueError("Two complete inference passes required")
    base = np.loadtxt(
        open(name + ".tsv").read().splitlines()[: -1 if partial else None]
    )
    second = (
        np.loadtxt(open(name + "2.tsv").read().splitlines()[: -1 if partial else None])
        if Path(name + "2.tsv").exists()
        else base
    )
    if not partial:
        expected = np.loadtxt(name + ".txt", dtype=int)
        for arr, shift in ((base, 0), (second, 4)):
            frames = np.concatenate([np.arange(i - shift, j) for i, j in expected])
            if not np.array_equal(frames, arr[:, 1]):
                raise ValueError("Incomplete or mismatched predictions")
    result = []
    y = 0
    for n in range(49 if sh else 60):
        if sh:
            start, end = windows[n]
            y += n + 1 in ye
            scores = [n + 1 - y, y]
            game = 1
            no = n + 1
            z = base[(base[:, 1] >= round(start * 30)) & (base[:, 1] < round(end * 30))]
        else:
            row = rows[n]
            game = int(row["game"])
            no = int(row["point"])
            scores = [int(row["Farhan"]), int(row["Antonsen"])]
            z = base[base[:, 0] == n]
        if not len(z):
            continue
        v = second[second[:, 0] == z[0, 0]]
        if len(v) and v[0, 1] <= z[0, 1] and v[-1, 1] >= z[-1, 1]:
            v = v[np.searchsorted(v[:, 1], z[:, 1])]
            z, agree = combine(z, v)
        else:
            agree = np.zeros(len(z), bool)
        if sh:
            z[(z[:, 2] < 182) | (z[:, 2] > 682), 4] = 0
        x, m = clean(z, sh)
        runs = blocks(m, 23)
        groups = [g for g in runs if len(g) >= 20]
        if not groups:
            groups = sorted(runs, key=len, reverse=True)[:1]
        if not groups:
            print("NO TRACK", name, n + 1)
            continue
        main = max(groups, key=len)
        include = [main]
        # expand in both directions over brief occlusions
        for g in groups:
            if g[0] > include[-1][-1] and g[0] - include[-1][-1] <= 70:
                include.append(g)
        for g in groups[::-1]:
            if g[-1] < include[0][0] and include[0][0] - g[-1] <= 70:
                include.insert(0, g)
        left = include[0][0]
        right = include[-1][-1]
        if not sh and n == 22:
            left = groups[0][0]
            right = groups[-1][-1]
        # Selected alternate angle, replay and activity corrections in this edit
        trims = (
            {
                3: (229, 239.4),
                5: (274.3, 282.5),
                7: (327.9, 347.7),
                10: (409.2, 417.8),
                23: (735.5, 748.7),
                26: (870, 879.6),
                35: (1097.4, 1098.6),
                40: (1191.3, 1195.6),
                44: (1311.9, 1318.6),
            }
            if sh
            else {
                11: (1047.4, 1052.5),
                15: (1200.8, 1204),
                18: (1351.3, 1359.8),
                19: (1391.2, 1403.8),
                31: (1978, 1984.3),
                41: (2394.8, 2419.6),
                49: (2818.3, 2820.7),
                57: (3057, 3057.9),
                60: (3149.5, 3158.2),
            }
        )
        if n + 1 in trims:
            t1, t2 = trims[n + 1]
            left = max(0, round(t1 * 30) - int(z[0, 1]))
            right = min(len(m) - 1, round(t2 * 30) - int(z[0, 1]))
        m[:left] = 0
        m[right + 1 :] = 0
        tracks = contacts(x, m, sh)
        f0 = int(z[0, 1])
        if not sh and n == 1:
            marks = [
                round(t * 30) - f0
                for t in (
                    643.97,
                    644.47,
                    645.83,
                    646.30,
                    646.97,
                    647.5,
                    648.33,
                    648.8,
                    649.23,
                    650.57,
                )
            ]
            tracks = list(zip(marks, marks[1:]))
        # Additional contact timing from frame review of the opening exchange.
        if sh and n == 0:
            marks = [f - f0 for f in [5713, 5746, 5768, 5796, 5836, 5853]]
            tracks = list(zip(marks, marks[1:]))
        shots = []
        for i, j in tracks:
            shot = label(x, m, i, j, 187 if sh else 218)
            if not shots:
                shot = "Opening / partial"
            if not sh and n == 1:
                shot = [
                    "Opening / partial",
                    "Net lift",
                    "Smash",
                    "Uncertain",
                    "Net shot",
                    "Net shot",
                    "Drive",
                    "Drive",
                    "Uncertain",
                ][len(shots)]
            if shots and (
                j - i > 61
                or (i != left and not m[i - 1])
                or (j != right and not m[j + 1])
            ):
                shot = "Uncertain"
            if sh and n == 0:
                shot = ["Net lift", "Uncertain", "Net shot", "Net lift", "Smash"][
                    len(shots)
                ]
            if sh and (
                abs((i + f0) / 30 - 688.73) < 0.05
                or abs((i + f0) / 30 - 1172.33) < 0.05
            ):
                shot = "Smash"
            shots.append([int(i + f0), int(j + f0), shot])
        pts = [
            None
            if not m[i]
            else [
                int(round(x[i, 0])),
                int(round(x[i, 1])),
                int(2 if m[i] == 2 else 0 if agree[i] else 1),
            ]
            for i in range(left, right + 1)
        ]
        result.append(
            dict(
                game=game,
                no=no,
                score=scores,
                start=int(f0 + left),
                pts=pts,
                shots=shots,
            )
        )
    return result


if __name__ == "__main__":
    for name in sys.argv[1:]:
        a = process(name, True)
        print(
            name,
            [
                (
                    r["no"],
                    round(r["start"] / 30, 1),
                    round(len(r["pts"]) / 30, 1),
                    len(r["shots"]),
                    r["pts"].count(None),
                )
                for r in a
            ],
        )
