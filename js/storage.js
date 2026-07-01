/**
 * storage.js — localStorage 读写与导入 / 导出
 * 职责：数据的持久化存储，不处理业务逻辑
 */

/** localStorage 中存储记录的固定 key */
var STORAGE_KEY = 'temp-note-tool-notes';

/**
 * 从 localStorage 读取全部记录
 * @returns {Array} 记录数组，读取失败或为空时返回 []
 */
function loadNotes() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    var data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error('读取 localStorage 失败：', err);
    return [];
  }
}

/**
 * 将全部记录写入 localStorage
 * @param {Array} notes - 记录数组
 * @returns {boolean} 是否保存成功
 */
function saveNotes(notes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    return true;
  } catch (err) {
    console.error('写入 localStorage 失败：', err);
    return false;
  }
}

/**
 * 导出备份：触发浏览器下载 JSON 文件
 * @param {Array} notes - 要导出的记录数组
 * @param {string} [filename='notes-backup.json'] - 文件名
 */
function exportNotesToFile(notes, filename) {
  filename = filename || 'notes-backup.json';
  var json = JSON.stringify(notes, null, 2);
  var blob = new Blob([json], { type: 'application/json' });
  var url = URL.createObjectURL(blob);

  var link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}

/**
 * 从 JSON 文件读取记录（骨架版：仅解析，确认逻辑在 app.js）
 * @param {File} file - 用户选择的文件对象
 * @returns {Promise<Array>} 解析后的记录数组
 */
function readNotesFromFile(file) {
  return new Promise(function (resolve, reject) {
    var reader = new FileReader();
    reader.onload = function (e) {
      try {
        var data = JSON.parse(e.target.result);
        if (!Array.isArray(data)) {
          reject(new Error('文件格式不正确：应为 JSON 数组'));
          return;
        }
        resolve(data);
      } catch (err) {
        reject(new Error('无法解析 JSON 文件'));
      }
    };
    reader.onerror = function () {
      reject(new Error('读取文件失败'));
    };
    reader.readAsText(file);
  });
}

/**
 * 导入备份并写入 localStorage（骨架版：直接覆盖，确认弹窗由 app.js 负责）
 * @param {Array} notes - 导入的记录数组
 * @returns {boolean} 是否导入成功
 */
function importNotes(notes) {
  return saveNotes(notes);
}
