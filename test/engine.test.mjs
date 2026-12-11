import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const PC = require('../src/engine.js');
const K = PC.KEY_TO_ID;
const ids = (...keys) => keys.map((k) => K[k]);

test('every level is solved by its reference solution', () => {
  for (const level of PC.LEVELS) {
    const p = PC.parse(level.solution);
    assert.ok(p.ok, `level ${level.id} solution parses`);
    const { result } = PC.simulate(p.ast, level);
    assert.equal(result.status, 'success', `level ${level.id}: ${JSON.stringify(result)}`);
    assert.ok(level.solution.length <= level.star, `level ${level.id} solution fits the star limit`);
  }
});

test('levels are not already solved by an empty program and start/goal are open cells', () => {
  for (const level of PC.LEVELS) {
    const world = PC.makeWorld(level);
    assert.ok(!world.isBlocked(level.start.x, level.start.y), `level ${level.id} start open`);
    assert.ok(!world.isBlocked(level.goal.x, level.goal.y), `level ${level.id} goal open`);
    for (const g of level.gems) assert.ok(!world.isBlocked(g.x, g.y), `level ${level.id} gem open`);
    const { result } = PC.simulate([], level);
    assert.notEqual(result.status, 'success', `level ${level.id} must need a program`);
  }
});

test('debug level starter program has a real bug that crashes', () => {
  const level = PC.LEVELS.find((l) => l.key === 'L4');
  const p = PC.parse(level.starter);
  assert.ok(p.ok);
  const { result } = PC.simulate(p.ast, level);
  assert.equal(result.status, 'crash');
  assert.equal(result.idx, 5, 'crash happens on the FORWARD inside the second loop');
});

test('level 3 cannot be solved by the obvious wrong loop', () => {
  const level = PC.LEVELS.find((l) => l.key === 'L3');
  const p = PC.parse(ids('REPEAT4', 'FORWARD', 'RIGHT', 'FORWARD', 'LEFT', 'END'));
  assert.equal(PC.simulate(p.ast, level).result.status, 'crash');
});

test('parser reports missing END, extra END, empty block, unknown card, empty program', () => {
  assert.deepEqual(PC.parse(ids('REPEAT2', 'FORWARD')).errors, [{ code: 'MISSING_END', index: 0 }]);
  assert.deepEqual(PC.parse(ids('FORWARD', 'END')).errors, [{ code: 'EXTRA_END', index: 1 }]);
  assert.deepEqual(PC.parse(ids('REPEAT2', 'END')).errors, [{ code: 'EMPTY_BLOCK', index: 0 }]);
  assert.deepEqual(PC.parse([K.FORWARD, 99]).errors, [{ code: 'UNKNOWN_CARD', index: 1 }]);
  assert.deepEqual(PC.parse([]).errors, [{ code: 'EMPTY_PROGRAM', index: -1 }]);
});

test('nested blocks parse into a tree', () => {
  const p = PC.parse(ids('REPEAT4', 'REPEAT3', 'FORWARD', 'END', 'PICK', 'RIGHT', 'END'));
  assert.ok(p.ok);
  assert.equal(p.ast.length, 1);
  assert.equal(p.ast[0].n, 4);
  assert.equal(p.ast[0].body[0].type, 'repeat');
  assert.equal(p.ast[0].body[0].n, 3);
  assert.equal(p.ast[0].endIdx, 6);
});

test('Python view mirrors nesting and keeps card indices', () => {
  const p = PC.parse(ids('UNTIL_GOAL', 'IF_WALL', 'RIGHT', 'END', 'FORWARD', 'END'));
  const py = PC.toPython(p.ast);
  assert.deepEqual(py.map((l) => l.text), [
    'while not robot.at_goal():',
    '    if robot.wall_ahead():',
    '        robot.turn_right()',
    '    robot.forward()'
  ]);
  assert.deepEqual(py.map((l) => l.idx), [0, 1, 2, 4]);
});

test('simulator reports crash target, no gem, gems left, not at goal', () => {
  const l1 = PC.LEVELS[0];
  let r = PC.simulate(PC.parse(ids('LEFT', 'FORWARD', 'FORWARD')).ast, l1).result;
  assert.equal(r.status, 'crash'); assert.equal(r.tx, 0); assert.equal(r.ty, -1);
  r = PC.simulate(PC.parse(ids('PICK')).ast, l1).result;
  assert.equal(r.status, 'no_gem');
  r = PC.simulate(PC.parse(ids('FORWARD')).ast, l1).result;
  assert.equal(r.status, 'not_at_goal');
  const l5 = PC.LEVELS.find((l) => l.key === 'L5');
  r = PC.simulate(PC.parse(ids('REPEAT4', 'REPEAT3', 'FORWARD', 'END', 'RIGHT', 'END')).ast, l5).result;
  assert.equal(r.status, 'gems_left'); assert.equal(r.left, 4);
});

test('infinite loop is stopped instead of hanging', () => {
  const l1 = PC.LEVELS[0];
  const { events, result } = PC.simulate(PC.parse(ids('UNTIL_GOAL', 'LEFT', 'END')).ast, l1);
  assert.equal(result.status, 'too_long');
  assert.ok(events.length <= 400);
});

test('loop and check events carry iteration and test values', () => {
  const l6 = PC.LEVELS.find((l) => l.key === 'L6');
  const { events } = PC.simulate(PC.parse(l6.solution).ast, l6);
  assert.ok(events.some((e) => e.kind === 'check' && e.test === 'wall' && e.value === true));
  assert.ok(events.some((e) => e.kind === 'check' && e.test === 'goal' && e.value === true));
  const l3 = PC.LEVELS.find((l) => l.key === 'L3');
  const ev3 = PC.simulate(PC.parse(l3.solution).ast, l3).events.filter((e) => e.kind === 'loop');
  assert.deepEqual(ev3.map((e) => e.iter), [1, 2, 3, 4]);
});

test('orderMarkers reads rows top-to-bottom, left-to-right, tolerates tilt, keeps unknown ids for the parser', () => {
  const sq = (id, cx, cy, s = 40) => ({ id, corners: [
    { x: cx - s / 2, y: cy - s / 2 }, { x: cx + s / 2, y: cy - s / 2 },
    { x: cx + s / 2, y: cy + s / 2 }, { x: cx - s / 2, y: cy + s / 2 }] });
  const markers = [sq(3, 300, 108), sq(1, 100, 100), sq(2, 200, 92), sq(5, 100, 250), sq(42, 50, 50), sq(7, 210, 255)];
  assert.deepEqual(PC.orderMarkers(markers).map((m) => m.id), [42, 1, 2, 3, 5, 7]);
  assert.deepEqual(PC.parse(PC.orderMarkers(markers).map((m) => m.id)).errors, [{ code: 'UNKNOWN_CARD', index: 0 }, { code: 'EMPTY_BLOCK', index: 4 }]);
  assert.deepEqual(PC.orderMarkers([]), []);
});

test('a marker detected twice (nested outlines) counts once; neighbours stay separate', () => {
  const sq = (id, cx, cy, s = 40) => ({ id, corners: [
    { x: cx - s / 2, y: cy - s / 2 }, { x: cx + s / 2, y: cy - s / 2 },
    { x: cx + s / 2, y: cy + s / 2 }, { x: cx - s / 2, y: cy + s / 2 }] });
  const markers = [sq(1, 100, 100, 60), sq(1, 101, 99, 44), sq(1, 175, 100, 60), sq(7, 250, 100, 60)];
  assert.deepEqual(PC.orderMarkers(markers).map((m) => m.id), [1, 1, 7]);
});

test('single column of cards reads top to bottom', () => {
  const sq = (id, cx, cy, s = 40) => ({ id, corners: [
    { x: cx - s / 2, y: cy - s / 2 }, { x: cx + s / 2, y: cy - s / 2 },
    { x: cx + s / 2, y: cy + s / 2 }, { x: cx - s / 2, y: cy + s / 2 }] });
  const col = [sq(7, 105, 400), sq(5, 100, 100), sq(1, 95, 200), sq(2, 102, 300)];
  assert.deepEqual(PC.orderMarkers(col).map((m) => m.id), [5, 1, 2, 7]);
});

test('a program that ends exactly at the event limit is not reported as too long', () => {
  const l1 = PC.LEVELS[0];
  const ast = PC.parse(ids('FORWARD', 'FORWARD', 'FORWARD')).ast;
  // events: start + 3 moves = 4
  assert.equal(PC.simulate(ast, l1, { maxEvents: 4 }).result.status, 'success');
  assert.equal(PC.simulate(ast, l1, { maxEvents: 3 }).result.status, 'too_long');
});

test('very deep nesting is rejected with a positional error instead of crashing', () => {
  const deep = [];
  for (let i = 0; i < 4000; i++) deep.push(K.REPEAT2);
  deep.push(K.FORWARD);
  const p = PC.parse(deep);
  assert.ok(!p.ok);
  assert.ok(p.errors.some((e) => e.code === 'TOO_DEEP' && e.index === 8));
  assert.doesNotThrow(() => PC.toPython(p.ast));
});

test('nested loops use different loop variables in the Python view', () => {
  const p = PC.parse(ids('REPEAT4', 'REPEAT3', 'FORWARD', 'END', 'REPEAT2', 'LEFT', 'END', 'END'));
  assert.deepEqual(PC.toPython(p.ast).map((l) => l.text), [
    'for i in range(4):', '    for j in range(3):', '        robot.forward()',
    '    for j in range(2):', '        robot.turn_left()'
  ]);
});
