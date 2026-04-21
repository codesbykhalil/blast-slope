import test from 'node:test';
import assert from 'node:assert/strict';

import { buildSteppedSlopeMesh, toAsciiPly } from './generate-stepped-slope-ply.mjs';

test('buildSteppedSlopeMesh generates 100x50m stepped shell', () => {
  const mesh = buildSteppedSlopeMesh({
    length: 100,
    width: 50,
    topZ: 0,
    drop: 10,
    nx: 21,
    ny: 11,
    seed: 21213,
    roughness: 0.25,
  });

  assert.equal(mesh.vertices.length, 21 * 11);
  assert.equal(mesh.faces.length, (21 - 1) * (11 - 1) * 2);

  const xs = mesh.vertices.map((v) => v.x);
  const ys = mesh.vertices.map((v) => v.y);
  const zs = mesh.vertices.map((v) => v.z);

  assert.ok(Math.min(...xs) >= -1e-6);
  assert.ok(Math.max(...xs) <= 100 + 1e-6);
  assert.ok(Math.min(...ys) >= -25 - 1e-6);
  assert.ok(Math.max(...ys) <= 25 + 1e-6);
  assert.ok(Math.max(...zs) <= 0.6);
  assert.ok(Math.min(...zs) >= -10.6);
});

test('toAsciiPly emits face-based ascii ply header', () => {
  const mesh = buildSteppedSlopeMesh({
    length: 100,
    width: 50,
    topZ: 0,
    drop: 10,
    nx: 8,
    ny: 6,
    seed: 7,
    roughness: 0.2,
  });
  const ply = toAsciiPly(mesh);
  assert.ok(ply.startsWith('ply\nformat ascii 1.0\n'));
  assert.ok(ply.includes(`element vertex ${mesh.vertices.length}\n`));
  assert.ok(ply.includes(`element face ${mesh.faces.length}\n`));
  assert.ok(ply.includes('property float nx\nproperty float ny\nproperty float nz\n'));
  assert.ok(ply.includes('property list uchar int vertex_indices\n'));
});
