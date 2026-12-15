const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const scope = { exports: {} };
vm.runInNewContext(
  ts.transpileModule(fs.readFileSync('src/theme/gestures.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
  scope,
);
const { pullIntent, dismissAfterPull, rippleBox, releaseDelays } = scope.exports;

test('a sheet only takes over after a deliberate downward pull', () => {
  assert.equal(pullIntent(1, 5), 'pending');
  assert.equal(pullIntent(0, -37), 'scroll');
  assert.equal(pullIntent(-18, 10), 'scroll');
  assert.equal(pullIntent(4, 19), 'pull');
});
test('a short drag snaps back unless released with a recent downward flick', () => {
  assert.equal(dismissAfterPull(15, 1, 1, false), false);
  assert.equal(dismissAfterPull(29, 0.9, 1, false), true);
  assert.equal(dismissAfterPull(29, 0.9, 250, false), false);
  assert.equal(dismissAfterPull(45, -1, 1, false), false);
  assert.equal(dismissAfterPull(80, 0, 500, false), true);
  assert.equal(dismissAfterPull(120, 1, 1, true), false);
});
test('a quick tap still shows expansion but a held button can fade on release', () => {
  assert.equal(releaseDelays(10).press, 85);
  assert.equal(releaseDelays(10).fade, 440);
  assert.equal(releaseDelays(250).press, 0);
  assert.equal(releaseDelays(250).fade, 200);
  assert.equal(releaseDelays(800).fade, 0);
});
test('ink starts at the pointer even if the previous tap is still scaling the button', () => {
  const box = rippleBox(80, 59, { left: 31, top: 39.4, width: 196, height: 49 }, 200, 50, 1, 0);
  assert.equal(parseFloat(box.left) + parseFloat(box.width) / 2, 49);
  assert.equal(parseFloat(box.top) + parseFloat(box.height) / 2, 20);
});
