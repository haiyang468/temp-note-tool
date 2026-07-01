/**
 * notes.js — 记录业务逻辑
 * 职责：增删改查、搜索、筛选、清理过期
 * 注意：不直接操作 DOM，只处理数据
 */

/**
 * 生成唯一 id（简单时间戳 + 随机数）
 * @returns {string}
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/**
 * 获取示例数据（骨架版测试用）
 * 首次打开且 localStorage 为空时可用来预览页面效果
 * @returns {Array}
 */
function getSampleNotes() {
  var now = new Date().toISOString();
  return [
    {
      id: 'sample-1',
      title: '示例：项目约定',
      content: '所有说明用中文，代码文件名保留英文。',
      tags: ['项目约定', 'AI对话'],
      importance: 'important',
      createdAt: now,
      updatedAt: now,
      expiresAt: null
    },
    {
      id: 'sample-2',
      title: '示例：临时口令',
      content: '这是一条会在 7 天后过期的示例记录。',
      tags: ['口令'],
      importance: 'normal',
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    }
  ];
}

/**
 * 按创建时间倒序排列（新的在上）
 * @param {Array} notes
 * @returns {Array} 新数组，不修改原数组
 */
function sortNotesByDate(notes) {
  return notes.slice().sort(function (a, b) {
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
}

/**
 * 新增一条记录
 * @param {Array} notes - 当前全部记录
 * @param {Object} fields - 表单字段 { title, content, tags, importance, expiresAt }
 * @returns {Array} 更新后的记录数组
 */
function addNote(notes, fields) {
  var now = new Date().toISOString();
  var newNote = {
    id: generateId(),
    title: (fields.title || '').trim(),
    content: (fields.content || '').trim(),
    tags: parseTags(fields.tags),
    importance: fields.importance || 'normal',
    createdAt: now,
    updatedAt: now,
    expiresAt: fields.expiresAt || null
  };
  return notes.concat([newNote]);
}

/**
 * 更新一条记录
 * @param {Array} notes
 * @param {string} id - 要更新的记录 id
 * @param {Object} fields
 * @returns {Array}
 */
function updateNote(notes, id, fields) {
  return notes.map(function (note) {
    if (note.id !== id) {
      return note;
    }
    return Object.assign({}, note, {
      title: (fields.title || '').trim(),
      content: (fields.content || '').trim(),
      tags: parseTags(fields.tags),
      importance: fields.importance || 'normal',
      expiresAt: fields.expiresAt !== undefined ? fields.expiresAt : note.expiresAt,
      updatedAt: new Date().toISOString()
    });
  });
}

/**
 * 删除一条记录
 * @param {Array} notes
 * @param {string} id
 * @returns {Array}
 */
function deleteNote(notes, id) {
  return notes.filter(function (note) {
    return note.id !== id;
  });
}

/**
 * 将标签字符串解析为数组（逗号分隔）
 * @param {string|Array} tagsInput
 * @returns {Array<string>}
 */
function parseTags(tagsInput) {
  if (Array.isArray(tagsInput)) {
    return tagsInput;
  }
  if (!tagsInput || typeof tagsInput !== 'string') {
    return [];
  }
  return tagsInput
    .split(/[,，]/)
    .map(function (t) { return t.trim(); })
    .filter(function (t) { return t.length > 0; });
}

/**
 * 根据标题和正文推荐标签
 * @param {string} title
 * @param {string} content
 * @returns {Array<string>}
 */
function suggestTagsFromText(title, content) {
  var text = ((title || '') + ' ' + (content || '')).toLowerCase();
  var rules = [
    {
      tag: '口令',
      keywords: ['口令', '提示词', 'prompt']
    },
    {
      tag: '图片生成',
      keywords: ['图', '图片', '生成图', '小姐姐', '绘图', '画图']
    },
    {
      tag: 'AI对话',
      keywords: ['ai', '对话', 'chatgpt', 'claude']
    },
    {
      tag: '项目约定',
      keywords: ['项目', '约定', '规则', '规矩']
    },
    {
      tag: '账号',
      keywords: ['账号', '密码', '登录', '用户名']
    },
    {
      tag: '脑图',
      keywords: ['脑图', '脑批量']
    }
  ];
  var suggestions = [];

  rules.forEach(function (rule) {
    var matched = rule.keywords.some(function (keyword) {
      return text.indexOf(keyword.toLowerCase()) !== -1;
    });
    if (matched && suggestions.indexOf(rule.tag) === -1) {
      suggestions.push(rule.tag);
    }
  });

  return suggestions;
}

/**
 * 关键词搜索（匹配标题和正文）
 * @param {Array} notes
 * @param {string} keyword
 * @returns {Array}
 */
function searchNotes(notes, keyword) {
  var q = (keyword || '').trim().toLowerCase();
  if (!q) {
    return notes;
  }
  return notes.filter(function (note) {
    var title = (note.title || '').toLowerCase();
    var content = (note.content || '').toLowerCase();
    return title.indexOf(q) !== -1 || content.indexOf(q) !== -1;
  });
}

/**
 * 按标签筛选
 * @param {Array} notes
 * @param {string} tag - 空字符串表示不过滤
 * @returns {Array}
 */
function filterByTag(notes, tag) {
  if (!tag) {
    return notes;
  }
  return notes.filter(function (note) {
    return note.tags && note.tags.indexOf(tag) !== -1;
  });
}

/**
 * 按重要程度筛选
 * @param {Array} notes
 * @param {string} importance - 空字符串表示不过滤
 * @returns {Array}
 */
function filterByImportance(notes, importance) {
  if (!importance) {
    return notes;
  }
  return notes.filter(function (note) {
    return note.importance === importance;
  });
}

/**
 * 综合筛选：搜索 + 标签 + 重要程度
 * @param {Array} notes
 * @param {Object} filters - { keyword, tag, importance }
 * @returns {Array}
 */
function filterNotes(notes, filters) {
  var result = notes;
  result = searchNotes(result, filters.keyword);
  result = filterByTag(result, filters.tag);
  result = filterByImportance(result, filters.importance);
  return sortNotesByDate(result);
}

/**
 * 收集所有不重复的标签（用于下拉框）
 * @param {Array} notes
 * @returns {Array<string>}
 */
function getAllTags(notes) {
  var tagSet = {};
  notes.forEach(function (note) {
    (note.tags || []).forEach(function (tag) {
      tagSet[tag] = true;
    });
  });
  return Object.keys(tagSet).sort();
}

/**
 * 清理过期记录：跳过已过期的重要记录，只删除普通 / 不重要记录
 * @param {Array} notes
 * @returns {{ notes: Array, removedCount: number, skippedImportantCount: number }}
 */
function cleanExpiredNotes(notes) {
  var now = Date.now();
  var removedCount = 0;
  var skippedImportantCount = 0;
  var kept = notes.filter(function (note) {
    if (!note.expiresAt) {
      return true;
    }
    var expired = new Date(note.expiresAt).getTime() < now;
    if (expired && note.importance === 'important') {
      skippedImportantCount++;
      return true;
    }
    if (expired) {
      removedCount++;
      return false;
    }
    return true;
  });
  return {
    notes: kept,
    removedCount: removedCount,
    skippedImportantCount: skippedImportantCount
  };
}

/**
 * 重要程度显示文字
 * @param {string} importance
 * @returns {string}
 */
function getImportanceLabel(importance) {
  var labels = {
    important: '重要',
    normal: '普通',
    unimportant: '不重要'
  };
  return labels[importance] || '普通';
}
