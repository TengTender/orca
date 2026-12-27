'use strict';

var assert = require('assert');
var Store = require('../src/task-store.js');

var passed = 0;
var failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ✓ ' + name);
  } catch (error) {
    failed += 1;
    console.error('  ✗ ' + name);
    console.error('    ' + (error && error.stack ? error.stack : error));
  }
}

function expectThrow(fn, pattern) {
  assert.throws(fn, function (error) {
    return error instanceof Error && pattern.test(error.message);
  });
}

var NOW = '2026-12-27T10:00:00.000Z';

console.log('task-store');

test('exports the documented state contract', function () {
  assert.strictEqual(Store.VERSION, 1);
  assert.strictEqual(Store.STORAGE_KEY, 'orca-demo-board:v1');
  assert.deepStrictEqual(Store.STATUS_IDS, ['todo', 'in_progress', 'done']);
  assert.deepStrictEqual(Store.PRIORITY_IDS, ['high', 'medium', 'low']);
  assert.strictEqual(Store.LIMITS.title, 120);
});

test('seedTasks returns six valid, independent tasks', function () {
  var seeds = Store.seedTasks();
  assert.strictEqual(seeds.length, 6);
  var ids = {};
  seeds.forEach(function (task) {
    assert.ok(task.id);
    assert.ok(!ids[task.id], 'seed ids should be unique');
    ids[task.id] = true;
    assert.ok(Store.STATUS_IDS.indexOf(task.status) !== -1);
    assert.ok(Store.PRIORITY_IDS.indexOf(task.priority) !== -1);
    assert.strictEqual(typeof task.title, 'string');
    assert.ok(task.title.length > 0);
  });
  seeds[0].title = 'changed';
  assert.notStrictEqual(Store.seedTasks()[0].title, 'changed');
});

test('createInitialState returns seeded tasks', function () {
  var state = Store.createInitialState();
  assert.strictEqual(state.tasks.length, 6);
  assert.strictEqual(state.tasks[0].id, 'seed-1');
});

test('createTask trims fields and applies defaults', function () {
  var task = Store.createTask({
    title: '  新增匯出功能  ',
    description: '  匯出 JSON  '
  }, { id: 'task-1', now: NOW });
  assert.deepStrictEqual(task, {
    id: 'task-1',
    title: '新增匯出功能',
    description: '匯出 JSON',
    status: 'todo',
    priority: 'medium',
    category: '一般',
    createdAt: NOW,
    updatedAt: NOW
  });
});

test('createTask accepts explicit status, priority and category', function () {
  var task = Store.createTask({
    title: '補測試',
    description: '',
    status: 'in_progress',
    priority: 'high',
    category: ' 測試 '
  }, { now: new Date(NOW) });
  assert.strictEqual(task.status, 'in_progress');
  assert.strictEqual(task.priority, 'high');
  assert.strictEqual(task.category, '測試');
  assert.strictEqual(task.createdAt, NOW);
  assert.ok(/^task-/.test(task.id));
});

test('createTask rejects invalid input', function () {
  expectThrow(function () { Store.createTask({ title: '   ' }); }, /標題不能空白/);
  expectThrow(function () { Store.createTask({}); }, /標題不能空白/);
  expectThrow(function () { Store.createTask({ title: new Array(122).join('a') }); }, /不可超過 120/);
  expectThrow(function () { Store.createTask({ title: 'ok', description: new Array(602).join('b') }); }, /不可超過 600/);
  expectThrow(function () { Store.createTask({ title: 'ok', category: new Array(26).join('c') }); }, /不可超過 24/);
  expectThrow(function () { Store.createTask({ title: 'ok', status: 'blocked' }); }, /無效的任務狀態/);
  expectThrow(function () { Store.createTask({ title: 'ok', priority: 'urgent' }); }, /無效的優先級/);
});

test('addTask prepends without mutating the original list', function () {
  var original = [{ id: 'old', title: '舊任務' }];
  var next = Store.addTask(original, { title: '新任務' }, { id: 'new', now: NOW });
  assert.strictEqual(next.length, 2);
  assert.strictEqual(next[0].id, 'new');
  assert.strictEqual(original.length, 1);
  assert.strictEqual(original[0].id, 'old');
});

test('updateTask changes allowed fields and preserves identity', function () {
  var tasks = Store.seedTasks();
  var before = tasks[2];
  var next = Store.updateTask(tasks, before.id, {
    title: '  更新後的標題  ',
    description: '新的描述',
    status: 'done',
    priority: 'low',
    category: '文件'
  }, { now: NOW });

  assert.strictEqual(next.length, tasks.length);
  var updated = next[2];
  assert.strictEqual(updated.id, before.id);
  assert.strictEqual(updated.title, '更新後的標題');
  assert.strictEqual(updated.description, '新的描述');
  assert.strictEqual(updated.status, 'done');
  assert.strictEqual(updated.priority, 'low');
  assert.strictEqual(updated.category, '文件');
  assert.strictEqual(updated.createdAt, before.createdAt);
  assert.strictEqual(updated.updatedAt, NOW);
  assert.strictEqual(tasks[2].title, before.title, 'original task should not mutate');
});

test('updateTask ignores identity fields in the patch', function () {
  var tasks = Store.seedTasks();
  var next = Store.updateTask(tasks, 'seed-1', {
    id: 'hacked',
    createdAt: '1999-01-01T00:00:00.000Z',
    title: '安全更新'
  }, { now: NOW });
  assert.strictEqual(next[0].id, 'seed-1');
  assert.strictEqual(next[0].createdAt, tasks[0].createdAt);
  assert.strictEqual(next[0].title, '安全更新');
});

test('updateTask validates patched fields and handles unknown ids', function () {
  var tasks = Store.seedTasks();
  expectThrow(function () { Store.updateTask(tasks, 'seed-1', { title: '' }); }, /標題不能空白/);
  expectThrow(function () { Store.updateTask(tasks, 'seed-1', { status: 'nope' }); }, /無效的任務狀態/);
  expectThrow(function () { Store.updateTask(tasks, 'seed-1', { priority: 'nope' }); }, /無效的優先級/);
  var missing = Store.updateTask(tasks, 'does-not-exist', { title: 'x' });
  assert.deepStrictEqual(missing, tasks);
  assert.notStrictEqual(missing, tasks);
});

test('moveTask updates status and timestamp, and no-ops on same status', function () {
  var tasks = Store.seedTasks();
  var task = tasks[4];
  var moved = Store.moveTask(tasks, task.id, 'in_progress', { now: NOW });
  assert.strictEqual(moved[4].status, 'in_progress');
  assert.strictEqual(moved[4].updatedAt, NOW);
  assert.strictEqual(tasks[4].status, 'todo');

  var same = Store.moveTask(moved, task.id, 'in_progress', { now: '2026-12-28T00:00:00.000Z' });
  assert.strictEqual(same[4].updatedAt, NOW);
  assert.notStrictEqual(same, moved);
  expectThrow(function () { Store.moveTask(tasks, task.id, 'blocked'); }, /無效的任務狀態/);
});

test('nextStatus walks the board and clamps at both ends', function () {
  assert.strictEqual(Store.nextStatus('todo', 'forward'), 'in_progress');
  assert.strictEqual(Store.nextStatus('in_progress', 'forward'), 'done');
  assert.strictEqual(Store.nextStatus('done', 'forward'), 'done');
  assert.strictEqual(Store.nextStatus('done', 'back'), 'in_progress');
  assert.strictEqual(Store.nextStatus('in_progress', 'back'), 'todo');
  assert.strictEqual(Store.nextStatus('todo', 'back'), 'todo');
  assert.strictEqual(Store.nextStatus('unknown', 'forward'), 'unknown');
});

test('deleteTask removes a task without mutating the original list', function () {
  var tasks = Store.seedTasks();
  var next = Store.deleteTask(tasks, 'seed-3');
  assert.strictEqual(next.length, tasks.length - 1);
  assert.strictEqual(tasks.length, 6);
  assert.strictEqual(next.filter(function (task) { return task.id === 'seed-3'; }).length, 0);
  var unknown = Store.deleteTask(tasks, 'missing');
  assert.deepStrictEqual(unknown, tasks);
});

test('filterTasks searches title, description and category case-insensitively', function () {
  var tasks = [
    { id: '1', title: 'Build Orca demo', description: 'browser flow', category: '功能', status: 'todo', priority: 'high' },
    { id: '2', title: 'Fix layout', description: 'MOBILE responsive', category: '體驗', status: 'done', priority: 'low' },
    { id: '3', title: 'Write tests', description: 'cover parseState', category: 'Test', status: 'in_progress', priority: 'high' }
  ];
  assert.deepStrictEqual(ids(Store.filterTasks(tasks, { query: 'orca' })), ['1']);
  assert.deepStrictEqual(ids(Store.filterTasks(tasks, { query: 'mobile' })), ['2']);
  assert.deepStrictEqual(ids(Store.filterTasks(tasks, { query: 'test' })), ['3']);
  assert.deepStrictEqual(ids(Store.filterTasks(tasks, { query: '  demo  ' })), ['1']);
  assert.deepStrictEqual(ids(Store.filterTasks(tasks, { query: 'zzz' })), []);
  assert.deepStrictEqual(ids(Store.filterTasks(tasks, {})), ['1', '2', '3']);
  assert.strictEqual(Store.filterTasks(tasks, { query: 'orca' })[0], tasks[0]);
});

test('filterTasks combines status and priority filters', function () {
  var tasks = Store.seedTasks();
  assert.strictEqual(Store.filterTasks(tasks, { status: 'todo' }).length, 2);
  assert.strictEqual(Store.filterTasks(tasks, { priority: 'high' }).length, 3);
  assert.deepStrictEqual(ids(Store.filterTasks(tasks, { status: 'todo', priority: 'high' })), ['seed-6']);
  assert.strictEqual(Store.filterTasks(tasks, { status: 'done', priority: 'low' }).length, 0);
});

test('getStats counts statuses and rounds completion rate', function () {
  var seeds = Store.seedTasks();
  var stats = Store.getStats(seeds);
  assert.deepStrictEqual(stats, { total: 6, todo: 2, inProgress: 2, done: 2, completionRate: 33 });

  var oneOfThree = [
    { status: 'done' },
    { status: 'todo' },
    { status: 'in_progress' }
  ];
  assert.deepStrictEqual(Store.getStats(oneOfThree), { total: 3, todo: 1, inProgress: 1, done: 1, completionRate: 33 });
  assert.deepStrictEqual(Store.getStats([]), { total: 0, todo: 0, inProgress: 0, done: 0, completionRate: 0 });
  assert.deepStrictEqual(Store.getStats(null), { total: 0, todo: 0, inProgress: 0, done: 0, completionRate: 0 });
});

test('parseState returns seeds for missing or corrupted storage', function () {
  assert.strictEqual(Store.parseState(null).tasks.length, 6);
  assert.strictEqual(Store.parseState('').tasks.length, 6);
  assert.strictEqual(Store.parseState('{not json').tasks.length, 6);
  assert.strictEqual(Store.parseState('{}').tasks.length, 6);
  assert.strictEqual(Store.parseState('{"tasks":"nope"}').tasks.length, 6);
});

test('parseState preserves an intentionally empty board', function () {
  assert.deepStrictEqual(Store.parseState('{"version":1,"tasks":[]}'), { tasks: [] });
  assert.deepStrictEqual(Store.parseState('[]'), { tasks: [] });
});

test('parseState accepts legacy arrays and normalizes invalid tasks', function () {
  var raw = JSON.stringify([
    { id: 'a', title: '  Valid task  ', status: 'weird', priority: 'weird', category: '' },
    { id: 'b', title: '   ' },
    null,
    { id: 'c', title: 'Another', description: 123, status: 'done', priority: 'high', category: '測試', createdAt: '2026-01-01T00:00:00.000Z' }
  ]);
  var state = Store.parseState(raw);
  assert.strictEqual(state.tasks.length, 2);
  assert.strictEqual(state.tasks[0].id, 'a');
  assert.strictEqual(state.tasks[0].title, 'Valid task');
  assert.strictEqual(state.tasks[0].status, 'todo');
  assert.strictEqual(state.tasks[0].priority, 'medium');
  assert.strictEqual(state.tasks[0].category, '一般');
  assert.strictEqual(state.tasks[1].description, '123');
  assert.strictEqual(state.tasks[1].updatedAt, state.tasks[1].createdAt);
  assert.ok(state.tasks[0].createdAt);
  assert.ok(state.tasks[0].updatedAt);
});

test('parseState truncates oversized normalized fields', function () {
  var raw = JSON.stringify({
    tasks: [{
      id: 'big',
      title: new Array(140).join('x'),
      description: new Array(700).join('y'),
      category: new Array(30).join('z')
    }]
  });
  var task = Store.parseState(raw).tasks[0];
  assert.strictEqual(task.title.length, Store.LIMITS.title);
  assert.strictEqual(task.description.length, Store.LIMITS.description);
  assert.strictEqual(task.category.length, Store.LIMITS.category);
});

test('serializeState and parseState round-trip tasks', function () {
  var tasks = Store.seedTasks();
  var json = Store.serializeState({ tasks: tasks });
  var parsed = JSON.parse(json);
  assert.strictEqual(parsed.version, 1);
  assert.strictEqual(parsed.tasks.length, 6);
  assert.deepStrictEqual(Store.parseState(json).tasks, tasks);
  assert.deepStrictEqual(JSON.parse(Store.serializeState(null)).tasks, []);
});

test('exportPayload includes metadata and clones tasks', function () {
  var tasks = Store.seedTasks();
  var payload = Store.exportPayload(tasks, { now: NOW });
  assert.strictEqual(payload.app, 'orca-demo-board');
  assert.strictEqual(payload.version, 1);
  assert.strictEqual(payload.exportedAt, NOW);
  assert.strictEqual(payload.tasks.length, 6);
  assert.deepStrictEqual(payload.tasks, tasks);
  assert.notStrictEqual(payload.tasks[0], tasks[0]);
  payload.tasks[0].title = 'changed';
  assert.notStrictEqual(tasks[0].title, 'changed');
  assert.deepStrictEqual(Store.exportPayload(null, { now: NOW }).tasks, []);
});

test('serializeExport writes pretty JSON with a trailing newline', function () {
  var tasks = Store.seedTasks();
  var json = Store.serializeExport(tasks, { now: NOW });
  assert.ok(/\n$/.test(json));
  assert.ok(json.indexOf('\n  "tasks"') !== -1);
  var parsed = JSON.parse(json);
  assert.strictEqual(parsed.exportedAt, NOW);
  assert.strictEqual(parsed.tasks.length, 6);
});

test('importState accepts the exported format', function () {
  var tasks = Store.seedTasks();
  var json = Store.serializeExport(tasks, { now: NOW });
  var state = Store.importState(json);
  assert.deepStrictEqual(state.tasks, tasks);
});

test('importState accepts legacy arrays and normalizes defaults', function () {
  var raw = JSON.stringify([
    {
      title: '  Imported task  ',
      description: '  from a file  ',
      status: 'done',
      priority: 'high',
      category: '   ',
      createdAt: '2026-01-01T00:00:00.000Z'
    }
  ]);
  var state = Store.importState(raw);
  assert.strictEqual(state.tasks.length, 1);
  var task = state.tasks[0];
  assert.ok(/^task-/.test(task.id));
  assert.strictEqual(task.title, 'Imported task');
  assert.strictEqual(task.description, 'from a file');
  assert.strictEqual(task.status, 'done');
  assert.strictEqual(task.priority, 'high');
  assert.strictEqual(task.category, '一般');
  assert.strictEqual(task.createdAt, '2026-01-01T00:00:00.000Z');
  assert.strictEqual(task.updatedAt, '2026-01-01T00:00:00.000Z');
});

test('importState trims ids and gives missing fields unique defaults', function () {
  var raw = JSON.stringify([
    { id: '  keep-me  ', title: 'First' },
    { title: 'Second without id' }
  ]);
  var state = Store.importState(raw);
  assert.strictEqual(state.tasks[0].id, 'keep-me');
  assert.strictEqual(state.tasks[0].status, 'todo');
  assert.strictEqual(state.tasks[0].priority, 'medium');
  assert.ok(state.tasks[1].id);
  assert.notStrictEqual(state.tasks[1].id, state.tasks[0].id);
  assert.ok(/^task-/.test(state.tasks[1].id));
  assert.ok(state.tasks[1].createdAt);
  assert.strictEqual(state.tasks[1].updatedAt, state.tasks[1].createdAt);
});

test('importState preserves an intentionally empty board', function () {
  assert.deepStrictEqual(Store.importState('{"version":1,"tasks":[]}'), { tasks: [] });
  assert.deepStrictEqual(Store.importState('[]'), { tasks: [] });
});

test('importState rejects empty or non-JSON input', function () {
  expectThrow(function () { Store.importState(''); }, /匯入檔案是空的/);
  expectThrow(function () { Store.importState('   '); }, /匯入檔案是空的/);
  expectThrow(function () { Store.importState(null); }, /匯入檔案是空的/);
  expectThrow(function () { Store.importState('{not json'); }, /不是有效的 JSON/);
  expectThrow(function () { Store.importState('{}'); }, /缺少 tasks 陣列/);
  expectThrow(function () { Store.importState('{"tasks":"nope"}'); }, /缺少 tasks 陣列/);
  expectThrow(function () { Store.importState('null'); }, /缺少 tasks 陣列/);
  expectThrow(function () { Store.importState('42'); }, /缺少 tasks 陣列/);
});

test('importState rejects invalid tasks with a row number', function () {
  expectThrow(function () {
    Store.importState(JSON.stringify({ tasks: [{ title: 'ok' }, { title: '   ' }] }));
  }, /第 2 筆任務：任務標題不能空白/);
  expectThrow(function () {
    Store.importState(JSON.stringify({ tasks: [null] }));
  }, /第 1 筆任務：任務格式無效/);
  expectThrow(function () {
    Store.importState(JSON.stringify({ tasks: [{ title: 'ok', status: 'blocked' }] }));
  }, /第 1 筆任務：無效的任務狀態/);
  expectThrow(function () {
    Store.importState(JSON.stringify({ tasks: [{ title: 'ok', priority: 'urgent' }] }));
  }, /第 1 筆任務：無效的優先級/);
  expectThrow(function () {
    Store.importState(JSON.stringify({ tasks: [{ id: 'dup', title: 'A' }, { id: 'dup', title: 'B' }] }));
  }, /第 2 筆任務：任務 id 重複/);
  expectThrow(function () {
    Store.importState(JSON.stringify({ tasks: [{ title: new Array(140).join('x') }] }));
  }, /第 1 筆任務：任務標題不可超過 120/);
});

function ids(tasks) {
  return tasks.map(function (task) {
    return task.id;
  });
}

console.log('');
if (failed > 0) {
  console.error(failed + ' failed, ' + passed + ' passed');
  process.exitCode = 1;
} else {
  console.log(passed + ' passed');
}
