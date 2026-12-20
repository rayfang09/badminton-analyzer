const test = require("node:test"),
  assert = require("node:assert/strict"),
  E = require("../web/engine");
test("Rank early speeds independently of late deceleration", () => {
  const p = [
    { x: 0, y: 0, t: 0 },
    { x: 150, y: 200, t: 0.1 },
    { x: 151, y: 201, t: 0.3 },
  ];
  assert.equal(E.speed(p, null), null);
  assert.equal(E.speed(p, 0.02), 180);
  assert.equal(E.classify(p, 0.02), "Smash");
});
test("Recognize clear, net and drive geometry", () => {
  for (const [x, y, label] of [
    [300, -120, "Clear"],
    [90, 3, "Net shot"],
    [350, 0, "Drive"],
  ]) {
    assert.equal(
      E.classify(
        [
          { x: 0, y: 200, t: 0 },
          { x, y: 200 + y, t: 0.5 },
        ],
        0.02,
      ),
      label,
    );
  }
});
test("Stationary white lines ignored, moving object tracked once", () => {
  const results = [],
    feed = E.tracker(0.05, (s) => results.push(s));
  let prev = new Uint8Array(320 * 180 * 4);
  for (let j = 0; j < 10; j++) {
    const buf = new Uint8Array(prev.length);
    buf.fill(255, 0, 320 * 4);
    for (let i = 0; i < 4; i++) {
      const k = ((20 + j * 8 + i) * 320 + 20 + j * 20) * 4;
      buf.fill(255, k, k + 16);
    }
    if (j) feed(E.targets(buf, prev, 320, 180), j / 30);
    prev = buf;
  }
  feed([], Infinity);
  assert.equal(results.length, 1);
  assert.equal(results[0].type, "Smash");
  assert.equal(Math.round(E.speed(results[0].path, 0.05)), 116);
});
test("Distinguish soft descent, ambiguous descent and flat drive", () => {
  const label = (y, t) =>
    E.classify(
      [
        { x: 0, y: 0, t: 0 },
        { x: 300, y, t },
      ],
      0.02,
    );
  assert.equal(label(100, 0.6), "Drop shot");
  assert.equal(label(100, 0.3), "Other");
  assert.equal(label(8, 0.28), "Drive");
  assert.equal(label(100, 0.18), "Smash");
});
