"""TrackNetV3 inference for two annotated 854x480 broadcasts."""

import os, sys, hashlib, json, time
import cv2 as cv, numpy as np, torch
import torch.nn.functional as F

cv.setNumThreads(1)
torch.set_num_threads(2)


def network():
    assert (
        hashlib.sha256(open("net.pt", "rb").read()).hexdigest()
        == "df867641a02712b021f04548ff4b1208ddfdb47f629ab2094ceb978667e83b1a"
    )
    w = torch.load("net.pt", weights_only=True, map_location="cpu")["model"]

    def fuse(k):
        a = k + ".bn."
        s = w[a + "weight"] / (w[a + "running_var"] + 1e-5).sqrt()
        return (w[k + ".conv.weight"] * s[:, None, None, None]).to(
            "cuda", torch.float16, memory_format=torch.channels_last
        ), (w[a + "bias"] - s * w[a + "running_mean"]).cuda().half()

    blocks = [
        [fuse(name + ".conv_" + str(i + 1)) for i in range(n)]
        for name, n in zip(
            [
                "down_block_1",
                "down_block_2",
                "down_block_3",
                "bottleneck",
                "up_block_1",
                "up_block_2",
                "up_block_3",
            ],
            [2, 2, 3, 3, 3, 2, 2],
        )
    ]
    head = [w["predictor." + k].cuda().half() for k in ("weight", "bias")]

    def run(x):
        skip = []
        for n, block in enumerate(blocks):
            if n in (1, 2, 3):
                skip.append(x)
                x = F.max_pool2d(x, 2)
            if n > 3:
                x = torch.cat((F.interpolate(x, scale_factor=2), skip.pop()), 1)
            for weight, bias in block:
                x = F.conv2d(x, weight, bias, padding=1).relu_()
        return F.conv2d(x, *head).sigmoid_()

    return run


def read(c):
    ok, a = c.read()
    if not ok:
        raise EOFError
    return cv.resize(a, (512, 288), interpolation=cv.INTER_AREA)[:, :, ::-1]


@torch.inference_mode()
def main():
    print(torch.cuda.get_device_name(), flush=True)
    run = network()
    for name, mirror in [(k, m) for k in sys.argv[1:] for m in [False, True]]:
        old = name == "old"
        c = cv.VideoCapture(os.environ["OLD" if old else "VID"])
        bounds = np.loadtxt(name + ".txt", dtype=int, ndmin=2)
        samples = []
        for a, b in bounds[::2]:
            c.set(1, int((a + b) // 2))
            samples.append(read(c))
        bg = np.median(samples, axis=0).astype("uint8")
        out = open(name + ("2" if mirror else "") + ".tsv", "w")
        start = time.time()
        total = 0
        for n, (a, b) in enumerate(bounds):
            if mirror:
                a -= 4
            c.set(1, int(a))
            for lo in range(a, b, 64):
                num = min(b - lo, 64)
                frames = [read(c) for j in range(num)]
                frames.extend([frames[-1]] * ((-num) % 8))
                x = np.stack(frames).reshape(-1, 8, 288, 512, 3)
                x = np.concatenate(
                    [np.broadcast_to(bg, (len(x), 1, 288, 512, 3)), x], axis=1
                )
                if mirror:
                    x = x[:, :, :, ::-1, :].copy()
                x = (
                    torch.from_numpy(
                        x.transpose(0, 2, 3, 1, 4).reshape(-1, 288, 512, 27)
                    )
                    .cuda()
                    .half()
                    .permute(0, 3, 1, 2)
                    / 255
                )
                y = run(x).float().flatten(2)
                m, idx = y.max(-1)
                mask = (y > m[:, :, None] * 0.5) * y
                mask = mask.reshape(-1, 288, 512)
                xx = mask.sum(1)
                yy = mask.sum(2)
                X = xx @ torch.arange(512, device="cuda", dtype=torch.float) / xx.sum(1)
                Y = yy @ torch.arange(288, device="cuda", dtype=torch.float) / yy.sum(1)
                z = (
                    torch.stack(
                        [m.flatten(), idx.flatten() % 512, idx.flatten() // 512, X, Y],
                        1,
                    )
                    .cpu()
                    .numpy()
                )
                for j, (q, u, v, p, r) in enumerate(z[:num]):
                    if np.hypot(u - p, v - r) < 5:
                        u, v = p, r
                    print(
                        n,
                        lo + j,
                        round(float((511 - u if mirror else u) * 854 / 512), 1),
                        round(float(v * 480 / 288), 1),
                        round(float(q), 4),
                        file=out,
                    )
                total += num
            out.flush()
            if n % 5 == 0:
                print(name, n, total, round(time.time() - start, 2), flush=True)
        c.release()
        out.close()


if __name__ == "__main__":
    main()
