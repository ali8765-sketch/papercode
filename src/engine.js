/* PaperCode engine: card language, parser, Python view, simulator, levels.
   Pure logic with no DOM access, so it runs in the browser and in Node tests. */
(function (root) {
  'use strict';

  // Marker id -> card definition. Ids come from the ARUCO_MIP_36h12 dictionary.
  const CARDS = {
    1: { key: 'FORWARD', kind: 'action', op: 'FORWARD' },
    2: { key: 'LEFT', kind: 'action', op: 'LEFT' },
    3: { key: 'RIGHT', kind: 'action', op: 'RIGHT' },
    4: { key: 'REPEAT2', kind: 'open', op: 'REPEAT', n: 2 },
    5: { key: 'REPEAT3', kind: 'open', op: 'REPEAT', n: 3 },
    6: { key: 'REPEAT4', kind: 'open', op: 'REPEAT', n: 4 },
    7: { key: 'END', kind: 'close', op: 'END' },
    8: { key: 'PICK', kind: 'action', op: 'PICK' },
    9: { key: 'IF_WALL', kind: 'open', op: 'IF_WALL' },
    10: { key: 'UNTIL_GOAL', kind: 'open', op: 'UNTIL_GOAL' }
  };
  const CARD_IDS = Object.keys(CARDS).map(Number);
  const KEY_TO_ID = {};
  CARD_IDS.forEach(function (id) { KEY_TO_ID[CARDS[id].key] = id; });

  // Directions: 0 north, 1 east, 2 south, 3 west. y grows downward.
  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];
  const MAX_EVENTS = 400;
  const MAX_DEPTH = 8;

  /* ---------- parsing ---------- */

  // ids: array of marker ids in reading order.
  // Returns { ok, ast, errors: [{ code, index }] }; index = position in ids.
  function parse(ids) {
    const errors = [];
    const rootBody = [];
    const stack = [{ body: rootBody, node: null }];
    if (!ids || ids.length === 0) {
      return { ok: false, ast: rootBody, errors: [{ code: 'EMPTY_PROGRAM', index: -1 }] };
    }
    ids.forEach(function (id, index) {
      const card = CARDS[id];
      const top = stack[stack.length - 1];
      if (!card) { errors.push({ code: 'UNKNOWN_CARD', index: index }); return; }
      if (card.kind === 'action') {
        top.body.push({ type: 'action', op: card.op, idx: index });
      } else if (card.kind === 'open') {
        const node = { type: card.op === 'REPEAT' ? 'repeat' : card.op === 'IF_WALL' ? 'if_wall' : 'until_goal',
          idx: index, body: [] };
        if (card.op === 'REPEAT') node.n = card.n;
        if (stack.length > MAX_DEPTH) { errors.push({ code: 'TOO_DEEP', index: index }); return; }
        top.body.push(node);
        stack.push({ body: node.body, node: node });
      } else { // close
        if (stack.length === 1) { errors.push({ code: 'EXTRA_END', index: index }); return; }
        const closed = stack.pop();
        closed.node.endIdx = index;
        if (closed.node.body.length === 0) errors.push({ code: 'EMPTY_BLOCK', index: closed.node.idx });
      }
    });
    while (stack.length > 1) {
      const open = stack.pop();
      errors.push({ code: 'MISSING_END', index: open.node.idx });
    }
    errors.sort(function (a, b) { return a.index - b.index; });
    return { ok: errors.length === 0, ast: rootBody, errors: errors };
  }

  /* ---------- Python view ---------- */

  // Returns [{ text, idx, depth }], one per Python line; idx = card position (or -1).
  function toPython(ast) {
    const lines = [];
    const VARS = ['i', 'j', 'k', 'm', 'n', 'p', 'q', 'r', 's'];
    let loopDepth = 0;
    function walk(body, depth) {
      body.forEach(function (node) {
        const pad = '    '.repeat(depth);
        if (node.type === 'action') {
          const call = { FORWARD: 'robot.forward()', LEFT: 'robot.turn_left()',
            RIGHT: 'robot.turn_right()', PICK: 'robot.pick_up()' }[node.op];
          lines.push({ text: pad + call, idx: node.idx, depth: depth });
        } else {
          const head = node.type === 'repeat' ? 'for ' + VARS[Math.min(loopDepth, VARS.length - 1)] + ' in range(' + node.n + '):'
            : node.type === 'if_wall' ? 'if robot.wall_ahead():'
            : 'while not robot.at_goal():';
          lines.push({ text: pad + head, idx: node.idx, depth: depth });
          if (node.body.length === 0) lines.push({ text: pad + '    pass  # empty', idx: node.idx, depth: depth + 1 });
          if (node.type === 'repeat') loopDepth++;
          walk(node.body, depth + 1);
          if (node.type === 'repeat') loopDepth--;
        }
      });
    }
    walk(ast, 0);
    return lines;
  }

  /* ---------- world + simulator ---------- */

  function makeWorld(level) {
    const walls = new Set(level.walls || []);
    return {
      w: level.w, h: level.h, walls: walls,
      isBlocked: function (x, y) {
        return x < 0 || y < 0 || x >= level.w || y >= level.h || walls.has(x + ',' + y);
      }
    };
  }

  // Runs the program. Returns { events, result }.
  // events: [{ kind:'move'|'turn'|'pick'|'check'|'loop', idx, x, y, dir, gems, ... }]
  // result.status: success | crash | not_at_goal | gems_left | no_gem | too_long | invalid
  function simulate(ast, level, options) {
    const maxEvents = (options && options.maxEvents) || MAX_EVENTS;
    const world = makeWorld(level);
    const state = { x: level.start.x, y: level.start.y, dir: level.start.dir,
      gems: (level.gems || []).map(function (g) { return g.x + ',' + g.y; }) };
    const events = [];
    let stop = null;

    function snap(kind, idx, extra) {
      if (events.length >= maxEvents) { if (!stop) stop = { status: 'too_long', idx: idx }; return; }
      const ev = { kind: kind, idx: idx, x: state.x, y: state.y, dir: state.dir, gems: state.gems.slice() };
      if (extra) Object.keys(extra).forEach(function (k) { ev[k] = extra[k]; });
      events.push(ev);
    }
    function atGoal() { return state.x === level.goal.x && state.y === level.goal.y; }
    function wallAhead() { return world.isBlocked(state.x + DX[state.dir], state.y + DY[state.dir]); }

    function exec(body) {
      for (let i = 0; i < body.length && !stop; i++) {
        const node = body[i];
        if (node.type === 'action') {
          if (node.op === 'FORWARD') {
            const nx = state.x + DX[state.dir], ny = state.y + DY[state.dir];
            if (world.isBlocked(nx, ny)) {
              snap('crash', node.idx, { tx: nx, ty: ny });
              stop = { status: 'crash', idx: node.idx, tx: nx, ty: ny };
              return;
            }
            state.x = nx; state.y = ny;
            snap('move', node.idx);
          } else if (node.op === 'LEFT') {
            state.dir = (state.dir + 3) % 4; snap('turn', node.idx);
          } else if (node.op === 'RIGHT') {
            state.dir = (state.dir + 1) % 4; snap('turn', node.idx);
          } else if (node.op === 'PICK') {
            const k = state.x + ',' + state.y;
            const at = state.gems.indexOf(k);
            if (at < 0) { snap('no_gem', node.idx); stop = { status: 'no_gem', idx: node.idx }; return; }
            state.gems.splice(at, 1);
            snap('pick', node.idx);
          }
        } else if (node.type === 'repeat') {
          for (let r = 1; r <= node.n && !stop; r++) {
            snap('loop', node.idx, { iter: r, of: node.n });
            exec(node.body);
          }
        } else if (node.type === 'if_wall') {
          const v = wallAhead();
          snap('check', node.idx, { test: 'wall', value: v });
          if (v) exec(node.body);
        } else if (node.type === 'until_goal') {
          let iter = 0;
          while (!stop) {
            const done = atGoal();
            snap('check', node.idx, { test: 'goal', value: done });
            if (done) break;
            iter++;
            exec(node.body);
          }
        }
      }
    }

    snap('start', -1);
    exec(ast);
    let result;
    if (stop) result = stop;
    else if (!atGoal()) result = { status: 'not_at_goal', idx: -1 };
    else if (state.gems.length > 0) result = { status: 'gems_left', idx: -1, left: state.gems.length };
    else result = { status: 'success', idx: -1 };
    result.x = state.x; result.y = state.y; result.dir = state.dir;
    return { events: events, result: result };
  }

  /* ---------- reading order of detected markers ---------- */

  // markers: [{ id, corners:[{x,y} x4] }] -> [{ id, cx, cy, size, corners }] in reading order:
  // rows top-to-bottom, left-to-right inside a row. Unknown ids are kept so the parser can flag them.
  function orderMarkers(markers) {
    const items = markers.map(function (m) {
      const c = m.corners;
      const cx = (c[0].x + c[1].x + c[2].x + c[3].x) / 4;
      const cy = (c[0].y + c[1].y + c[2].y + c[3].y) / 4;
      let side = 0;
      for (let i = 0; i < 4; i++) {
        const a = c[i], b = c[(i + 1) % 4];
        side += Math.hypot(a.x - b.x, a.y - b.y);
      }
      return { id: m.id, cx: cx, cy: cy, size: side / 4, corners: c };
    });
    if (items.length === 0) return [];
    // The detector can report one printed marker twice (inner and outer edge of its black frame).
    // Two real cards can never have centres closer than half a marker, so keep only the larger one.
    items.sort(function (a, b) { return b.size - a.size; });
    for (let i = 0; i < items.length; i++) {
      for (let j = items.length - 1; j > i; j--) {
        if (Math.hypot(items[i].cx - items[j].cx, items[i].cy - items[j].cy) < items[i].size * 0.5) items.splice(j, 1);
      }
    }
    const sizes = items.map(function (i) { return i.size; }).sort(function (a, b) { return a - b; });
    const median = sizes[Math.floor(sizes.length / 2)];
    items.sort(function (a, b) { return a.cy - b.cy; });
    const rows = [];
    items.forEach(function (it) {
      const row = rows[rows.length - 1];
      if (row && Math.abs(it.cy - row.cy) < median * 0.6) {
        row.items.push(it);
        row.cy = row.items.reduce(function (s, r) { return s + r.cy; }, 0) / row.items.length;
      } else {
        rows.push({ cy: it.cy, items: [it] });
      }
    });
    const out = [];
    rows.forEach(function (r) {
      r.items.sort(function (a, b) { return a.cx - b.cx; });
      r.items.forEach(function (i) { out.push(i); });
    });
    return out;
  }

  /* ---------- levels ---------- */

  function wallsExcept(w, h, open) {
    const keep = new Set(open);
    const walls = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!keep.has(x + ',' + y)) walls.push(x + ',' + y);
    }
    return walls;
  }
  function ids(keys) { return keys.map(function (k) { return KEY_TO_ID[k]; }); }

  const LEVELS = [
    { id: 1, key: 'L1', w: 6, h: 3, start: { x: 0, y: 1, dir: 1 }, goal: { x: 3, y: 1 }, gems: [],
      walls: [], star: 3, concept: 'sequence',
      solution: ids(['FORWARD', 'FORWARD', 'FORWARD']) },
    { id: 2, key: 'L2', w: 6, h: 6, start: { x: 1, y: 4, dir: 0 }, goal: { x: 4, y: 1 }, gems: [],
      walls: ['2,2', '3,2', '2,3', '3,3', '4,3', '0,0', '5,5'], star: 7, concept: 'turns',
      solution: ids(['FORWARD', 'FORWARD', 'FORWARD', 'RIGHT', 'FORWARD', 'FORWARD', 'FORWARD']) },
    { id: 3, key: 'L3', w: 5, h: 5, start: { x: 0, y: 4, dir: 1 }, goal: { x: 4, y: 0 }, gems: [],
      walls: wallsExcept(5, 5, ['0,4', '1,4', '1,3', '2,3', '2,2', '3,2', '3,1', '4,1', '4,0']),
      star: 6, concept: 'loops',
      solution: ids(['REPEAT4', 'FORWARD', 'LEFT', 'FORWARD', 'RIGHT', 'END']) },
    { id: 4, key: 'L4', w: 6, h: 6, start: { x: 0, y: 1, dir: 1 }, goal: { x: 3, y: 4 }, gems: [],
      walls: ['3,0', '4,0', '2,0', '0,3', '1,3', '4,2', '4,3', '5,1'], star: 7, concept: 'debugging',
      starter: ids(['REPEAT3', 'FORWARD', 'END', 'LEFT', 'REPEAT3', 'FORWARD', 'END']),
      solution: ids(['REPEAT3', 'FORWARD', 'END', 'RIGHT', 'REPEAT3', 'FORWARD', 'END']) },
    { id: 5, key: 'L5', w: 6, h: 6, start: { x: 1, y: 1, dir: 1 }, goal: { x: 1, y: 1 },
      gems: [{ x: 4, y: 1 }, { x: 4, y: 4 }, { x: 1, y: 4 }, { x: 1, y: 1 }],
      walls: ['2,2', '3,2', '2,3', '3,3'], star: 7, concept: 'nested loops',
      solution: ids(['REPEAT4', 'REPEAT3', 'FORWARD', 'END', 'PICK', 'RIGHT', 'END']) },
    { id: 6, key: 'L6', w: 6, h: 6, start: { x: 0, y: 0, dir: 1 }, goal: { x: 3, y: 3 }, gems: [],
      walls: wallsExcept(6, 6, (function () {
        const p = [];
        for (let x = 0; x < 6; x++) { p.push(x + ',0'); p.push(x + ',5'); }
        for (let y = 0; y < 6; y++) p.push('5,' + y);
        for (let y = 2; y < 6; y++) p.push('0,' + y);
        for (let x = 0; x < 4; x++) p.push(x + ',2');
        p.push('3,3');
        return p;
      })()),
      star: 6, concept: 'conditionals',
      solution: ids(['UNTIL_GOAL', 'IF_WALL', 'RIGHT', 'END', 'FORWARD', 'END']) }
  ];

  const api = { CARDS: CARDS, CARD_IDS: CARD_IDS, KEY_TO_ID: KEY_TO_ID, DX: DX, DY: DY,
    parse: parse, toPython: toPython, simulate: simulate, orderMarkers: orderMarkers,
    makeWorld: makeWorld, LEVELS: LEVELS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PaperCode = api;
})(typeof self !== 'undefined' ? self : this);
