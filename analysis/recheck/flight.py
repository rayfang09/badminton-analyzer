import numpy as np
from scipy.optimize import least_squares


def project(c, p):
    u, v, k, m, b, h = c
    x, y, z = p.T
    w = 1 + m * y - m * b / h * z
    return np.stack([u + k * x / w, v - (b * y + h * z) / w], axis=-1)


def camera(sh):
    anchors = (
        [(6.7, 0, 241, 585, 181), (-6.7, 0, 172, 657, 434), (0, 1.55, 212, 614, 187)]
        if sh
        else [
            (6.7, 0, 294, 578, 235),
            (-6.7, 0, 183, 690, 439),
            (0, 1.55, 253, 620, 219),
            (1.98, 0, 271, 602, 282),
            (-1.98, 0, 239, 633, 339),
        ]
    )

    def res(c):
        a = []
        for y, z, l, r, v in anchors:
            a.extend(
                (
                    project(c, np.array([[-3.05, y, z], [3.05, y, z]]))
                    - [[l, v], [r, v]]
                ).flatten()
            )
        for y, v in zip([1.98, -1.98], [251, 325] if sh else [282, 339]):
            a.append(project(c, np.array([0, y, 0]))[1] - v)
        a.append((np.hypot(c[4], c[5]) - c[2]) * 2)
        return a

    return least_squares(res, [420, 300, 60, 0.04, 15, 58]).x


def flight(q, t, L):
    a = np.linalg.norm(q[3:]) / L
    s = np.log1p(a * t)
    p = q[:3] + np.outer(s / a, q[3:])
    p[:, 2] -= 9.81 * (t * t / 4 + (a * t - s) / (2 * a * a))
    return p


def fit(c, t, xy, L=4.6, height=2.85, near=False):
    sign = -1 if near else 1

    def loss(q):
        p = flight(q, t, L)
        return np.r_[
            (project(c, p * [1, sign, 1]) - xy).ravel() / 4,
            (q[2] - height) / 0.2,
            (p[-1, 2] - (1.35 if near else 0.8)) / 0.45,
            min(0, np.interp(0, -p[:, 1], p[:, 2]) - 1.57) / 0.05,
            max(0, p[-1, 1] + 1) / 0.25,
            min(0, p[-1, 1] + 5.6) / 0.3,
            max(0, q[1] - 6.2) / 0.35,
            (q[1] - (4 if near else 5)) / 1.1,
            (p[-1, 1] + 3.6) / 1.1,
        ]

    sol = least_squares(
        loss,
        [(xy[0, 0] - c[0]) / 52, 4, height, 0, -57, -11],
        bounds=([-3.7, 1, 2.1, -55, -180, -57], [3.7, 7.5, 3.55, 55, -14, 0]),
    )
    q = sol.x
    p = flight(q, t, L)
    net = np.interp(0, -p[:, 1], p[:, 2])
    err = np.sqrt(np.mean(np.sum((project(c, p * [1, sign, 1]) - xy) ** 2, axis=1)))
    p30 = flight(q, np.linspace(0, 0.30, 31), L)
    speed = np.linalg.norm(np.diff(p30, axis=0), axis=1).sum() * 3.6 / 0.30
    return np.array([speed, err, net, *q[:3], *p[-1], np.linalg.norm(q[3:]) * 3.6])


def clock(f, sh):
    return f / 30 if sh else (f - (f + 4) // 6) / 25


def sample(p, f, b, sh):
    samples = {clock(i, sh): p[i] for i in range(f, b + 1) if i in p}
    t = np.array(list(samples))
    return t - t[0], np.array(list(samples.values()))
