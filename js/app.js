/**
 * app.js — 界面交互与事件绑定
 * 职责：连接页面与 notes.js / storage.js，渲染列表
 */

/** 当前内存中的全部记录 */
var allNotes = [];

/** 正在编辑的记录 id，null 表示新建模式 */
var editingId = null;

/** 用户是否已经手动改过标签 */
var tagsEditedManually = false;

/** 程序自动填写标签时，避免误判为用户手动修改 */
var isAutoFillingTags = false;

/**
 * 页面加载完成后初始化
 */
function initApp() {
  allNotes = loadNotes();

  // 骨架版：若 localStorage 为空，加载示例数据便于预览
  if (allNotes.length === 0) {
    allNotes = getSampleNotes();
    saveNotes(allNotes);
  }

  bindEvents();
  refreshUI();
}

/**
 * 绑定所有按钮和表单事件
 */
function bindEvents() {
  document.getElementById('note-form').addEventListener('submit', handleFormSubmit);
  document.getElementById('btn-cancel').addEventListener('click', resetForm);
  document.getElementById('note-title').addEventListener('input', updateSuggestedTags);
  document.getElementById('note-content').addEventListener('input', updateSuggestedTags);
  document.getElementById('note-tags').addEventListener('input', handleTagsInput);
  document.getElementById('search-input').addEventListener('input', refreshUI);
  document.getElementById('filter-tag').addEventListener('change', refreshUI);
  document.getElementById('filter-importance').addEventListener('change', refreshUI);
  document.getElementById('btn-export').addEventListener('click', handleExport);
  document.getElementById('btn-import').addEventListener('click', function () {
    document.getElementById('import-file').click();
  });
  document.getElementById('import-file').addEventListener('change', handleImport);
  document.getElementById('btn-clean-expired').addEventListener('click', handleCleanExpired);
}

/**
 * 刷新整个界面：标签筛选、标签索引、记录列表、计数
 */
function refreshUI() {
  updateTagFilter();
  updateTagIndex();
  renderNoteList();
}

/**
 * 更新标签筛选下拉框选项
 */
function updateTagFilter() {
  var select = document.getElementById('filter-tag');
  var current = select.value;
  var tags = getAllTags(allNotes);

  select.innerHTML = '<option value="">全部标签</option>';
  tags.forEach(function (tag) {
    var option = document.createElement('option');
    option.value = tag;
    option.textContent = tag;
    select.appendChild(option);
  });

  select.value = current;
}

/**
 * 更新左栏标签索引列表（点击可筛选）
 */
function updateTagIndex() {
  var container = document.getElementById('tag-index-list');
  var select = document.getElementById('filter-tag');
  var current = select.value;
  var tags = getAllTags(allNotes);

  container.innerHTML = '';

  var allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = 'tag-index-item' + (current === '' ? ' active' : '');
  allBtn.textContent = '全部标签';
  allBtn.addEventListener('click', function () {
    select.value = '';
    refreshUI();
  });
  container.appendChild(allBtn);

  if (tags.length === 0) {
    var empty = document.createElement('p');
    empty.className = 'tag-index-empty';
    empty.textContent = '暂无标签';
    container.appendChild(empty);
    return;
  }

  tags.forEach(function (tag) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tag-index-item' + (current === tag ? ' active' : '');
    btn.textContent = tag;
    btn.addEventListener('click', function () {
      select.value = tag;
      refreshUI();
    });
    container.appendChild(btn);
  });
}

/**
 * 获取当前筛选条件
 * @returns {Object}
 */
function getCurrentFilters() {
  return {
    keyword: document.getElementById('search-input').value,
    tag: document.getElementById('filter-tag').value,
    importance: document.getElementById('filter-importance').value
  };
}

/**
 * 渲染记录列表
 */
function renderNoteList() {
  var listEl = document.getElementById('note-list');
  var emptyEl = document.getElementById('empty-message');
  var countEl = document.getElementById('note-count');

  var filtered = filterNotes(allNotes, getCurrentFilters());
  countEl.textContent = '共 ' + filtered.length + ' 条';

  listEl.innerHTML = '';

  if (filtered.length === 0) {
    emptyEl.hidden = false;
    return;
  }

  emptyEl.hidden = true;

  filtered.forEach(function (note) {
    listEl.appendChild(createNoteListItem(note));
  });
}

/**
 * 创建单条记录的 DOM 元素
 * @param {Object} note
 * @returns {HTMLElement}
 */
function createNoteListItem(note) {
  var li = document.createElement('li');
  li.className = 'note-item importance-' + (note.importance || 'normal');
  li.dataset.id = note.id;

  var titleText = note.title || '（无标题）';
  var metaParts = [
    getImportanceLabel(note.importance),
    '创建于 ' + formatDate(note.createdAt)
  ];
  if (note.expiresAt) {
    metaParts.push('过期于 ' + formatDate(note.expiresAt));
  }

  var tagsHtml = (note.tags || [])
    .map(function (tag) { return '<span class="tag">' + escapeHtml(tag) + '</span>'; })
    .join('');

  li.innerHTML =
    '<div class="note-item-header">' +
      '<h3 class="note-item-title">' + escapeHtml(titleText) + '</h3>' +
    '</div>' +
    '<div class="note-item-meta">' + metaParts.join(' · ') + '</div>' +
    (tagsHtml ? '<div class="note-item-tags">' + tagsHtml + '</div>' : '') +
    '<p class="note-item-content">' + escapeHtml(note.content || '') + '</p>' +
    '<div class="note-item-actions">' +
      '<button type="button" class="btn-edit" data-id="' + note.id + '">编辑</button>' +
      '<button type="button" class="btn-delete" data-id="' + note.id + '">删除</button>' +
    '</div>';

  li.querySelector('.btn-edit').addEventListener('click', function () {
    startEditNote(note.id);
  });
  li.querySelector('.btn-delete').addEventListener('click', function () {
    handleDeleteNote(note.id);
  });

  return li;
}

/**
 * 表单提交：新建或更新记录
 * @param {Event} e
 */
function handleFormSubmit(e) {
  e.preventDefault();

  var fields = getFormFields();
  if (!fields.content && !fields.title) {
    alert('请至少填写标题或正文。');
    return;
  }

  if (editingId) {
    allNotes = updateNote(allNotes, editingId, fields);
  } else {
    allNotes = addNote(allNotes, fields);
  }

  saveNotes(allNotes);
  resetForm();
  refreshUI();
}

/**
 * 读取表单字段
 * @returns {Object}
 */
function getFormFields() {
  var expiresInput = document.getElementById('note-expires').value;
  return {
    title: document.getElementById('note-title').value,
    content: document.getElementById('note-content').value,
    tags: document.getElementById('note-tags').value,
    importance: document.getElementById('note-importance').value,
    expiresAt: expiresInput ? new Date(expiresInput).toISOString() : null
  };
}

/**
 * 用户手动修改标签后，不再自动覆盖
 */
function handleTagsInput() {
  if (!isAutoFillingTags) {
    tagsEditedManually = true;
  }
}

/**
 * 根据标题和正文自动推荐标签
 */
function updateSuggestedTags() {
  if (tagsEditedManually) {
    return;
  }

  var title = document.getElementById('note-title').value;
  var content = document.getElementById('note-content').value;
  var tagsInput = document.getElementById('note-tags');
  var suggestedTags = suggestTagsFromText(title, content);

  isAutoFillingTags = true;
  tagsInput.value = suggestedTags.join(', ');
  isAutoFillingTags = false;
}

/**
 * 进入编辑模式，把记录填回表单
 * @param {string} id
 */
function startEditNote(id) {
  var note = allNotes.find(function (n) { return n.id === id; });
  if (!note) {
    return;
  }

  editingId = id;
  document.getElementById('form-title').textContent = '编辑记录';
  document.getElementById('note-title').value = note.title || '';
  document.getElementById('note-content').value = note.content || '';
  document.getElementById('note-tags').value = (note.tags || []).join(', ');
  document.getElementById('note-importance').value = note.importance || 'normal';
  document.getElementById('note-expires').value = note.expiresAt
    ? toDatetimeLocalValue(note.expiresAt)
    : '';
  document.getElementById('btn-save').textContent = '保存修改';
  document.getElementById('btn-cancel').hidden = false;
  tagsEditedManually = (note.tags || []).length > 0;
  updateSuggestedTags();

  document.querySelector('.form-section').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/**
 * 重置表单为新建模式
 */
function resetForm() {
  editingId = null;
  document.getElementById('note-form').reset();
  document.getElementById('form-title').textContent = '新建记录';
  document.getElementById('btn-save').textContent = '保存记录';
  document.getElementById('btn-cancel').hidden = true;
  tagsEditedManually = false;
}

/**
 * 删除记录
 * @param {string} id
 */
function handleDeleteNote(id) {
  if (!confirm('确定要删除这条记录吗？')) {
    return;
  }
  allNotes = deleteNote(allNotes, id);
  saveNotes(allNotes);
  if (editingId === id) {
    resetForm();
  }
  refreshUI();
}

/**
 * 导出备份
 */
function handleExport() {
  exportNotesToFile(allNotes);
}

/**
 * 导入备份（含确认弹窗）
 * @param {Event} e
 */
function handleImport(e) {
  var input = e.target;
  var file = input.files[0];
  if (!file) {
    return;
  }

  var confirmed = confirm(
    '导入备份将覆盖当前浏览器中的全部现有记录。\n\n' +
    '现有记录会被删除，无法自动恢复（除非您事先导出过备份）。\n\n' +
    '确定要继续导入吗？'
  );

  if (!confirmed) {
    input.value = '';
    return;
  }

  readNotesFromFile(file)
    .then(function (notes) {
      allNotes = notes;
      importNotes(allNotes);
      resetForm();
      refreshUI();
      alert('导入成功，共 ' + notes.length + ' 条记录。');
    })
    .catch(function (err) {
      alert('导入失败：' + err.message);
    })
    .finally(function () {
      input.value = '';
    });
}

/**
 * 清理过期记录
 */
function handleCleanExpired() {
  var result = cleanExpiredNotes(allNotes);
  if (result.removedCount === 0) {
    if (result.skippedImportantCount > 0) {
      alert(
        '没有可清理的普通 / 不重要过期记录。\n\n' +
        '有 ' + result.skippedImportantCount + ' 条重要过期记录已跳过，不会删除。'
      );
    } else {
      alert('没有需要清理的过期记录。');
    }
    return;
  }

  var message = '将删除 ' + result.removedCount + ' 条普通 / 不重要过期记录。';
  if (result.skippedImportantCount > 0) {
    message += '\n\n有 ' + result.skippedImportantCount + ' 条重要过期记录已跳过，不会删除。';
  }
  message += '\n\n确定继续吗？';

  if (!confirm(message)) {
    return;
  }

  allNotes = result.notes;
  saveNotes(allNotes);
  refreshUI();
  alert('已清理 ' + result.removedCount + ' 条普通 / 不重要过期记录。');
}

/**
 * 格式化 ISO 时间为本地可读字符串
 * @param {string} isoString
 * @returns {string}
 */
function formatDate(isoString) {
  if (!isoString) {
    return '';
  }
  var d = new Date(isoString);
  return d.toLocaleString('zh-CN');
}

/**
 * ISO 时间转 datetime-local 输入框格式
 * @param {string} isoString
 * @returns {string}
 */
function toDatetimeLocalValue(isoString) {
  var d = new Date(isoString);
  var pad = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
    'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

/**
 * 转义 HTML，防止 XSS（跨站脚本攻击）
 * @param {string} text
 * @returns {string}
 */
function escapeHtml(text) {
  var div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 页面加载完成后启动
document.addEventListener('DOMContentLoaded', initApp);
