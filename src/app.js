(function () {
  'use strict';

  var Store = window.TaskStore;

  var themeToggle = document.getElementById('theme-toggle');
  var themeIcon = document.getElementById('theme-icon');
  var searchInput = document.getElementById('search-input');
  var statusFilter = document.getElementById('status-filter');
  var priorityFilter = document.getElementById('priority-filter');
  var clearFiltersButton = document.getElementById('clear-filters');
  var exportButton = document.getElementById('export-json');
  var importButton = document.getElementById('import-json');
  var importFileInput = document.getElementById('import-file');
  var resetDemoButton = document.getElementById('reset-demo');
  var addTaskButton = document.getElementById('add-task');
  var visibleSummary = document.getElementById('visible-summary');
  var filterSummary = document.getElementById('filter-summary');
  var board = document.getElementById('board');

  var heroRate = document.getElementById('hero-rate');
  var heroProgressbar = document.getElementById('hero-progressbar');
  var heroProgress = document.getElementById('hero-progress');
  var heroSummary = document.getElementById('hero-summary');
  var heroTodo = document.getElementById('hero-todo');
  var heroProgressCount = document.getElementById('hero-progress-count');
  var heroDone = document.getElementById('hero-done');

  var statTotal = document.getElementById('stat-total');
  var statTodo = document.getElementById('stat-todo');
  var statProgress = document.getElementById('stat-progress');
  var statDone = document.getElementById('stat-done');

  var dialog = document.getElementById('task-dialog');
  var taskForm = document.getElementById('task-form');
  var dialogTitle = document.getElementById('dialog-title');
  var dialogClose = document.getElementById('dialog-close');
  var dialogCancel = document.getElementById('dialog-cancel');
  var dialogSubmit = document.getElementById('dialog-submit');
  var titleInput = document.getElementById('task-title');
  var descriptionInput = document.getElementById('task-description');
  var statusSelect = document.getElementById('task-status');
  var prioritySelect = document.getElementById('task-priority');
  var categoryInput = document.getElementById('task-category');
  var categoryOptions = document.getElementById('category-options');
  var titleError = document.getElementById('title-error');

  var toast = document.getElementById('toast');
  var toastMessage = document.getElementById('toast-message');
  var toastAction = document.getElementById('toast-action');

  var filters = { query: '', status: 'all', priority: 'all' };
  var editingId = null;
  var draggedId = null;
  var toastTimer = null;
  var toastActionHandler = null;
  var tasks = loadTasks();

  /* ------------------------------------------------------------------------
     Persistence & theme
     ------------------------------------------------------------------------ */

  function loadTasks() {
    var raw = null;
    try {
      raw = window.localStorage.getItem(Store.STORAGE_KEY);
    } catch (error) {
      raw = null;
    }
    return Store.parseState(raw).tasks;
  }

  function persist() {
    try {
      window.localStorage.setItem(Store.STORAGE_KEY, Store.serializeState({ tasks: tasks }));
    } catch (error) {
      /* The board still works in memory if storage is blocked. */
    }
  }

  function applyTheme(theme) {
    var next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    themeIcon.textContent = next === 'dark' ? '☀' : '☾';
    var label = next === 'dark' ? '切換為淺色主題' : '切換為深色主題';
    themeToggle.setAttribute('aria-label', label);
    themeToggle.setAttribute('title', label);
    try {
      window.localStorage.setItem('orca-demo-theme', next);
    } catch (error) {
      /* Theme still applies for the current page. */
    }
  }

  /* ------------------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------------------ */

  function createElement(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text != null) {
      node.textContent = text;
    }
    return node;
  }

  function summarize(text, limit) {
    var value = String(text || '').trim();
    var max = limit || 18;
    return value.length > max ? value.slice(0, max) + '…' : value;
  }

  function statusLabel(id) {
    var i;
    for (i = 0; i < Store.STATUSES.length; i += 1) {
      if (Store.STATUSES[i].id === id) {
        return Store.STATUSES[i].label;
      }
    }
    return id;
  }

  function priorityLabel(id) {
    var i;
    for (i = 0; i < Store.PRIORITIES.length; i += 1) {
      if (Store.PRIORITIES[i].id === id) {
        return Store.PRIORITIES[i].label;
      }
    }
    return id;
  }

  function findTask(id) {
    var i;
    for (i = 0; i < tasks.length; i += 1) {
      if (tasks[i].id === id) {
        return tasks[i];
      }
    }
    return null;
  }

  function formatDate(iso) {
    var date = new Date(iso);
    if (isNaN(date.getTime())) {
      return '—';
    }
    try {
      return new Intl.DateTimeFormat('zh-Hant', { month: 'short', day: 'numeric' }).format(date);
    } catch (error) {
      return iso.slice(0, 10);
    }
  }

  function hasActiveFilters() {
    return filters.query.trim() !== '' || filters.status !== 'all' || filters.priority !== 'all';
  }

  function syncStatusButtons() {
    var buttons = statusFilter.querySelectorAll('button[data-status]');
    var i;
    for (i = 0; i < buttons.length; i += 1) {
      var isActive = buttons[i].getAttribute('data-status') === filters.status;
      buttons[i].classList.toggle('is-active', isActive);
      buttons[i].setAttribute('aria-pressed', isActive ? 'true' : 'false');
    }
  }

  function resetFilterControls() {
    filters = { query: '', status: 'all', priority: 'all' };
    searchInput.value = '';
    priorityFilter.value = 'all';
    syncStatusButtons();
  }

  /* ------------------------------------------------------------------------
     Toast
     ------------------------------------------------------------------------ */

  function hideToast() {
    window.clearTimeout(toastTimer);
    toast.classList.remove('is-visible');
    window.setTimeout(function () {
      if (!toast.classList.contains('is-visible')) {
        toast.hidden = true;
      }
    }, 180);
  }

  function showToast(message, actionLabel, onAction, tone) {
    window.clearTimeout(toastTimer);
    toastActionHandler = typeof onAction === 'function' ? onAction : null;
    toast.classList.toggle('toast--error', tone === 'error');
    toastMessage.textContent = message;
    if (actionLabel && toastActionHandler) {
      toastAction.textContent = actionLabel;
      toastAction.hidden = false;
    } else {
      toastAction.hidden = true;
      toastAction.textContent = '';
    }
    toast.hidden = false;
    window.requestAnimationFrame(function () {
      toast.classList.add('is-visible');
    });
    toastTimer = window.setTimeout(hideToast, actionLabel ? 6000 : 3400);
  }

  toastAction.addEventListener('click', function () {
    var handler = toastActionHandler;
    toastActionHandler = null;
    hideToast();
    if (handler) {
      handler();
    }
  });

  /* ------------------------------------------------------------------------
     Stats & summary
     ------------------------------------------------------------------------ */

  function renderStats(stats) {
    heroRate.textContent = stats.completionRate + '%';
    heroProgress.style.width = stats.completionRate + '%';
    heroProgressbar.setAttribute('aria-valuenow', String(stats.completionRate));
    heroSummary.textContent = stats.total
      ? '共 ' + stats.total + ' 個任務，已完成 ' + stats.done + ' 個。'
      : '看板目前沒有任務，先新增一個吧。';
    heroTodo.textContent = String(stats.todo);
    heroProgressCount.textContent = String(stats.inProgress);
    heroDone.textContent = String(stats.done);

    statTotal.textContent = String(stats.total);
    statTodo.textContent = String(stats.todo);
    statProgress.textContent = String(stats.inProgress);
    statDone.textContent = String(stats.done);
  }

  function renderSummary(visibleCount) {
    if (hasActiveFilters()) {
      var pieces = [];
      if (filters.query.trim()) {
        pieces.push('關鍵字「' + filters.query.trim() + '」');
      }
      if (filters.status !== 'all') {
        pieces.push('狀態：' + statusLabel(filters.status));
      }
      if (filters.priority !== 'all') {
        pieces.push('優先級：' + priorityLabel(filters.priority));
      }
      visibleSummary.textContent = '找到 ' + visibleCount + ' 個符合條件的任務';
      filterSummary.textContent = pieces.join(' · ') + '（共 ' + tasks.length + ' 個）';
      clearFiltersButton.hidden = false;
    } else {
      visibleSummary.textContent = '顯示全部 ' + tasks.length + ' 個任務';
      filterSummary.textContent = '拖曳卡片或使用按鈕來推進狀態';
      clearFiltersButton.hidden = true;
    }
  }

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */

  function renderCard(task) {
    var card = createElement('article', 'task-card priority-' + task.priority);
    card.draggable = true;
    card.dataset.id = task.id;
    card.setAttribute('aria-label', '任務：' + task.title);

    var meta = createElement('div', 'task-card__meta');
    meta.appendChild(createElement('span', 'priority-badge', priorityLabel(task.priority) + '優先'));
    meta.appendChild(createElement('span', 'category-tag', '#' + task.category));
    card.appendChild(meta);

    card.appendChild(createElement('h3', 'task-card__title', task.title));

    if (task.description) {
      card.appendChild(createElement('p', 'task-card__description', task.description));
    }

    var footer = createElement('div', 'task-card__footer');
    var date = createElement('span', 'task-card__date', formatDate(task.updatedAt));
    date.setAttribute('title', '最後更新：' + task.updatedAt);
    footer.appendChild(date);

    var actions = createElement('div', 'task-card__actions');

    if (task.status === 'todo') {
      actions.appendChild(cardActionButton('forward', '開始 →', '將任務移至進行中'));
    } else if (task.status === 'in_progress') {
      actions.appendChild(cardActionButton('back', '← 退回', '將任務退回待辦'));
      actions.appendChild(cardActionButton('forward', '完成 ✓', '將任務標記為已完成'));
    } else {
      actions.appendChild(cardActionButton('back', '↺ 重開', '將任務重新開啟為進行中'));
    }

    var edit = cardActionButton('edit', '✎', '編輯任務：' + task.title);
    edit.classList.add('card-action--icon');
    edit.setAttribute('title', '編輯');
    actions.appendChild(edit);

    var remove = cardActionButton('delete', '✕', '刪除任務：' + task.title);
    remove.classList.add('card-action--icon', 'card-action--danger');
    remove.setAttribute('title', '刪除');
    actions.appendChild(remove);

    footer.appendChild(actions);
    card.appendChild(footer);

    card.addEventListener('dragstart', function (event) {
      draggedId = task.id;
      card.classList.add('is-dragging');
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        try {
          event.dataTransfer.setData('text/plain', task.id);
        } catch (error) {
          /* Some browsers restrict custom data; draggedId still works. */
        }
      }
    });

    card.addEventListener('dragend', function () {
      draggedId = null;
      card.classList.remove('is-dragging');
    });

    return card;
  }

  function cardActionButton(action, text, ariaLabel) {
    var button = createElement('button', 'card-action', text);
    button.type = 'button';
    button.dataset.action = action;
    button.setAttribute('aria-label', ariaLabel);
    return button;
  }

  function renderColumn(status, columnTasks) {
    var column = createElement('section', 'column column--' + status.id);
    column.dataset.status = status.id;

    var header = createElement('header', 'column__header');
    var titleWrap = createElement('div', 'column__title-wrap');
    var dot = createElement('span', 'column__dot');
    dot.setAttribute('aria-hidden', 'true');
    var title = createElement('h3', 'column__title', status.label);
    title.id = 'column-title-' + status.id;
    column.setAttribute('aria-labelledby', title.id);
    titleWrap.appendChild(dot);
    titleWrap.appendChild(title);
    titleWrap.appendChild(createElement('span', 'column__hint', status.hint));

    var count = createElement('span', 'column__count', String(columnTasks.length));
    count.setAttribute('aria-label', columnTasks.length + ' 個任務');

    header.appendChild(titleWrap);
    header.appendChild(count);

    var body = createElement('div', 'column__body');
    body.dataset.dropzone = status.id;

    if (!columnTasks.length) {
      var empty = createElement('div', 'column__empty');
      if (hasActiveFilters()) {
        empty.appendChild(createElement('strong', null, '沒有符合條件的任務'));
        empty.appendChild(createElement('span', null, '調整搜尋或篩選條件試試看。'));
      } else {
        empty.appendChild(createElement('strong', null, '這個欄位還沒有任務'));
        empty.appendChild(createElement('span', null, '新增一個任務，或把卡片拖到這裡。'));
        var emptyAdd = createElement('button', 'text-button', '＋ 新增任務');
        emptyAdd.type = 'button';
        emptyAdd.addEventListener('click', function () {
          openTaskDialog(null, status.id);
        });
        empty.appendChild(emptyAdd);
      }
      body.appendChild(empty);
    } else {
      var i;
      for (i = 0; i < columnTasks.length; i += 1) {
        body.appendChild(renderCard(columnTasks[i]));
      }
    }

    body.addEventListener('dragover', function (event) {
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'move';
      }
      column.classList.add('is-dragover');
    });

    body.addEventListener('dragleave', function (event) {
      if (!body.contains(event.relatedTarget)) {
        column.classList.remove('is-dragover');
      }
    });

    body.addEventListener('drop', function (event) {
      event.preventDefault();
      column.classList.remove('is-dragover');
      var id = draggedId;
      if (!id && event.dataTransfer) {
        try {
          id = event.dataTransfer.getData('text/plain');
        } catch (error) {
          id = null;
        }
      }
      draggedId = null;
      if (id) {
        handleMove(id, status.id);
      }
    });

    column.appendChild(header);
    column.appendChild(body);
    return column;
  }

  function renderBoard() {
    var visible = Store.filterTasks(tasks, filters);
    board.innerHTML = '';

    Store.STATUSES.forEach(function (status) {
      var columnTasks = visible.filter(function (task) {
        return task.status === status.id;
      });
      board.appendChild(renderColumn(status, columnTasks));
    });

    renderSummary(visible.length);
  }

  function render() {
    renderStats(Store.getStats(tasks));
    renderBoard();
  }

  /* ------------------------------------------------------------------------
     Mutations
     ------------------------------------------------------------------------ */

  function handleMove(id, nextStatus) {
    var task = findTask(id);
    if (!task) {
      return;
    }
    if (task.status === nextStatus) {
      render();
      return;
    }
    tasks = Store.moveTask(tasks, id, nextStatus);
    persist();
    render();
    showToast('已將「' + summarize(task.title) + '」移至「' + statusLabel(nextStatus) + '」');
  }

  function handleDelete(id) {
    var task = findTask(id);
    if (!task) {
      return;
    }
    var snapshot = tasks;
    tasks = Store.deleteTask(tasks, id);
    persist();
    render();
    showToast('已刪除「' + summarize(task.title) + '」', '復原', function () {
      tasks = snapshot;
      persist();
      render();
      showToast('已復原任務');
    });
  }

  board.addEventListener('click', function (event) {
    var button = event.target.closest ? event.target.closest('button[data-action]') : null;
    if (!button) {
      return;
    }
    var card = button.closest('.task-card');
    if (!card) {
      return;
    }
    var id = card.dataset.id;
    var action = button.getAttribute('data-action');
    var task = findTask(id);
    if (!task) {
      return;
    }

    if (action === 'forward' || action === 'back') {
      var next = Store.nextStatus(task.status, action);
      if (next !== task.status) {
        handleMove(id, next);
      }
    } else if (action === 'edit') {
      openTaskDialog(task);
    } else if (action === 'delete') {
      handleDelete(id);
    }
  });

  /* ------------------------------------------------------------------------
     Filters
     ------------------------------------------------------------------------ */

  statusFilter.addEventListener('click', function (event) {
    var button = event.target.closest ? event.target.closest('button[data-status]') : null;
    if (!button) {
      return;
    }
    filters.status = button.getAttribute('data-status') || 'all';
    syncStatusButtons();
    render();
  });

  priorityFilter.addEventListener('change', function () {
    filters.priority = priorityFilter.value || 'all';
    render();
  });

  searchInput.addEventListener('input', function () {
    filters.query = searchInput.value;
    render();
  });

  clearFiltersButton.addEventListener('click', function () {
    resetFilterControls();
    render();
  });

  resetDemoButton.addEventListener('click', function () {
    var snapshot = tasks;
    tasks = Store.seedTasks();
    resetFilterControls();
    persist();
    render();
    showToast('已重設為範例任務', '復原', function () {
      tasks = snapshot;
      persist();
      render();
      showToast('已還原先前的看板');
    });
  });

  function buildExportFileName() {
    var now = new Date();
    function pad(value) {
      return (value < 10 ? '0' : '') + value;
    }
    return 'orca-demo-board-' + now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + '.json';
  }

  function handleExport() {
    try {
      var json = Store.serializeExport(tasks);
      var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = buildExportFileName();
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
      showToast('已匯出 ' + tasks.length + ' 個任務');
    } catch (error) {
      showToast('匯出失敗：' + (error && error.message ? error.message : '未知錯誤'), null, null, 'error');
    }
  }

  function handleImportFile(file) {
    if (!file) {
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var imported = Store.importState(String(reader.result));
        var snapshot = tasks;
        tasks = imported.tasks;
        resetFilterControls();
        persist();
        render();
        showToast('已匯入 ' + tasks.length + ' 個任務', '復原', function () {
          tasks = snapshot;
          persist();
          render();
          showToast('已還原先前的看板');
        });
      } catch (error) {
        showToast('匯入失敗：' + (error && error.message ? error.message : '檔案格式不正確'), null, null, 'error');
      }
    };
    reader.onerror = function () {
      showToast('匯入失敗：無法讀取檔案', null, null, 'error');
    };
    reader.readAsText(file);
  }

  exportButton.addEventListener('click', handleExport);

  importButton.addEventListener('click', function () {
    importFileInput.value = '';
    importFileInput.click();
  });

  importFileInput.addEventListener('change', function () {
    var file = importFileInput.files && importFileInput.files[0];
    if (file) {
      handleImportFile(file);
    }
    importFileInput.value = '';
  });

  /* ------------------------------------------------------------------------
     Task dialog
     ------------------------------------------------------------------------ */

  function initSelects() {
    Store.STATUSES.forEach(function (status) {
      var option = createElement('option', null, status.label);
      option.value = status.id;
      statusSelect.appendChild(option);
    });
    Store.PRIORITIES.forEach(function (priority) {
      var option = createElement('option', null, priority.label);
      option.value = priority.id;
      prioritySelect.appendChild(option);
    });
    Store.DEFAULT_CATEGORIES.forEach(function (category) {
      var option = createElement('option');
      option.value = category;
      categoryOptions.appendChild(option);
    });
  }

  function hideTitleError() {
    titleError.hidden = true;
    titleError.textContent = '';
    titleInput.removeAttribute('aria-invalid');
  }

  function showTitleError(message) {
    titleError.textContent = message;
    titleError.hidden = false;
    titleInput.setAttribute('aria-invalid', 'true');
    titleInput.focus();
  }

  function openTaskDialog(task, presetStatus) {
    editingId = task ? task.id : null;
    dialogTitle.textContent = task ? '編輯任務' : '新增任務';
    titleInput.value = task ? task.title : '';
    descriptionInput.value = task ? task.description : '';
    var initialStatus = task
      ? task.status
      : (presetStatus || (filters.status !== 'all' ? filters.status : 'todo'));
    statusSelect.value = initialStatus;
    prioritySelect.value = task
      ? task.priority
      : (filters.priority !== 'all' ? filters.priority : 'medium');
    categoryInput.value = task ? task.category : '';
    dialogSubmit.textContent = task ? '儲存變更' : '新增任務';
    hideTitleError();

    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      dialog.setAttribute('open', '');
    }

    window.setTimeout(function () {
      titleInput.focus();
      titleInput.select();
    }, 20);
  }

  function closeTaskDialog() {
    if (typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
    editingId = null;
    hideTitleError();
  }

  addTaskButton.addEventListener('click', function () {
    openTaskDialog(null, filters.status !== 'all' ? filters.status : 'todo');
  });

  dialogClose.addEventListener('click', closeTaskDialog);
  dialogCancel.addEventListener('click', closeTaskDialog);

  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) {
      closeTaskDialog();
    }
  });

  dialog.addEventListener('close', function () {
    editingId = null;
    hideTitleError();
  });

  dialog.addEventListener('cancel', function () {
    editingId = null;
    hideTitleError();
  });

  titleInput.addEventListener('input', function () {
    if (!titleError.hidden) {
      hideTitleError();
    }
  });

  taskForm.addEventListener('submit', function (event) {
    event.preventDefault();
    hideTitleError();

    var payload = {
      title: titleInput.value,
      description: descriptionInput.value,
      status: statusSelect.value,
      priority: prioritySelect.value,
      category: categoryInput.value
    };

    try {
      if (editingId) {
        var existing = findTask(editingId);
        if (!existing) {
          throw new Error('找不到要編輯的任務，請關閉對話框後再試一次。');
        }
        var updatedId = editingId;
        tasks = Store.updateTask(tasks, updatedId, payload);
        persist();
        render();
        closeTaskDialog();
        var updated = findTask(updatedId);
        var hiddenByEditFilter = updated && Store.filterTasks([updated], filters).length === 0;
        showToast(hiddenByEditFilter
          ? '已更新任務，但目前篩選條件會隱藏它'
          : '已更新任務「' + summarize(payload.title) + '」');
      } else {
        var created = Store.createTask(payload);
        tasks = [created].concat(tasks);
        persist();
        render();
        closeTaskDialog();
        var hiddenByFilter = Store.filterTasks([created], filters).length === 0;
        showToast(hiddenByFilter
          ? '已新增任務，但目前篩選條件會隱藏它'
          : '已新增任務「' + summarize(created.title) + '」');
      }
    } catch (error) {
      showTitleError(error && error.message ? error.message : '無法儲存任務，請檢查輸入內容。');
    }
  });

  /* ------------------------------------------------------------------------
     Theme, shortcuts and boot
     ------------------------------------------------------------------------ */

  themeToggle.addEventListener('click', function () {
    var current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });

  document.addEventListener('keydown', function (event) {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    if (dialog.open || dialog.hasAttribute('open')) {
      return;
    }
    var target = event.target;
    var tag = target && target.tagName ? target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable)) {
      return;
    }
    if (event.key === 'n' || event.key === 'N') {
      event.preventDefault();
      openTaskDialog(null, filters.status !== 'all' ? filters.status : 'todo');
    } else if (event.key === '/') {
      event.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
  });

  window.addEventListener('storage', function (event) {
    if (event.key === Store.STORAGE_KEY) {
      tasks = Store.parseState(event.newValue).tasks;
      render();
    }
  });

  initSelects();
  syncStatusButtons();
  applyTheme(document.documentElement.getAttribute('data-theme'));
  render();
})();
