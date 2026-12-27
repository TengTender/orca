(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TaskStore = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = 1;
  var STORAGE_KEY = 'orca-demo-board:v1';

  var STATUSES = [
    { id: 'todo', label: '待辦', hint: '等待開始' },
    { id: 'in_progress', label: '進行中', hint: '正在處理' },
    { id: 'done', label: '已完成', hint: '準備交付' }
  ];

  var PRIORITIES = [
    { id: 'high', label: '高' },
    { id: 'medium', label: '中' },
    { id: 'low', label: '低' }
  ];

  var STATUS_IDS = STATUSES.map(function (status) {
    return status.id;
  });

  var PRIORITY_IDS = PRIORITIES.map(function (priority) {
    return priority.id;
  });

  var DEFAULT_CATEGORIES = ['功能', '體驗', '測試', '設計', '工程', '實驗'];

  var LIMITS = {
    title: 120,
    description: 600,
    category: 24
  };

  var SEED_TASKS = [
    {
      id: 'seed-1',
      title: '建立專案基線與 Git 倉庫',
      description: '把零依賴的看板雛形、測試與 Orca 設定提交成 main 的第一個基線，讓每個 worktree 都能從同一個起點分支。',
      status: 'done',
      priority: 'high',
      category: '工程',
      createdAt: '2026-12-21T02:00:00.000Z',
      updatedAt: '2026-12-22T08:30:00.000Z'
    },
    {
      id: 'seed-2',
      title: '設計 Orca Demo Board 視覺',
      description: '以暖色紙張、墨綠與珊瑚橘建立清楚的層級，支援淺色與深色主題，並確保手機版仍然好用。',
      status: 'done',
      priority: 'medium',
      category: '設計',
      createdAt: '2026-12-21T03:10:00.000Z',
      updatedAt: '2026-12-23T06:10:00.000Z'
    },
    {
      id: 'seed-3',
      title: '新增任務篩選與搜尋',
      description: '讓使用者依狀態與優先級篩選，也能用關鍵字搜尋標題、描述與分類。',
      status: 'in_progress',
      priority: 'high',
      category: '功能',
      createdAt: '2026-12-24T01:20:00.000Z',
      updatedAt: '2026-12-26T09:45:00.000Z'
    },
    {
      id: 'seed-4',
      title: '補上鍵盤操作與 ARIA 標籤',
      description: '確認所有按鈕都有可讀名稱、焦點樣式清晰，並支援 N 新增任務、/ 搜尋與 Esc 關閉對話框。',
      status: 'in_progress',
      priority: 'medium',
      category: '體驗',
      createdAt: '2026-12-24T04:00:00.000Z',
      updatedAt: '2026-12-26T02:15:00.000Z'
    },
    {
      id: 'seed-5',
      title: '為完成率計算補上單元測試',
      description: '覆蓋空看板、全部完成、部分完成與異常資料，確保解析 localStorage 時不會讓畫面壞掉。',
      status: 'todo',
      priority: 'low',
      category: '測試',
      createdAt: '2026-12-25T02:40:00.000Z',
      updatedAt: '2026-12-25T02:40:00.000Z'
    },
    {
      id: 'seed-6',
      title: '用三個 Agent 並行實作深色模式',
      description: '在三個獨立 worktree 開同一個題目，比較 Claude Code、Codex 與 Cursor CLI 的 diff，再選出最好的方案。',
      status: 'todo',
      priority: 'high',
      category: '實驗',
      createdAt: '2026-12-26T05:00:00.000Z',
      updatedAt: '2026-12-26T05:00:00.000Z'
    }
  ];

  function isNonEmptyString(value) {
    return typeof value === 'string' && value.trim().length > 0;
  }

  function hasOwn(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  function createId() {
    return 'task-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function resolveNow(options) {
    if (options && options.now) {
      if (options.now instanceof Date) {
        return options.now.toISOString();
      }
      return String(options.now);
    }
    return new Date().toISOString();
  }

  function validateStatus(status) {
    if (STATUS_IDS.indexOf(status) === -1) {
      throw new Error('無效的任務狀態：' + status);
    }
  }

  function validatePriority(priority) {
    if (PRIORITY_IDS.indexOf(priority) === -1) {
      throw new Error('無效的優先級：' + priority);
    }
  }

  function cleanTitle(value) {
    if (!isNonEmptyString(value)) {
      throw new Error('任務標題不能空白');
    }
    var title = value.trim();
    if (title.length > LIMITS.title) {
      throw new Error('任務標題不可超過 ' + LIMITS.title + ' 個字元');
    }
    return title;
  }

  function cleanDescription(value) {
    var description = value == null ? '' : String(value).trim();
    if (description.length > LIMITS.description) {
      throw new Error('任務描述不可超過 ' + LIMITS.description + ' 個字元');
    }
    return description;
  }

  function cleanCategory(value) {
    var category = value == null ? '' : String(value).trim();
    if (!category) {
      return '一般';
    }
    if (category.length > LIMITS.category) {
      throw new Error('分類不可超過 ' + LIMITS.category + ' 個字元');
    }
    return category;
  }

  function seedTasks() {
    return SEED_TASKS.map(function (task) {
      return Object.assign({}, task);
    });
  }

  function createInitialState() {
    return { tasks: seedTasks() };
  }

  function createTask(input, options) {
    var data = input || {};
    var status = data.status == null ? 'todo' : data.status;
    var priority = data.priority == null ? 'medium' : data.priority;
    validateStatus(status);
    validatePriority(priority);
    var now = resolveNow(options);
    return {
      id: (options && options.id) || createId(),
      title: cleanTitle(data.title),
      description: cleanDescription(data.description),
      status: status,
      priority: priority,
      category: cleanCategory(data.category),
      createdAt: now,
      updatedAt: now
    };
  }

  function addTask(tasks, input, options) {
    var list = Array.isArray(tasks) ? tasks : [];
    return [createTask(input, options)].concat(list);
  }

  function updateTask(tasks, id, patch, options) {
    var list = Array.isArray(tasks) ? tasks : [];
    var index = -1;
    var i;
    for (i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].id === id) {
        index = i;
        break;
      }
    }
    if (index === -1) {
      return list.slice();
    }

    var current = list[index];
    var data = patch || {};
    var next = Object.assign({}, current);

    if (hasOwn(data, 'title')) {
      next.title = cleanTitle(data.title);
    }
    if (hasOwn(data, 'description')) {
      next.description = cleanDescription(data.description);
    }
    if (hasOwn(data, 'category')) {
      next.category = cleanCategory(data.category);
    }
    if (hasOwn(data, 'status')) {
      validateStatus(data.status);
      next.status = data.status;
    }
    if (hasOwn(data, 'priority')) {
      validatePriority(data.priority);
      next.priority = data.priority;
    }

    next.createdAt = current.createdAt;
    next.id = current.id;
    next.updatedAt = resolveNow(options);

    var copy = list.slice();
    copy[index] = next;
    return copy;
  }

  function deleteTask(tasks, id) {
    var list = Array.isArray(tasks) ? tasks : [];
    return list.filter(function (task) {
      return task && task.id !== id;
    });
  }

  function moveTask(tasks, id, status, options) {
    validateStatus(status);
    var list = Array.isArray(tasks) ? tasks : [];
    var current = null;
    var i;
    for (i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].id === id) {
        current = list[i];
        break;
      }
    }
    if (!current || current.status === status) {
      return list.slice();
    }
    return updateTask(list, id, { status: status }, options);
  }

  function nextStatus(status, direction) {
    var index = STATUS_IDS.indexOf(status);
    if (index === -1) {
      return status;
    }
    var step = direction === 'back' ? -1 : 1;
    var next = Math.max(0, Math.min(STATUS_IDS.length - 1, index + step));
    return STATUS_IDS[next];
  }

  function filterTasks(tasks, filters) {
    var list = Array.isArray(tasks) ? tasks : [];
    var options = filters || {};
    var query = typeof options.query === 'string' ? options.query.trim().toLowerCase() : '';
    var status = options.status || 'all';
    var priority = options.priority || 'all';

    return list.filter(function (task) {
      if (!task) {
        return false;
      }
      if (status !== 'all' && task.status !== status) {
        return false;
      }
      if (priority !== 'all' && task.priority !== priority) {
        return false;
      }
      if (!query) {
        return true;
      }
      var haystack = [task.title, task.description, task.category].join(' ').toLowerCase();
      return haystack.indexOf(query) !== -1;
    });
  }

  function getStats(tasks) {
    var list = Array.isArray(tasks) ? tasks : [];
    var stats = { total: list.length, todo: 0, inProgress: 0, done: 0, completionRate: 0 };
    var i;
    for (i = 0; i < list.length; i += 1) {
      var task = list[i];
      if (!task) {
        continue;
      }
      if (task.status === 'todo') {
        stats.todo += 1;
      } else if (task.status === 'in_progress') {
        stats.inProgress += 1;
      } else if (task.status === 'done') {
        stats.done += 1;
      }
    }
    stats.completionRate = stats.total ? Math.round((stats.done * 100) / stats.total) : 0;
    return stats;
  }

  function normalizeTask(task, fallbackNow) {
    if (!task || typeof task !== 'object' || !isNonEmptyString(task.title)) {
      return null;
    }
    var fallback = fallbackNow || new Date().toISOString();
    var status = STATUS_IDS.indexOf(task.status) !== -1 ? task.status : 'todo';
    var priority = PRIORITY_IDS.indexOf(task.priority) !== -1 ? task.priority : 'medium';
    var title = task.title.trim().slice(0, LIMITS.title);
    var description = task.description == null ? '' : String(task.description).trim().slice(0, LIMITS.description);
    var category = isNonEmptyString(task.category) ? task.category.trim().slice(0, LIMITS.category) : '一般';
    var id = isNonEmptyString(task.id) ? String(task.id) : createId();
    var createdAt = isNonEmptyString(task.createdAt) ? task.createdAt : fallback;
    var updatedAt = isNonEmptyString(task.updatedAt) ? task.updatedAt : createdAt;

    return {
      id: id,
      title: title,
      description: description,
      status: status,
      priority: priority,
      category: category,
      createdAt: createdAt,
      updatedAt: updatedAt
    };
  }

  function parseState(raw) {
    if (raw == null || raw === '') {
      return createInitialState();
    }
    var parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      return createInitialState();
    }

    var list = null;
    if (Array.isArray(parsed)) {
      list = parsed;
    } else if (parsed && Array.isArray(parsed.tasks)) {
      list = parsed.tasks;
    }
    if (!list) {
      return createInitialState();
    }

    var now = new Date().toISOString();
    var tasks = list.map(function (task) {
      return normalizeTask(task, now);
    }).filter(function (task) {
      return task !== null;
    });

    return { tasks: tasks };
  }

  function serializeState(state) {
    var tasks = state && Array.isArray(state.tasks) ? state.tasks : [];
    return JSON.stringify({ version: VERSION, tasks: tasks });
  }

  function exportPayload(tasks, options) {
    var list = Array.isArray(tasks) ? tasks : [];
    return {
      app: 'orca-demo-board',
      version: VERSION,
      exportedAt: resolveNow(options),
      tasks: list.map(function (task) {
        return Object.assign({}, task);
      })
    };
  }

  function serializeExport(tasks, options) {
    return JSON.stringify(exportPayload(tasks, options), null, 2) + '\n';
  }

  function importState(raw) {
    var text = typeof raw === 'string' ? raw.trim() : '';
    if (!text) {
      throw new Error('匯入檔案是空的');
    }

    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      throw new Error('匯入檔案不是有效的 JSON');
    }

    var list = null;
    if (Array.isArray(parsed)) {
      list = parsed;
    } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.tasks)) {
      list = parsed.tasks;
    }
    if (!list) {
      throw new Error('匯入檔案缺少 tasks 陣列');
    }

    var now = resolveNow();
    var seen = {};
    var result = [];
    var i;
    for (i = 0; i < list.length; i += 1) {
      var item = list[i];
      try {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          throw new Error('任務格式無效');
        }
        var title = cleanTitle(item.title);
        var status = item.status == null ? 'todo' : item.status;
        validateStatus(status);
        var priority = item.priority == null ? 'medium' : item.priority;
        validatePriority(priority);
        var id = isNonEmptyString(item.id) ? String(item.id).trim() : createId();
        if (seen[id]) {
          throw new Error('任務 id 重複：' + id);
        }
        seen[id] = true;
        var createdAt = isNonEmptyString(item.createdAt) ? item.createdAt : now;
        var updatedAt = isNonEmptyString(item.updatedAt) ? item.updatedAt : createdAt;
        result.push({
          id: id,
          title: title,
          description: cleanDescription(item.description),
          status: status,
          priority: priority,
          category: cleanCategory(item.category),
          createdAt: createdAt,
          updatedAt: updatedAt
        });
      } catch (error) {
        throw new Error('第 ' + (i + 1) + ' 筆任務：' + error.message);
      }
    }

    return { tasks: result };
  }

  return {
    VERSION: VERSION,
    STORAGE_KEY: STORAGE_KEY,
    STATUSES: STATUSES,
    PRIORITIES: PRIORITIES,
    STATUS_IDS: STATUS_IDS,
    PRIORITY_IDS: PRIORITY_IDS,
    DEFAULT_CATEGORIES: DEFAULT_CATEGORIES,
    LIMITS: LIMITS,
    seedTasks: seedTasks,
    createInitialState: createInitialState,
    createTask: createTask,
    addTask: addTask,
    updateTask: updateTask,
    deleteTask: deleteTask,
    moveTask: moveTask,
    nextStatus: nextStatus,
    filterTasks: filterTasks,
    getStats: getStats,
    normalizeTask: normalizeTask,
    parseState: parseState,
    serializeState: serializeState,
    exportPayload: exportPayload,
    serializeExport: serializeExport,
    importState: importState
  };
});
