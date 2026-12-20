import numpy as np, cv2 as cv, sys, json, csv, os
from scipy.signal import find_peaks
from scipy.ndimage import median_filter


def clean(arr, sh):
    # choose moving, temporally supported detections
    xy = arr[:, 2:4].copy()
    q = arr[:, 4]
    n = len(arr)
    valid = (
        (xy[:, 0] > 135)
        & (xy[:, 0] < 708)
        & (xy[:, 1] > 4)
        & (xy[:, 1] < 466)
        & (q > 0.34)
    )

    def dist(x):
        return np.linalg.norm(x, axis=-1)

    support = np.zeros(n)
    for k in range(1, 5):
        dif = dist(xy[:-k] - xy[k:])
        good = (dif < 63 * k) & (dif > 1.8) & valid[:-k] & valid[k:]
        support[:-k] += good
        support[k:] += good
    ok = valid & (support >= 2) & ((q >= 0.48) | (support >= 4))
    for _ in range(2):
        ids = np.flatnonzero(ok)
        if len(ids) < 3:
            break
        a, b, c = ids[:-2], ids[1:-1], ids[2:]
        jumps = dist(xy[b] - xy[a]) + dist(xy[c] - xy[b]) - dist(xy[c] - xy[a])
        ok[b[(jumps > 65) & (c - a <= 5)]] = False
    # remove still sequences and isolated blobs
    for g in np.split(
        np.flatnonzero(ok), np.where(np.diff(np.flatnonzero(ok)) > 5)[0] + 1
    ):
        if len(g) < 4 or dist(np.ptp(xy[g], axis=0)) < 16:
            ok[g] = False
    for i in np.flatnonzero(ok):
        j = np.arange(max(0, i - 5), min(n, i + 6))
        j = j[ok[j]]
        if len(j) < 3 or dist(np.ptp(xy[j], axis=0)) < 8:
            ok[i] = False
    ids = np.flatnonzero(ok)
    # Separate implausible jumps before filling short gaps
    for _ in range(3):
        ids = np.flatnonzero(ok)
        a, b = ids[:-1], ids[1:]
        leaps = (dist(xy[a] - xy[b]) > 58 * (b - a)) & ((b - a) <= 4)
        losers = np.where(q[a] < q[b], a, b)[leaps]
        if not len(losers):
            break
        ok[losers] = False
    ids = np.flatnonzero(ok)
    for a, b in zip(ids, ids[1:]):
        if b == a + 1 and dist(xy[b] - xy[a]) > 58:
            ok[b] = False
    ids = np.flatnonzero(ok)
    mask = ok.astype(int)
    for a, b in zip(ids, ids[1:]):
        gap = b - a
        if gap > 1 and gap <= 5 and dist(xy[b] - xy[a]) < 40 * gap:
            for k in range(a + 1, b):
                xy[k] = xy[a] + (xy[b] - xy[a]) * (k - a) / gap
                mask[k] = 2
    return xy, mask


def blocks(mask, tol):
    ids = np.flatnonzero(mask)
    return [g for g in np.split(ids, np.where(np.diff(ids) > tol)[0] + 1) if len(g)]


def contacts(xy, mask, sh):
    # change of incoming to outgoing velocity near a possible racket contact
    cuts = []
    net = 187 if sh else 218
    for g in blocks(mask, 6):
        if len(g) < 5:
            continue
        a, b = g[0], g[-1]
        length = b - a + 1
        line = np.stack(
            [np.interp(np.arange(a, b + 1), g, xy[g, i]) for i in range(2)], 1
        )
        scores = np.zeros(length)
        for k in range(4, length - 4):
            x, y = line[k]
            if y < net - 135:
                continue
            l = min(6, k)
            r = min(6, length - k - 1)
            v = (line[k] - line[k - l]) / l
            w = (line[k + r] - line[k]) / r
            dv = np.linalg.norm(w - v)
            angle = 1 - np.dot(v, w) / max(0.01, np.linalg.norm(v) * np.linalg.norm(w))
            score = dv + 6 * angle
            if w[1] > v[1] and abs(w[0] - v[0]) < 7 and y < net - 40:
                score *= 0.55
            scores[k] = score
        peaks = find_peaks(scores, height=15, distance=8, prominence=4)[0]
        idx = [a] + [a + j for j in peaks if j >= 6 and length - j >= 6] + [b]
        for i, j in zip(idx, idx[1:]):
            if j - i >= 5:
                cuts.append((i, j))
    return cuts


if __name__ == "__main__":
    name = sys.argv[1]
    arr = np.loadtxt(open(name + ".tsv").read().splitlines()[:-1])
    for i in range(int(arr[-1, 0]) + 1):
        z = arr[arr[:, 0] == i]
        x, m = clean(z, name == "sh")
        print(
            i,
            round(z[0, 1] / 30, 1),
            " ".join(
                "%g-%g/%d/%d"
                % (
                    round(z[g[0], 1] / 30, 1),
                    round(z[g[-1], 1] / 30, 1),
                    len(g),
                    len(
                        contacts(x[g[0] : g[-1] + 1], m[g[0] : g[-1] + 1], name == "sh")
                    ),
                )
                for g in blocks(m, 25)
                if len(g) > 6
            ),
        )
