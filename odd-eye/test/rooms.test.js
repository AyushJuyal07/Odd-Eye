import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS } from '../public/js/rooms.js';

for (const room of ROOMS) {
  test(`${room.id}: every option is drawn, visibly unique and clickable`, () => {
    const keys = Object.keys(room.details);
    assert.ok(keys.length >= 7);
    const first = Object.fromEntries(keys.map((k) => [k, Object.keys(room.details[k].opts)[0]]));
    for (const k of keys) {
      const seen = new Set();
      for (const opt of Object.keys(room.details[k].opts)) {
        const svg = room.draw({ ...first, [k]: opt });
        assert.ok(!/undefined|NaN/.test(svg), `${k}=${opt} drew a broken value`);
        assert.ok(svg.includes(`data-k="${k}"`));
        seen.add(svg);
      }
      assert.equal(seen.size, Object.keys(room.details[k].opts).length, `${k} has look-alike options`);
      assert.ok(room.details[k].vague.length);
    }
  });
}
