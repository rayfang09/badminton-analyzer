from review import *
from correct import correct
from itertools import groupby


def export(name, out, source=None):
    sh = name == "sh"
    title = "Shanghai" if sh else "Finals"
    data = process(name)
    correct(data, name)
    assert len(data) == (49 if sh else 60)
    dest = Path(out)
    dest.mkdir(exist_ok=True)

    def save(suffix, headers, rows):
        with (dest / (title + "-" + suffix + ".csv")).open(
            "w", newline="", encoding="utf-8-sig"
        ) as f:
            w = csv.writer(f)
            w.writerow(headers.split(","))
            w.writerows(rows)

    frame_rows = []
    scores = []
    strokes = []
    gaps = []
    codes = ["agreement", "single_pass", "interpolation", "missing"]
    prev = [0, 0]
    for r in data:
        n = r["no"]
        g = r["game"]
        f = r["start"]
        p = r["pts"]
        if n == 1:
            prev = [0, 0]
        assert sum(r["score"]) == n and all(a >= b for a, b in zip(r["score"], prev))
        prev = r["score"]
        cc = collections.Counter(v[2] if v else 3 for v in p)
        scores.append(
            [
                g,
                n,
                *prev,
                round(f / 30, 4),
                round((f + len(p) - 1) / 30, 4),
                len(p),
                *[cc[i] for i in range(4)],
                len(r["shots"]),
            ]
        )
        for i, v in enumerate(p):
            x, y, k = v if v else ("", "", 3)
            if v:
                assert 0 <= x < 854 and 0 <= y < 480
            frame_rows.append([g, n, f + i, round((f + i) / 30, 4), x, y, codes[k]])
        for missing, grp in groupby(range(len(p)), lambda i: p[i] is None):
            if missing:
                idx = list(grp)
                gaps.append(
                    [
                        g,
                        n,
                        f + idx[0],
                        f + idx[-1],
                        round((f + idx[0]) / 30, 4),
                        len(idx),
                        round(len(idx) / 30, 4),
                    ]
                )
        for a, b, k in r["shots"]:
            assert f <= a < b < f + len(p)
            span = p[a - f : b - f + 1]
            counts = collections.Counter(v[2] if v else 3 for v in span)
            observed = counts[0] + counts[1]
            flags = []
            if observed < len(span) * 0.85:
                flags.append("sparse detections")
            if counts[3]:
                flags.append("gap")
            if counts[2]:
                flags.append("interpolation")
            if k == "Uncertain":
                flags.append("unresolved stroke")
            if k == "Smash" and a not in r["speed"]:
                flags.append("no speed fit")
            strokes.append(
                [
                    g,
                    n,
                    a,
                    b,
                    round(a / 30, 4),
                    round(b / 30, 4),
                    k,
                    "user correction"
                    if sh and a == 6311
                    else "reviewed estimate"
                    if not sh and a in (20451, 20457)
                    else "provisional",
                    observed,
                    counts[2],
                    counts[3],
                    " | ".join(flags),
                ]
            )
    save(
        "smash-speed",
        "game,point,start_frame,start_s,fit_end_frame,mean_first_300ms_kmh,scenario_low_kmh,scenario_high_kmh,distinct_samples,rms_px,model_start_kmh,start_scenario_low_kmh,start_scenario_high_kmh,first_interval_ms,status",
        [
            [
                r["game"],
                r["no"],
                a,
                round(a / 30, 4),
                *[
                    r["speed"].get(a, {}).get(key, "")
                    for key in (
                        "end",
                        "kmh",
                        "low",
                        "high",
                        "samples",
                        "rms",
                        "startKmh",
                        "startLow",
                        "startHigh",
                        "firstGapMs",
                    )
                ],
                "model estimate" if a in r["speed"] else "unavailable",
            ]
            for r in data
            for a, b, k in r["shots"]
            if k == "Smash"
        ],
    )
    save("positions", "game,point,frame,seconds,x_px,y_px,status", frame_rows)
    save(
        "points",
        "game,point,"
        + ("Momota,Ye" if sh else "Farhan,Antonsen")
        + ",first_s,last_s,frames,agreement,single_pass,interpolated,missing,segments",
        scores,
    )
    save(
        "shots",
        "game,point,start_frame,end_frame,start_s,end_s,suggestion,status,detected,interpolated,missing,review_flags",
        strokes,
    )
    save("gaps", "game,point,start_frame,end_frame,start_s,frames,duration_s", gaps)
    html = (
        Path("audit.html")
        .read_text(encoding="utf8")
        .replace("__DATA__", json.dumps(data, separators=(",", ":")))
        .replace(
            "__LOCAL__", json.dumps(Path(source).resolve().as_uri() if source else "")
        )
    )
    (dest / (title + "-review.html")).write_text(html, encoding="utf8")
    print(
        name,
        len(frame_rows),
        len(gaps),
        collections.Counter(r[-1] for r in frame_rows),
        collections.Counter(r[6] for r in strokes),
    )
    if not sh:
        print("10:46", [row for row in frame_rows if row[2] == 19380], scores[1])
        assert all(data[1]["pts"][i - data[1]["start"]] for i in range(19376, 19390))


if __name__ == "__main__":
    for name in sys.argv[1:]:
        export(
            name,
            os.getenv("DEST", "reports"),
            os.getenv("OLD" if name == "old" else "VID")
            if os.getenv("LINK_LOCAL")
            else None,
        )
