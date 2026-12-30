// ==UserScript==
// @name         路南云🏅学习通 & 智慧树AI研习助手|刷课+答题+API专刷
// @namespace    http://tampermonkey.net/
// @version      3.3.3
// @description  学习通与智慧树共用同一套研习侧边栏：刷课、答题、粘贴解除与智慧树新形态学习/掌握度流程。答题统一走你在设置里配置的模型接口，支持多 API 与容灾切换。
// @author       Lunan
// @license      GPL-3.0
// @match        *://*.chaoxing.com/*
// @match        https://mooc1-api.chaoxing.com/*
// @match        http://mooc1-api.chaoxing.com/*
// @match        *://*.edu.cn/*
// @match        *://*.zhihuishu.com/*
// @match        *://zhihuishu.com/*
// @match        *://passport.zhihuishu.com/*
// @match        *://studyh5.zhihuishu.com/*
// @match        *://studywisdomh5.zhihuishu.com/*
// @match        *://studyvideoh5.zhihuishu.com/*
// @match        *://fusioncourseh5.zhihuishu.com/*
// @match        *://hike.zhihuishu.com/*
// @match        *://www.zhihuishu.com/*
// @match        *://studyservice-api.zhihuishu.com/*
// @match        *://examh5.zhihuishu.com/*
// @match        *://onlineexamh5new.zhihuishu.com/*
// @match        *://studentexambaseh5.zhihuishu.com/*
// @match        *://studentexamcomh5.zhihuishu.com/*
// @match        *://ai-smart-course-student-pro.zhihuishu.com/*
// @match        *://wisdom-mooc.zhihuishu.com/*
// @match        *://ai.zhihuishu.com/AIstudent
// @match        *://ai.zhihuishu.com/AIstudent/*
// @match        *://hike-teaching-center.polymas.com/stu-hike/agent-course-hike/ai-course-center*
// @match        *://hike-teaching-center.polymas.com/agent-course-full/*
// @match        *://hike-teaching-center.polymas.com/exam-hub/*
// @match        https://polymas.com/resource/online/preview/*
// @match        *://onlineweb.zhihuishu.com/*
// @match        *://smartcoursestudent.zhihuishu.com/*
// @run-at       document-start
// @grant        unsafeWindow
// @grant        GM_xmlhttpRequest
// @grant        GM_addStyle
// @grant        GM_getResourceText
// @grant        GM_info
// @grant        GM_registerMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_openInTab
// @connect      tc.lunan.cloud
// @connect      sso.chaoxing.com
// @connect      mooc1-api.chaoxing.com
// @connect      mooc1-1.chaoxing.com
// @connect      mooc1-2.chaoxing.com
// @connect      fystat-ans.chaoxing.com
// @connect      api.openai.com
// @connect      api.deepseek.com
// @connect      localhost
// @connect      127.0.0.1
// @connect      *
// @connect      raw.githubusercontent.com
// @connect      github.com
// @connect      mobilelearn.chaoxing.com
// @icon         https://tc.lunan.cloud/i/2026/05/31/lsz1xk.png
// @updateURL    https://raw.githubusercontent.com/guanyisheng/lunan-chaoxing-helper/main/lunan-chaoxing-helper.user.js
// @downloadURL  https://raw.githubusercontent.com/guanyisheng/lunan-chaoxing-helper/main/lunan-chaoxing-helper.user.js
// @supportURL   https://github.com/guanyisheng/lunan-chaoxing-helper/issues
// @homepageURL  https://github.com/guanyisheng/lunan-chaoxing-helper
// ==/UserScript==

// ============================================================================
// 模块一：研习侧边栏与 API 管理 —— 学习通 / 智慧树 / Polymas
// 来源：路南云🏅学习通AI研习助手 v2.5.0
// ============================================================================
;(function () {
    var __cxHost = location.hostname || '';
    if (!/(^|\.)chaoxing\.com$/i.test(__cxHost) && !/(^|\.)edu\.cn$/i.test(__cxHost) && !/(^|\.)zhihuishu\.com$/i.test(__cxHost) && !/(^|\.)polymas\.com$/i.test(__cxHost)) return;


/* jshint esversion: 11, browser: true, devel: true, unused: false, undef: false */
/* global GM_xmlhttpRequest, GM_addStyle, GM_getResourceText, GM_info, GM_registerMenuCommand, unsafeWindow, jQuery, $, md5, layui, layer, form, Typr, bootPanel, performance, atob, btoa, chrome, browser */


const systemConfig = {
    buildTime: new Date().toISOString(),
    environment: 'production'
};
class Logger {
    constructor(prefix) {
        this.prefix = prefix || 'System';
        this.levels = ['DEBUG', 'INFO', 'WARN', 'ERROR'];
    }

    log(level, message) {
        if (this.levels.includes(level)) {
            const timestamp = new Date().toISOString();
        }
    }

    debug(msg) { this.log('DEBUG', msg); }
    info(msg) { this.log('INFO', msg); }
    warn(msg) { this.log('WARN', msg); }
    error(msg) { this.log('ERROR', msg); }
}


const logger = new Logger('CXHelper');

const browserCheck = {
    isChrome: () => /Chrome/.test(navigator.userAgent),
    isFirefox: () => /Firefox/.test(navigator.userAgent),
    isEdge: () => /Edge/.test(navigator.userAgent),
    isSafari: () => /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent)
};


class PerformanceMonitor {
    constructor() {
        this.metrics = new Map();
        this.startTimes = new Map();
    }

    start(name) {
        this.startTimes.set(name, performance.now());
    }

    end(name) {
        const startTime = this.startTimes.get(name);
        if (startTime) {
            const duration = performance.now() - startTime;
            this.metrics.set(name, duration);
            this.startTimes.delete(name);
            return duration;
        }
        return 0;
    }

    getMetric(name) {
        return this.metrics.get(name) || 0;
    }
}


const perfMonitor = new PerformanceMonitor();


const utils = {

    generateId: (length = 8) => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < length; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    },


    deepClone: (obj) => {
        if (obj === null || typeof obj !== 'object') return obj;
        if (obj instanceof Date) return new Date(obj.getTime());
        if (obj instanceof Array) return obj.map(item => utils.deepClone(item));
        if (typeof obj === 'object') {
            const cloned = {};
            Object.keys(obj).forEach(key => {
                cloned[key] = utils.deepClone(obj[key]);
            });
            return cloned;
        }
    },


    debounce: (func, wait) => {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },


    throttle: (func, limit) => {
        let inThrottle;
        return function() {
            const args = arguments;
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        }
    }
};

class CacheManager {
    constructor(maxSize = 100) {
        this.cache = new Map();
        this.maxSize = maxSize;
    }

    set(key, value, ttl = 300000) { // 默认5分钟过期
        if (this.cache.size >= this.maxSize) {
            const firstKey = this.cache.keys().next().value;
            this.cache.delete(firstKey);
        }

        const item = {
            value: value,
            expiry: Date.now() + ttl
        };
        this.cache.set(key, item);
    }

    get(key) {
        const item = this.cache.get(key);
        if (!item) return null;

        if (Date.now() > item.expiry) {
            this.cache.delete(key);
            return null;
        }

        return item.value;
    }

    clear() {
        this.cache.clear();
    }
}

const cacheManager = new CacheManager();


logger.info('System initialization completed');

(function() {
'use strict';

const CX_PAGE = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;
if (CX_PAGE.__cxHelperFrameLoaded) return;
CX_PAGE.__cxHelperFrameLoaded = true;
try { console.info('[路南云研习助手] 脚本已注入 v3.3.3 |', location.hostname, location.pathname); } catch {}
const IS_ZHS_PLATFORM = /(^|\.)zhihuishu\.com$/i.test(location.hostname) || /(^|\.)polymas\.com$/i.test(location.hostname);
const CONTACT_EMAIL = 'verify@lunan.cloud';
const PASTE_UNLOCK_KEY = 'cx_paste_unlock_enabled';
const ANSWER_ACCURACY_KEY = 'cx_helper_answer_accuracy';
const ZHS_PASTE_UNLOCK_GM_KEY = 'zhs_paste_unlock_enabled';
const ZHS_ANSWER_ACCURACY_GM_KEY = 'zhs_answer_accuracy';
const DEFAULT_ANSWER_ACCURACY = 100;

function readSharedGmSetting(key) {
    try {
        if (typeof GM_getValue === 'function') {
            const value = GM_getValue(key, undefined);
            if (value !== undefined && value !== null && value !== '') return value;
        }
    } catch {}
    return undefined;
}

function writeSharedGmSetting(key, value) {
    try { if (typeof GM_setValue === 'function') GM_setValue(key, value); } catch {}
}

function parseBooleanSetting(value) {
    return value === true || value === 1 || value === '1' || value === 'true';
}

function readSharedBooleanSetting(localKey, gmKey, fallback) {
    if (IS_ZHS_PLATFORM) {
        const shared = readSharedGmSetting(gmKey);
        if (shared !== undefined) return parseBooleanSetting(shared);
        try {
            const raw = localStorage.getItem(localKey);
            if (raw != null && raw !== '') {
                const normalized = parseBooleanSetting(raw) ? '1' : '0';
                writeSharedGmSetting(gmKey, normalized);
                return normalized === '1';
            }
        } catch {}
        return fallback;
    }
    try {
        const raw = localStorage.getItem(localKey);
        if (raw != null && raw !== '') return raw === '1';
    } catch {}
    return fallback;
}

function isPasteUnlockEnabled() {
    return readSharedBooleanSetting(PASTE_UNLOCK_KEY, ZHS_PASTE_UNLOCK_GM_KEY, !!IS_ZHS_PLATFORM);
}

function setPasteUnlockEnabled(enabled) {
    const next = !!enabled;
    try { localStorage.setItem(PASTE_UNLOCK_KEY, next ? '1' : '0'); } catch {}
    if (IS_ZHS_PLATFORM) writeSharedGmSetting(ZHS_PASTE_UNLOCK_GM_KEY, next ? '1' : '0');
}

function clampAnswerAccuracy(value) {
    const n = parseInt(value, 10);
    if (!Number.isFinite(n)) return DEFAULT_ANSWER_ACCURACY;
    return Math.max(0, Math.min(100, n));
}

function getAnswerAccuracy() {
    if (IS_ZHS_PLATFORM) {
        const shared = readSharedGmSetting(ZHS_ANSWER_ACCURACY_GM_KEY);
        if (shared !== undefined) return clampAnswerAccuracy(shared);
        try {
            const raw = localStorage.getItem(ANSWER_ACCURACY_KEY);
            if (raw != null && raw !== '') {
                const next = clampAnswerAccuracy(raw);
                writeSharedGmSetting(ZHS_ANSWER_ACCURACY_GM_KEY, String(next));
                return next;
            }
        } catch {}
        return DEFAULT_ANSWER_ACCURACY;
    }
    try {
        const raw = localStorage.getItem(ANSWER_ACCURACY_KEY);
        if (raw == null || raw === '') return DEFAULT_ANSWER_ACCURACY;
        return clampAnswerAccuracy(raw);
    } catch {
        return DEFAULT_ANSWER_ACCURACY;
    }
}

function setAnswerAccuracy(value) {
    const next = clampAnswerAccuracy(value);
    try { localStorage.setItem(ANSWER_ACCURACY_KEY, String(next)); } catch {}
    if (IS_ZHS_PLATFORM) writeSharedGmSetting(ZHS_ANSWER_ACCURACY_GM_KEY, String(next));
    return next;
}

function getQuestionOptionLetters(questionInfo) {
    const opts = questionInfo && questionInfo.options;
    if (Array.isArray(opts) && opts.length) {
        return opts.map((_, i) => String.fromCharCode(65 + i));
    }
    if (questionInfo && questionInfo.type === 'judge') return ['A', 'B'];
    return ['A', 'B', 'C', 'D'];
}

function parseCorrectLetters(type, answer) {
    const raw = String(answer || '').trim();
    if (type === 'judge') {
        const val = raw.toLowerCase();
        if (/^a$|对|true|正确/.test(val)) return ['A'];
        if (/^b$|错|false|错误/.test(val)) return ['B'];
        if (/^t$/.test(val)) return ['A'];
        if (/^f$/.test(val)) return ['B'];
        const m = raw.match(/[ABab]/);
        return [m ? m[0].toUpperCase() : 'A'];
    }
    if (type === 'multiple') {
        return raw.toUpperCase().split(/[,，、\s]+/).filter((l) => /^[A-Z]$/.test(l));
    }
    const m = raw.toUpperCase().match(/[A-Z]/);
    return m ? [m[0]] : [];
}

function pickWrongChoiceAnswer(questionInfo, correctAnswer) {
    const type = questionInfo && questionInfo.type;
    const letters = getQuestionOptionLetters(questionInfo);
    const correct = parseCorrectLetters(type, correctAnswer);
    if (type === 'judge' || type === 'single') {
        const right = correct[0] || 'A';
        const pool = letters.filter((l) => l !== right);
        if (!pool.length) return right === 'A' ? 'B' : 'A';
        return pool[Math.floor(Math.random() * pool.length)];
    }
    if (type === 'multiple') {
        const correctSet = new Set(correct);
        let wrong = letters.filter(() => Math.random() < 0.5);
        if (!wrong.length) wrong = [letters[0] || 'A'];
        const same = wrong.length === correctSet.size && wrong.every((l) => correctSet.has(l));
        if (same) {
            const extra = letters.find((l) => !correctSet.has(l));
            if (extra) wrong.push(extra);
            else if (wrong.length > 1) wrong.pop();
            else return null;
        }
        return wrong.join(',');
    }
    return null;
}

function decideAnswerByAccuracy(questionInfo, aiAnswer) {
    const acc = getAnswerAccuracy();
    if (acc >= 100 || Math.random() * 100 < acc) {
        return { answer: aiAnswer, skipped: false, distorted: false };
    }
    const type = questionInfo && questionInfo.type;
    if (type === 'single' || type === 'multiple' || type === 'judge') {
        const wrong = pickWrongChoiceAnswer(questionInfo, aiAnswer);
        if (wrong) return { answer: wrong, skipped: false, distorted: true };
    }
    return { answer: null, skipped: true, distorted: false };
}

function applyAnswerByAccuracy(questionInfo, aiAnswer) {
    if (!aiAnswer) return null;
    const decided = decideAnswerByAccuracy(questionInfo, aiAnswer);
    if (decided.skipped) {
        addLog('按正确率设置跳过本题', 'warn');
        return null;
    }
    if (decided.distorted) {
        addLog('按正确率写入干扰项: ' + decided.answer, 'warn');
    }
    return decided.answer;
}

function syncAnswerAccuracyInputs() {
    const acc = getAnswerAccuracy();
    const range = document.getElementById('cx-answer-accuracy');
    const num = document.getElementById('cx-answer-accuracy-num');
    const label = document.getElementById('cx-answer-accuracy-value');
    if (range) range.value = String(acc);
    if (num) num.value = String(acc);
    if (label) label.textContent = acc + '%';
}

function bindAnswerAccuracyControls() {
    const range = document.getElementById('cx-answer-accuracy');
    const num = document.getElementById('cx-answer-accuracy-num');
    if (!range && !num) return;
    const apply = (value) => {
        const next = setAnswerAccuracy(value);
        if (range) range.value = String(next);
        if (num) num.value = String(next);
        const label = document.getElementById('cx-answer-accuracy-value');
        if (label) label.textContent = next + '%';
    };
    range?.addEventListener('input', () => apply(range.value));
    num?.addEventListener('input', () => apply(num.value));
    num?.addEventListener('change', () => apply(num.value));
    syncAnswerAccuracyInputs();
}

function isPasteUnlockWorkPage(url) {
    try {
        const u = new URL(String(url || location.href), location.origin);
        if (!/\.chaoxing\.com$/i.test(u.hostname)) return false;
        if (/\/mooc-ans\/mooc2\/work/i.test(u.pathname)) return true;
        if (/[?&]workId=/i.test(u.search)) return true;
    } catch {}
    return false;
}

function initPasteUnlockModule(win) {
    if (!win || win.__cxPasteUnlockLoaded) return;
    win.__cxPasteUnlockLoaded = true;

    Object.defineProperty(win, 'editorPaste', {
        value: function() { return true; },
        writable: false,
        configurable: false
    });

    let _ueditor_config;
    Object.defineProperty(win, 'UEDITOR_CONFIG', {
        get() { return _ueditor_config; },
        set(newConfig) {
            if (newConfig) {
                newConfig.disablePasteImage = false;
                newConfig.disableDraggable = false;
                try {
                    Object.defineProperty(newConfig, 'disablePasteImage', {
                        get() { return false; },
                        set() {},
                        configurable: true
                    });
                    Object.defineProperty(newConfig, 'disableDraggable', {
                        get() { return false; },
                        set() {},
                        configurable: true
                    });
                } catch {}
            }
            _ueditor_config = newConfig;
        },
        configurable: true
    });

    let _UE;
    const _patchedEditors = new WeakSet();

    function saveUndoSnapshot(editor) {
        try {
            if (editor.undoManger && editor.undoManger.save) editor.undoManger.save();
        } catch {}
    }

    function insertImageFallback(doc, dataUrl) {
        try {
            const img = doc.createElement('img');
            img.src = dataUrl;
            img.alt = '粘贴的图片';
            const selection = doc.getSelection();
            if (selection && selection.rangeCount > 0) {
                const range = selection.getRangeAt(0);
                range.deleteContents();
                range.insertNode(img);
                range.setStartAfter(img);
                selection.removeAllRanges();
                selection.addRange(range);
            } else {
                doc.body.appendChild(img);
            }
        } catch {}
    }

    function setupEditorHandlers(editor) {
        if (_patchedEditors.has(editor)) return;
        _patchedEditors.add(editor);

        let doc;
        try { doc = editor.editor.document; } catch { return; }
        if (!doc) return;

        doc.addEventListener('paste', function(e) {
            const cd = e.clipboardData || win.clipboardData;
            if (!cd) return;

            const imageItem = Array.from(cd.items || []).find(
                item => item.type && item.type.startsWith('image/')
            );

            if (imageItem) {
                e.preventDefault();
                e.stopPropagation();
                const file = imageItem.getAsFile();
                if (!file) return;
                const reader = new FileReader();
                reader.onload = function(evt) {
                    const dataUrl = evt.target.result;
                    try {
                        editor.execCommand('insertimage', {
                            src: dataUrl,
                            _src: dataUrl,
                            alt: '粘贴的图片'
                        });
                    } catch {
                        insertImageFallback(doc, dataUrl);
                    }
                    saveUndoSnapshot(editor);
                };
                reader.readAsDataURL(file);
                return;
            }

            setTimeout(() => saveUndoSnapshot(editor), 50);
            setTimeout(() => saveUndoSnapshot(editor), 200);
        }, true);

        doc.addEventListener('keydown', function(e) {
            if (!(e.ctrlKey || e.metaKey)) return;
            const isUndo = (e.key === 'z' || e.keyCode === 90) && !e.shiftKey;
            const isRedo = (e.key === 'y' || e.keyCode === 89)
                || ((e.key === 'z' || e.keyCode === 90) && e.shiftKey);
            if (isUndo || isRedo) {
                e.preventDefault();
                e.stopPropagation();
                try { editor.execCommand(isUndo ? 'undo' : 'redo'); } catch {}
            }
        }, true);

        try {
            editor.addListener('afterpaste', function() {
                setTimeout(() => saveUndoSnapshot(editor), 10);
                setTimeout(() => saveUndoSnapshot(editor), 100);
                setTimeout(() => saveUndoSnapshot(editor), 300);
            });
        } catch {}

        let _lastContent = '';
        let _saveTimer = null;
        try {
            const observer = new MutationObserver(function() {
                clearTimeout(_saveTimer);
                _saveTimer = setTimeout(function() {
                    try {
                        const currentContent = editor.getContent();
                        if (currentContent !== _lastContent) {
                            _lastContent = currentContent;
                            saveUndoSnapshot(editor);
                        }
                    } catch {}
                }, 200);
            });
            observer.observe(doc.body || doc.documentElement, {
                childList: true,
                subtree: true,
                characterData: true
            });
        } catch {}
    }

    Object.defineProperty(win, 'UE', {
        get() { return _UE; },
        set(newUE) {
            _UE = newUE;
            if (newUE && typeof newUE.getEditor === 'function') {
                const originalGetEditor = newUE.getEditor;
                newUE.getEditor = function(id, options) {
                    options = options || {};
                    options.pasteplain = false;
                    const editor = originalGetEditor.call(this, id, options);
                    const intervalId = setInterval(() => {
                        try {
                            if (editor && editor.editor && editor.options) {
                                clearInterval(intervalId);
                                editor.options.pasteplain = false;
                                editor.options.disablePasteImage = false;
                                editor.options.disableDraggable = false;
                                setupEditorHandlers(editor);
                            }
                        } catch {
                            clearInterval(intervalId);
                        }
                    }, 100);
                    return editor;
                };
            }
        },
        configurable: true
    });

    function removeElementRestrictions(element) {
        if (!element) return;
        ['paste', 'contextmenu', 'keydown', 'selectstart', 'dragstart', 'copy', 'cut']
            .forEach(event => {
                element['on' + event] = null;
                element.removeAttribute('on' + event);
            });
        element.removeAttribute('readonly');
        element.removeAttribute('disabled');
        Object.assign(element.style, {
            userSelect: 'text',
            webkitUserSelect: 'text',
            mozUserSelect: 'text',
            msUserSelect: 'text',
            pointerEvents: 'auto'
        });
    }

    function removeGlobalRestrictions() {
        ['paste', 'contextmenu', 'selectstart', 'dragstart', 'copy', 'cut', 'keydown']
            .forEach(event => { document['on' + event] = null; });
        const style = document.createElement('style');
        style.textContent = `
            * {
                -webkit-user-select: text !important;
                -moz-user-select: text !important;
                -ms-user-select: text !important;
                user-select: text !important;
            }
            input, textarea, [contenteditable] {
                user-select: text !important;
                pointer-events: auto !important;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    function startMutationObserver() {
        if (!document.body) return;
        new MutationObserver(mutations => {
            mutations.forEach(mutation => {
                mutation.addedNodes.forEach(node => {
                    if (node.nodeType !== 1) return;
                    if (node.matches && node.matches('input, textarea, [contenteditable]')) {
                        removeElementRestrictions(node);
                    }
                    if (node.tagName === 'IFRAME') {
                        setTimeout(() => {
                            try {
                                const iframeDoc = node.contentDocument;
                                if (iframeDoc) {
                                    iframeDoc.querySelectorAll('input, textarea, [contenteditable]')
                                        .forEach(el => removeElementRestrictions(el));
                                }
                            } catch {}
                        }, 500);
                    }
                    if (node.querySelectorAll) {
                        node.querySelectorAll('input, textarea, [contenteditable]')
                            .forEach(el => removeElementRestrictions(el));
                    }
                });
            });
        }).observe(document.body, { childList: true, subtree: true });
    }

    function enableExistingElements() {
        document.querySelectorAll('input, textarea, [contenteditable]')
            .forEach(el => removeElementRestrictions(el));
    }

    function setupGlobalShortcuts() {
        document.addEventListener('keydown', function(e) {
            if (!(e.ctrlKey || e.metaKey)) return;
            const isUndo = (e.key === 'z' || e.keyCode === 90) && !e.shiftKey;
            const isRedo = (e.key === 'y' || e.keyCode === 89)
                || ((e.key === 'z' || e.keyCode === 90) && e.shiftKey);
            if (!isUndo && !isRedo) return;
            try {
                if (typeof win.UE !== 'undefined' && win.UE.instants) {
                    for (const key in win.UE.instants) {
                        const ed = win.UE.instants[key];
                        if (ed && ed.isFocus && ed.isFocus()) {
                            e.preventDefault();
                            e.stopPropagation();
                            ed.execCommand(isUndo ? 'undo' : 'redo');
                            return;
                        }
                    }
                }
            } catch {}
        }, true);
    }

    function initPasteUnlockDom() {
        removeGlobalRestrictions();
        enableExistingElements();
        startMutationObserver();
        setupGlobalShortcuts();
    }

    if (document.body) initPasteUnlockDom();
    else document.addEventListener('DOMContentLoaded', initPasteUnlockDom);
}

if (isPasteUnlockEnabled() && isPasteUnlockWorkPage(location.href)) {
    initPasteUnlockModule(CX_PAGE);
}

const API_MGR_STORAGE_KEY = 'cx_helper_api_mgr_v4';
const API_PRESETS = {
openai: {
    name: 'OpenAI',
    url: 'https://api.openai.com/v1/chat/completions',
    models: [{ label: 'gpt-4o-mini', model: 'gpt-4o-mini', context: '128000' }]
},
deepseek: {
    name: 'DeepSeek',
    url: 'https://api.deepseek.com/v1/chat/completions',
    models: [{ label: 'deepseek-chat', model: 'deepseek-chat', context: '64000' }]
},
ollama: {
    name: 'Ollama',
    url: 'http://localhost:11434/v1/chat/completions',
    models: [{ label: 'llama3', model: 'llama3', context: '' }]
}
};

function genApiId() {
return 'api_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
}

function createDefaultApiEntry(presetKey) {
const p = API_PRESETS[presetKey] || API_PRESETS.openai;
return {
    id: genApiId(),
    name: p.name,
    url: p.url,
    apiKey: '',
    models: JSON.parse(JSON.stringify(p.models)),
    selectedModelIndex: 0,
    failoverEnabled: true,
    enabled: true,
    provider: presetKey
};
}

function createDefaultApiManagerState() {
const openai = createDefaultApiEntry('openai');
openai.id = 'api_openai_default';
return {
    failoverEnabled: true,
    defaultApiId: openai.id,
    currentApiId: openai.id,
    apis: [openai]
};
}

function migrateApiManagerState(state) {
if (!state || !Array.isArray(state.apis)) return createDefaultApiManagerState();
state.apis = state.apis.filter(a => a && !(a.provider === 'lunan' || a.provider === 'proxy' || a.id === 'api_lunan_proxy'));
if (!state.apis.length) return createDefaultApiManagerState();
if (!state.apis.some(a => a.id === state.defaultApiId)) state.defaultApiId = state.apis[0].id;
if (!state.apis.some(a => a.id === state.currentApiId)) state.currentApiId = state.apis[0].id;
return state;
}

function loadApiManagerState() {
try {
    if (typeof GM_getValue === 'function') {
        const gmRaw = GM_getValue(API_MGR_STORAGE_KEY, null);
        if (gmRaw) {
            const parsed = migrateApiManagerState(typeof gmRaw === 'string' ? JSON.parse(gmRaw) : gmRaw);
            if (parsed && Array.isArray(parsed.apis) && parsed.apis.length) return parsed;
        }
    }
    const raw = localStorage.getItem(API_MGR_STORAGE_KEY);
    if (raw) {
        const parsed = migrateApiManagerState(JSON.parse(raw));
        if (parsed && Array.isArray(parsed.apis) && parsed.apis.length) {
            try { if (typeof GM_setValue === 'function') GM_setValue(API_MGR_STORAGE_KEY, parsed); } catch {}
            return parsed;
        }
    }
    const legacyRaw = localStorage.getItem('cx_helper_api_mgr_v3');
    if (legacyRaw) {
        const parsed = migrateApiManagerState(JSON.parse(legacyRaw));
        if (parsed && Array.isArray(parsed.apis) && parsed.apis.length) {
            try { localStorage.setItem(API_MGR_STORAGE_KEY, JSON.stringify(parsed)); } catch {}
            try { if (typeof GM_setValue === 'function') GM_setValue(API_MGR_STORAGE_KEY, parsed); } catch {}
            return parsed;
        }
    }
} catch {}
return createDefaultApiManagerState();
}

let API_MANAGER = loadApiManagerState();

function saveApiManagerState(state) {
if (state) API_MANAGER = state;
try { localStorage.setItem(API_MGR_STORAGE_KEY, JSON.stringify(API_MANAGER)); } catch {}
try { if (typeof GM_setValue === 'function') GM_setValue(API_MGR_STORAGE_KEY, API_MANAGER); } catch {}
}

function getApiById(id) {
return (API_MANAGER.apis || []).find(a => a.id === id) || null;
}

function getCurrentApi() {
return getApiById(API_MANAGER.currentApiId) || getApiById(API_MANAGER.defaultApiId) || (API_MANAGER.apis || [])[0] || null;
}

function getDefaultApi() {
return getApiById(API_MANAGER.defaultApiId) || (API_MANAGER.apis || [])[0] || null;
}

function getSelectedModel(api) {
if (!api || !api.models || !api.models.length) return '';
const idx = Math.min(Math.max(0, api.selectedModelIndex || 0), api.models.length - 1);
return (api.models[idx].model || '').trim();
}

function getSelectedModelLabel(api) {
if (!api || !api.models || !api.models.length) return '';
const idx = Math.min(Math.max(0, api.selectedModelIndex || 0), api.models.length - 1);
return (api.models[idx].label || api.models[idx].model || '').trim();
}

function isOllamaLikeApi(api) {
const url = (api && api.url) || '';
return /ollama|11434|localhost|127\.0\.0\.1/i.test(url) || (api && api.provider === 'ollama');
}

function getApiChatUrl(api) {
return (api && api.url || '').trim();
}

function getApiModel(api) {
return getSelectedModel(api);
}

function isApiEntryConfigured(api) {
if (!api || api.enabled === false) return false;
const model = getSelectedModel(api);
if (!model) return false;
const url = (api.url || '').trim();
if (!url) return false;
if (isOllamaLikeApi(api)) return true;
const key = (api.apiKey || '').trim();
return !!key && key !== 'sk-你的密钥';
}

function isLocalApiManagerConfigured() {
    return getApisForFailover().length > 0;
}

function getNoUsableApiErrorMessage() {
    const defaultApi = getDefaultApi();
    if (!API_MANAGER.failoverEnabled && defaultApi && !isApiEntryConfigured(defaultApi)) {
        return 'AI 未配置：默认 API「' + (defaultApi.name || defaultApi.id) + '」未启用或未填写完整（地址/Key/模型），且容灾切换未开启；请在「设置 → AI 接口」补全默认 API 或开启容灾切换';
    }
    return 'AI 未配置：请在「设置 → AI 接口」中填写接口地址与 API Key';
}

function getApisForFailover() {
const defaultApi = getDefaultApi();
const ordered = [];
const seen = new Set();
const push = (a) => {
    if (!a || seen.has(a.id) || a.enabled === false) return;
    if (!isApiEntryConfigured(a)) return;
    seen.add(a.id);
    ordered.push(a);
};
push(defaultApi);
if (API_MANAGER.failoverEnabled) {
    (API_MANAGER.apis || []).forEach(a => {
        if (a.failoverEnabled !== false) push(a);
    });
}
return ordered;
}

function buildHeadersForApi(api) {
const headers = { 'Content-Type': 'application/json' };
const key = (api && api.apiKey || '').trim();
if (key) headers['Authorization'] = 'Bearer ' + key;
return headers;
}

function setActiveApiId(id) {
API_MANAGER.currentApiId = id;
saveApiManagerState();
try { updateAiStatusBadge(); } catch {}
}

function getModelsUrlFromChatUrl(chatUrl) {
const url = (chatUrl || '').trim().replace(/\/$/, '');
if (/\/chat\/completions$/i.test(url)) return url.replace(/\/chat\/completions$/i, '/models');
if (/\/completions$/i.test(url)) return url.replace(/\/completions$/i, '/models');
if (/\/models$/i.test(url)) return url;
return url + '/models';
}

function getApiModelsEndpoint(api) {
    const chatUrl = (api && api.url) || '';
    return getModelsUrlFromChatUrl(chatUrl);
}

function parseModelsListPayload(data) {
    let raw = [];
    if (Array.isArray(data)) raw = data;
    else if (Array.isArray(data?.data)) raw = data.data;
    else if (Array.isArray(data?.models)) raw = data.models;
    else if (Array.isArray(data?.data?.data)) raw = data.data.data;
    return raw.map((m) => {
        if (typeof m === 'string') return { label: m, model: m, context: '' };
        const id = (m && (m.id || m.name || m.model)) || '';
        const ctx = (m && (m.context_length || m.context || m.max_model_len || m.max_tokens)) || '';
        return { label: id, model: id, context: ctx ? String(ctx) : '' };
    }).filter((m) => m.model);
}

let _cxFetchModelsTimer = null;
const _cxAutoFetchedModelKeys = new Set();

function canAutoDetectModels(api) {
    if (!api) return false;
    if (!(api.url || '').trim()) return false;
    if (isOllamaLikeApi(api)) return true;
    return !!(api.apiKey || '').trim();
}

function setApiModelDetectStatus(text, ok) {
    const el = document.getElementById('cx-api-model-status');
    if (!el) return;
    el.textContent = text || '';
    el.style.color = ok === false ? 'var(--cx-danger)' : (ok ? 'var(--cx-success)' : '');
}

function mergeFetchedApiModels(api, list) {
    const existing = Array.isArray(api.models) ? api.models.slice() : [];
    const placeholder = !existing.length || existing.every((m) => {
        const id = (m.model || '').trim();
        return !id || /^(model-name|gpt-4o-mini|deepseek-chat|llama3|远程模型)$/i.test(id);
    });
    if (placeholder) {
        api.models = list.slice();
        api.selectedModelIndex = 0;
        return list.length;
    }
    const seen = new Set(existing.map((m) => (m.model || '').trim()));
    list.forEach((m) => {
        if (m.model && !seen.has(m.model)) {
            existing.push(m);
            seen.add(m.model);
        }
    });
    api.models = existing;
    return list.length;
}

async function autoDetectApiModels(api, opts) {
    opts = opts || {};
    if (!canAutoDetectModels(api)) return;
    const key = (api.id || '') + '|' + (api.url || '');
    if (!opts.force && _cxAutoFetchedModelKeys.has(key)) return;
    _cxAutoFetchedModelKeys.add(key);
    setApiModelDetectStatus('正在自动检测模型列表...', null);
    try {
        const list = await fetchModelsForApi(api);
        if (!list.length) throw new Error('未返回模型');
        mergeFetchedApiModels(api, list);
        saveApiManagerState();
        if (document.getElementById('cx-api-settings-body')) {
            renderApiSettingsBody({ skipAutoDetect: true });
        }
        setApiModelDetectStatus('已自动检测到 ' + list.length + ' 个模型', true);
        addLog('已自动检测 ' + (api.name || 'API') + ' 模型 ' + list.length + ' 个', 'success');
        try { updateAiStatusBadge(); } catch {}
    } catch (e) {
        _cxAutoFetchedModelKeys.delete(key);
        setApiModelDetectStatus('自动检测失败: ' + (e.message || e) + '（可点「获取模型列表」重试）', false);
    }
}

function scheduleAutoDetectApiModels(api) {
    clearTimeout(_cxFetchModelsTimer);
    _cxFetchModelsTimer = setTimeout(() => autoDetectApiModels(api, { force: true }), 900);
}

function parseSseChunkText(text, state) {
state.buffer += text;
const lines = state.buffer.split('\n');
state.buffer = lines.pop() || '';
const deltas = [];
for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || !trimmed.startsWith('data:')) continue;
    const payload = trimmed.slice(5).trim();
    if (payload === '[DONE]') continue;
    try {
        const json = JSON.parse(payload);
        const delta = (json.choices && json.choices[0] && json.choices[0].delta && json.choices[0].delta.content)
            || (json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content)
            || '';
        if (delta) deltas.push(delta);
    } catch {}
}
return deltas;
}

function fetchModelsForApi(api) {
const url = getApiModelsEndpoint(api);
if (!url) return Promise.reject(new Error('API 地址未配置'));
return new Promise((resolve, reject) => {
    GM_xmlhttpRequest({
        method: 'GET',
        url,
        headers: buildHeadersForApi(api),
        timeout: 15000,
        onload: (r) => {
            if (r.status >= 200 && r.status < 300) {
                try {
                    const data = JSON.parse(r.responseText);
                    resolve(parseModelsListPayload(data));
                } catch (e) { reject(e); }
            } else {
                reject(new Error('HTTP ' + r.status + ': ' + String(r.responseText || '').slice(0, 120)));
            }
        },
        onerror: () => reject(new Error('无法连接模型列表接口')),
        ontimeout: () => reject(new Error('获取模型列表超时'))
    });
});
}

function streamChatForApi(api, messages, options, onChunk) {
const model = getApiModel(api);
const url = getApiChatUrl(api);
if (!url) return Promise.reject(new Error('API 地址未配置'));
if (!model) return Promise.reject(new Error('模型未配置'));
const opts = options || {};
const timeoutMs = opts.timeoutMs || 120000;
const payload = applyChatCompletionOptions(api, { model, messages, stream: true }, opts);
const run = (body) => new Promise((resolve, reject) => {
    let lastLen = 0;
    let full = '';
    const sseState = { buffer: '' };
    GM_xmlhttpRequest({
        method: 'POST',
        url,
        headers: buildHeadersForApi(api),
        data: JSON.stringify(body),
        timeout: timeoutMs,
        onreadystatechange(resp) {
            try {
                if (resp.readyState >= 3) {
                    const chunk = String(resp.responseText || '').slice(lastLen);
                    lastLen = String(resp.responseText || '').length;
                    const deltas = parseSseChunkText(chunk, sseState);
                    for (const d of deltas) {
                        full += d;
                        if (onChunk) onChunk(d, full);
                    }
                }
                if (resp.readyState === 4) {
                    if (resp.status >= 200 && resp.status < 300) {
                        if (!full.trim()) {
                            try {
                                const data = JSON.parse(resp.responseText);
                                full = extractChatMessageContent(data.choices && data.choices[0] && data.choices[0].message) || '';
                                if (full && onChunk) onChunk(full, full);
                            } catch {}
                        }
                        resolve({ content: full, api });
                    } else {
                        const err = new Error('HTTP ' + resp.status + ': ' + String(resp.responseText || '').slice(0, 200));
                        err.status = Number(resp.status) || 0;
                        reject(err);
                    }
                }
            } catch (e) {
                if (resp.readyState === 4) reject(e);
            }
        },
        onerror: () => reject(new Error('无法连接 AI 服务')),
        ontimeout: () => reject(new Error('AI 响应超时'))
    });
});
return run(payload).catch((err) => {
    if (payload.thinking && Number(err && err.status) === 400) {
        const fallback = { ...payload };
        delete fallback.thinking;
        addLog('[' + (api && api.name || 'API') + '] 接口不接受 thinking 参数，已改为普通请求重试', 'warn');
        return run(fallback);
    }
    throw err;
});
}

function createChatAbortError() {
    try { return new DOMException('AI 请求已取消', 'AbortError'); }
    catch {
        const err = new Error('AI 请求已取消');
        err.name = 'AbortError';
        return err;
    }
}

function isChatAbortError(err) {
    return !!(err && (err.name === 'AbortError' || err.code === 'ABORT_ERR' || err.aborted === true));
}

function waitForChatRetry(ms, signal) {
    return new Promise((resolve, reject) => {
        if (signal && signal.aborted) { reject(createChatAbortError()); return; }
        let settled = false;
        let timer = null;
        const onAbort = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (signal && signal.removeEventListener) {
                try { signal.removeEventListener('abort', onAbort); } catch {}
            }
            reject(createChatAbortError());
        };
        timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            if (signal && signal.removeEventListener) {
                try { signal.removeEventListener('abort', onAbort); } catch {}
            }
            resolve();
        }, ms);
        if (signal && signal.addEventListener) signal.addEventListener('abort', onAbort, { once: true });
    });
}

function extractMessageTextField(value) {
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) {
        return value.map((part) => {
            if (typeof part === 'string') return part;
            if (!part || typeof part !== 'object') return '';
            if (typeof part.text === 'string') return part.text;
            if (part.text && typeof part.text.value === 'string') return part.text.value;
            if (typeof part.content === 'string') return part.content;
            return '';
        }).join('');
    }
    if (value && typeof value === 'object') {
        if (typeof value.text === 'string') return value.text;
        if (value.text && typeof value.text.value === 'string') return value.text.value;
    }
    return '';
}

function extractJsonAnswerSnippet(text) {
    const source = String(text || '').trim();
    if (!source) return '';
    const tryParse = (candidate) => {
        try {
            const obj = JSON.parse(candidate);
            if (!obj || typeof obj !== 'object') return '';
            if (Array.isArray(obj) || obj.answer != null || obj.answers != null) return candidate;
        } catch {}
        return '';
    };
    const direct = tryParse(source);
    if (direct) return direct;
    const fenced = source.match(/```(?:json|text)?\s*([\s\S]*?)```/i);
    if (fenced) {
        const hit = tryParse(String(fenced[1] || '').trim());
        if (hit) return hit;
    }
    const answerObj = source.match(/\{\s*"(?:answer|answers)"\s*:[\s\S]*\}/);
    return answerObj ? tryParse(answerObj[0]) : '';
}

function extractChatMessageContent(message) {
    if (!message) return '';
    const content = extractMessageTextField(message.content);
    if (String(content).trim()) return content;
    // 思考模型额度耗尽时 content 为空，完整 JSON 答案偶发只出现在 reasoning 字段。
    const reasoning = extractMessageTextField(message.reasoning_content != null ? message.reasoning_content : message.reasoning);
    return extractJsonAnswerSnippet(reasoning);
}

function isDeepSeekLikeApi(api) {
    return /deepseek/i.test(getApiChatUrl(api) || '') || /deepseek/i.test(getApiModel(api) || '');
}

function shouldDisableThinking(api, opts) {
    if (opts && opts.disableThinking === false) return false;
    if (opts && opts.disableThinking === true) return true;
    return isDeepSeekLikeApi(api);
}

function applyChatCompletionOptions(api, payload, opts) {
    const options = opts || {};
    if (options.temperature != null) payload.temperature = options.temperature;
    if (options.max_tokens != null) payload.max_tokens = options.max_tokens;
    if (options.top_p != null) payload.top_p = options.top_p;
    if (options.frequency_penalty != null) payload.frequency_penalty = options.frequency_penalty;
    if (options.presence_penalty != null) payload.presence_penalty = options.presence_penalty;
    if (shouldDisableThinking(api, options)) payload.thinking = { type: 'disabled' };
    return payload;
}

function raiseMaxTokensAfterLength(payload) {
    const current = Number(payload && payload.max_tokens);
    const next = Number.isFinite(current) && current > 0 ? Math.max(current * 4, 4096) : 4096;
    payload.max_tokens = Math.min(16384, next);
}

function isRetryableChatError(err) {
    if (!err || isChatAbortError(err)) return false;
    if (err.retryable === true) return true;
    if (err.retryable === false) return false;
    const status = Number(err.status);
    return status === 429 || (status >= 500 && status <= 599);
}

function requestChatOnce(api, url, payload, timeoutMs, signal) {
    return new Promise((resolve, reject) => {
        if (signal && signal.aborted) { reject(createChatAbortError()); return; }
        let settled = false;
        let req = null;
        let onAbort = null;
        const cleanup = () => {
            if (signal && onAbort && signal.removeEventListener) {
                try { signal.removeEventListener('abort', onAbort); } catch {}
            }
        };
        const finishResolve = (value) => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve(value);
        };
        const finishReject = (err) => {
            if (settled) return;
            settled = true;
            cleanup();
            reject(err);
        };
        if (signal && signal.addEventListener) {
            onAbort = () => {
                try { if (req && typeof req.abort === 'function') req.abort(); } catch {}
                finishReject(createChatAbortError());
            };
            signal.addEventListener('abort', onAbort, { once: true });
        }
        try {
            req = GM_xmlhttpRequest({
                method: 'POST',
                url,
                headers: buildHeadersForApi(api),
                data: JSON.stringify(payload),
                timeout: timeoutMs,
                onload(resp) {
                    try {
                        const status = Number(resp && resp.status) || 0;
                        const rawText = String((resp && resp.responseText) == null ? '' : resp.responseText);
                        if (status < 200 || status >= 300) {
                            const snippet = rawText.trim().slice(0, 240);
                            const err = new Error('HTTP ' + status + (snippet ? ': ' + snippet : ''));
                            err.status = status;
                            err.retryable = status === 429 || (status >= 500 && status <= 599);
                            finishReject(err);
                            return;
                        }
                        if (!rawText.trim()) {
                            const err = new Error('AI 返回空响应体');
                            err.retryable = true;
                            finishReject(err);
                            return;
                        }
                        let data;
                        try {
                            data = JSON.parse(rawText);
                        } catch (parseErr) {
                            finishReject(new Error('AI 返回内容不是有效 JSON: ' + rawText.trim().slice(0, 160)));
                            return;
                        }
                        if (data && data.error) {
                            const errorValue = data.error;
                            let detail = '';
                            if (typeof errorValue === 'string') detail = errorValue;
                            else if (errorValue && typeof errorValue.message === 'string') detail = errorValue.message;
                            else {
                                try { detail = JSON.stringify(errorValue); } catch { detail = String(errorValue); }
                            }
                            finishReject(new Error('API 返回错误: ' + String(detail || '未知错误').slice(0, 300)));
                            return;
                        }
                        const choice = data && Array.isArray(data.choices) ? data.choices[0] : null;
                        const message = choice && choice.message;
                        const finishReason = choice && choice.finish_reason != null ? String(choice.finish_reason) : '';
                        const content = extractChatMessageContent(message);
                        if (!content.trim()) {
                            let reason = finishReason ? '（finish_reason: ' + finishReason + '）' : '';
                            if (finishReason === 'length') reason += '，可能达到 max_tokens 限制';
                            else if (finishReason === 'content_filter') reason += '，内容被安全策略过滤';
                            const err = new Error('AI 返回内容为空' + reason);
                            err.retryable = true;
                            err.finishReason = finishReason;
                            finishReject(err);
                            return;
                        }
                        finishResolve({ content, api, raw: data, finishReason });
                    } catch (e) {
                        finishReject(e);
                    }
                },
                onerror() {
                    const err = new Error('无法连接 AI 服务');
                    err.retryable = true;
                    finishReject(err);
                },
                ontimeout() {
                    const err = new Error('AI 响应超时');
                    err.retryable = true;
                    finishReject(err);
                },
                onabort() {
                    finishReject(createChatAbortError());
                }
            });
        } catch (e) {
            finishReject(e);
        }
    });
}

async function chatOnceForApi(api, messages, options) {
    const model = getApiModel(api);
    const url = getApiChatUrl(api);
    if (!url) throw new Error('API 地址未配置');
    if (!model) throw new Error('模型未配置');
    const opts = options || {};
    const timeoutMs = opts.timeoutMs || 120000;
    const payload = applyChatCompletionOptions(api, { model, messages, stream: false }, opts);
    const signal = opts.signal || null;
    const maxRetries = 2;
    const backoffMs = [600, 1200];
    let lastErr = null;
    let thinkingRejected = false;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        if (signal && signal.aborted) throw createChatAbortError();
        try {
            return await requestChatOnce(api, url, payload, timeoutMs, signal);
        } catch (e) {
            lastErr = e;
            if (isChatAbortError(e)) throw e;
            if (!thinkingRejected && payload.thinking && Number(e.status) === 400) {
                thinkingRejected = true;
                delete payload.thinking;
                addLog('[' + (api && api.name || 'API') + '] 接口不接受 thinking 参数，已改为普通请求重试', 'warn');
                attempt--;
                continue;
            }
            const lengthEmpty = e && (e.finishReason === 'length' || /finish_reason:\s*length/.test(String(e.message || '')));
            if (lengthEmpty) {
                raiseMaxTokensAfterLength(payload);
                if (!thinkingRejected) payload.thinking = { type: 'disabled' };
                addLog('[' + (api && api.name || 'API') + '] 思考占用了输出额度，已提高 max_tokens 并关闭思考后重试', 'warn');
            }
            if (!isRetryableChatError(e) || attempt >= maxRetries) throw e;
            const waitMs = backoffMs[Math.min(attempt, backoffMs.length - 1)];
            addLog('[' + (api && api.name || 'API') + '] 请求失败，' + waitMs + 'ms 后重试 ' + (attempt + 1) + '/' + maxRetries + ': ' + (e && e.message || e), 'warn');
            await waitForChatRetry(waitMs, signal);
        }
    }
    throw lastErr || new Error('AI 请求失败');
}

async function aiChatOnceWithFailover(messages, options) {
    const apis = getApisForFailover();
    if (!apis.length) {
        throw new Error(getNoUsableApiErrorMessage());
    }
    let lastErr = null;
    for (let i = 0; i < apis.length; i++) {
        const api = apis[i];
        try {
            if (i > 0) addLog('容灾切换 → ' + (api.name || api.id), 'warn');
            setActiveApiId(api.id);
            return await chatOnceForApi(api, messages, options || {});
        } catch (e) {
            if (isChatAbortError(e)) throw e;
            lastErr = e;
            if (i < apis.length - 1 && API_MANAGER.failoverEnabled) {
                addLog('[' + (api.name || api.id) + '] 失败: ' + (e && e.message || e), 'warn');
            }
        }
    }
    throw lastErr || new Error('所有 API 均调用失败');
}

async function aiChatWithFailover(messages, options, onChunk) {
    const apis = getApisForFailover();
    if (!apis.length) {
        throw new Error(getNoUsableApiErrorMessage());
    }
    let lastErr = null;
    for (let i = 0; i < apis.length; i++) {
        const api = apis[i];
        try {
            if (i > 0) addLog('容灾切换 → ' + (api.name || api.id), 'warn');
            setActiveApiId(api.id);
            const result = await streamChatForApi(api, messages, options, onChunk);
            return { choices: [{ message: { content: result.content } }], _api: api };
        } catch (e) {
            if (isChatAbortError(e)) throw e;
            lastErr = e;
            if (i < apis.length - 1 && API_MANAGER.failoverEnabled) {
                addLog('[' + (api.name || api.id) + '] 失败: ' + (e && e.message || e), 'warn');
            }
        }
    }
    throw lastErr || new Error('所有 API 均调用失败');
}

function getActiveAiDisplayInfo() {
const local = getCurrentApi();
if (local && isApiEntryConfigured(local)) {
    return {
        tag: local.name || 'API',
        model: getSelectedModelLabel(local) || getSelectedModel(local)
    };
}
return { tag: '未配置', model: '' };
}

function deepseekChat(messages, options = {}) {
return aiChatWithFailover(messages, options, null);
}
let isAnswering = false;
let questionCatalog = null;
let questionSelection = new Set();
let isStudyingChapters = false;
let studyIntervalId = null;
const PANEL_REG_KEY = 'cx_helper_active_panel_v2';
const PANEL_REOPEN_KEY = 'cx_helper_reopen_panel';
const CX_ROOT_ID = 'cx-helper-root';
const CX_SIDEBAR_WIDTH = 380;
const CX_SIDEBAR_WIDE_WIDTH = 720;
const CX_SIDEBAR_TAB_POS_KEY = 'cx_helper_sidebar_tab_top';
const CX_SIDEBAR_TAB_CLICK_THRESHOLD = 5;
let cxPanelVisible = false;
let cxForceOpenSidebar = false;
const PANEL_INSTANCE_ID = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
const FRAME_DEPTH = (() => { let d = 0; try { let w = window; while (w !== w.top) { d++; w = w.parent; } } catch { d = 999; } return d; })();
let isActiveOwner = false;
let createdPanelEl = null;
const HEARTBEAT_INTERVAL_MS = 2000;
const STALE_MS = 4000;
let heartbeatTimerId = null;
let lastAutoSkipTs = 0;
let emptyChecksCount = 0;
let lastEmptySectionKey = '';
let currentStudySectionKey = '';
let chapterQuizHandledSectionKey = '';
let chapterQuizEnteringSectionKey = '';
let chapterQuizEnterRetryAt = 0;

const CX_PANEL_HOSTS = ['mooc1.chaoxing.com', 'mooc1-api.chaoxing.com', 'mooc2-ans.chaoxing.com'];

function isCxPanelHost(hostname) {
    return CX_PANEL_HOSTS.includes(String(hostname || '').toLowerCase());
}

function isChapterStudyFrameHostUrl(url) {
    return /^https:\/\/(?:mooc1(?:-\d+)?|mooc1-api|mooc2-ans)\.chaoxing\.com\/(?:mooc-ans\/)?mycourse\/studentstudy\?(?:[^#]*&)?chapterId(?:=|%3D)/i.test(String(url || ''));
}

function isKnowledgeCardsPath(pathnameOrUrl) {
    const s = String(pathnameOrUrl || '');
    return /\/(?:mooc-ans\/)?knowledge\/cards(?:[/?#]|$)/i.test(s) || s.includes('/knowledge/cards');
}

function isChapterStudyPageContext() {
    try {
        if (isChapterStudyFrameHostUrl(window.top.location.href)) return true;
    } catch {}
    try {
        if (isChapterStudyFrameHostUrl(location.href)) return true;
    } catch {}
    return false;
}

function shouldPreferOuterFramePanel() {
    try {
        if (isMooc1WorkPage(window.top.location.href)) return true;
        if (isChapterStudyFrameHostUrl(window.top.location.href)) return true;
    } catch {}
    try {
        if (isMooc1WorkPage(location.href)) return true;
        return isChapterStudyFrameHostUrl(location.href);
    } catch {}
    return false;
}

function isTopWindow() {
    try { return window.self === window.top; } catch { return true; }
}

function isNestedInFrame() {
    try { return window.self !== window.top; } catch { return false; }
}

function canAccessTopWindow() {
    try {
        void window.top.location.href;
        return true;
    } catch { return false; }
}

function topIsPanelContext() {
    try { return isMooc1PanelContext(window.top.location.href); } catch { return false; }
}

/** 同一浏览器标签页只挂载一个面板：优先顶层窗口，子 iframe 不重复创建 */
function shouldMountPanelInThisFrame(force) {
    if (force) return true;
    if (!isMooc1PanelContext()) return false;
    if (!isNestedInFrame()) return true;
    if (canAccessTopWindow() && topIsPanelContext()) return false;
    try {
        if (isMooc1WorkPage(window.top.location.href)) return false;
    } catch {}
    return !shouldPreferOuterFramePanel() || FRAME_DEPTH === 0;
}

function isWorkPageOwnerFrame() {
    return isMooc1WorkPage(location.href) && shouldMountPanelInThisFrame();
}

function forceWorkPageOwnership() {
    if (!shouldMountPanelInThisFrame()) return false;
    const nowTs = Date.now();
    setActivePanelRecord({
        id: PANEL_INSTANCE_ID,
        depth: FRAME_DEPTH,
        ts: nowTs,
        aliveTs: nowTs,
        url: location.href,
        workPage: isMooc1WorkPage(location.href),
        isTop: isTopWindow()
    });
    isActiveOwner = true;
    return true;
}

const CX_API_BRUSH_PAGE_URL = 'https://i.chaoxing.com/base/settings';

function openApiBrushPage() {
    try {
        if (typeof unsafeWindow.__cxOpenBrushPage === 'function') {
            unsafeWindow.__cxOpenBrushPage(CX_API_BRUSH_PAGE_URL);
            return;
        }
    } catch {}
    window.open(CX_API_BRUSH_PAGE_URL, '_blank');
}

function isMooc1WorkPage(url) {
    try {
        const u = new URL(String(url || location.href), location.origin);
        if (!/\.chaoxing\.com$/i.test(u.hostname)) return false;
        if (/\/mooc-ans\/mooc2\/work\/(?:dowork|view)/i.test(u.pathname)) return true;
        if (/[?&]workId=/i.test(u.search)) return true;
    } catch {}
    return false;
}

function isMooc1PanelContext(url) {
    try {
        const check = (href) => {
            const u = new URL(String(href), location.origin);
            if (isCxPanelHost(u.hostname)) return true;
            return isMooc1WorkPage(href);
        };
        if (url) return check(url);
        if (check(location.href)) return true;
        try {
            if (window.top !== window) return check(window.top.location.href);
        } catch {}
    } catch {}
    return false;
}

function isPanelBlockedPage(url) {
    return !isMooc1PanelContext(url);
}

const PLUGIN_ICON_URL = 'https://tc.lunan.cloud/i/2026/05/31/lsz1xk.png';

const CX_SVG_ICONS = {
    logo: '<path d="M12 3 2 8l10 5 10-5-10-5Z" fill="#818cf8"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" fill="none" stroke="#818cf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 8v7" fill="none" stroke="#818cf8" stroke-width="2" stroke-linecap="round"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    minus: '<path d="M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    plus: '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    play: '<polygon points="8,5 19,12 8,19" fill="currentColor"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>',
    skipForward: '<polygon points="8,5 16,12 8,19" fill="currentColor"/><rect x="17" y="5" width="3" height="14" rx="1" fill="currentColor"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
    check: '<path d="M20 6 9 17l-5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    warning: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 9v4M12 17h.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    info: '<circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 16v-4M12 8h.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    error: '<circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15 9-6 6M9 9l6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    spinner: '<circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M21 3v6h-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    clipboard: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="8" y="2" width="8" height="4" rx="1" stroke="currentColor" stroke-width="2" fill="none"/>'
};

function cxIcon(name, opts) {
    opts = opts || {};
    const size = opts.size || 20;
    const inner = CX_SVG_ICONS[name];
    if (!inner) return '';
    const cls = ['cx-svg', 'cx-svg-' + name, opts.className || '', opts.spin ? 'cx-svg-spin' : ''].filter(Boolean).join(' ');
    return '<svg class="' + cls + '" xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + inner + '</svg>';
}

function cxPluginLogoImg(opts) {
    opts = opts || {};
    const size = opts.size || 24;
    const cls = ['cx-plugin-logo-img', opts.className || ''].filter(Boolean).join(' ');
    return '<img class="' + cls + '" src="' + PLUGIN_ICON_URL + '" alt="路南研习助手" width="' + size + '" height="' + size + '" draggable="false" decoding="async" />';
}

function cxLogIconName(type) {
    const map = { success: 'check', error: 'error', warning: 'warning', warn: 'warning', info: 'info', debug: 'info' };
    return map[type] || 'info';
}

function cxIconLabel(name, text, opts) {
    return '<span class="cx-icon-label">' + cxIcon(name, opts) + '<span>' + text + '</span></span>';
}
const PANEL_TASK_RETRY_MAX = 15;
const PANEL_TASK_RETRY_MS = 400;
let pluginLoaderEl = null;
let pluginLoaderProgress = 0;
let pluginLoaderHideTimer = null;
let panelTaskRetryCount = 0;
let questionLoadRunning = false;
let pluginLoadRunning = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function showPluginLoader() {
    if (pluginLoaderEl || !document.body) return;
    const wrap = document.createElement('div');
    wrap.id = 'cx-plugin-loader';
    wrap.innerHTML =
        '<div class="cx-loader-card">' +
            '<div class="cx-loader-icon">' + cxPluginLogoImg({ size: 72, className: 'cx-loader-logo' }) + '</div>' +
            '<div class="cx-loader-title">路南学习通研习助手</div>' +
            '<div class="cx-loader-sub">智能刷课 · 自动答题</div>' +
            '<div class="cx-loader-steps">' +
                '<div class="cx-loader-step cx-step-active" data-step="1">' +
                    '<span class="cx-loader-step-dot"></span>' +
                    '<span class="cx-loader-step-text">插件加载</span>' +
                '</div>' +
                '<div class="cx-loader-step" data-step="2">' +
                    '<span class="cx-loader-step-dot"></span>' +
                    '<span class="cx-loader-step-text">题目识别</span>' +
                '</div>' +
            '</div>' +
            '<div class="cx-loader-track"><div class="cx-loader-bar"></div></div>' +
            '<div class="cx-loader-meta">' +
                '<span class="cx-loader-status">插件启动中...</span>' +
                '<span class="cx-loader-percent">0%</span>' +
            '</div>' +
        '</div>';
    document.body.appendChild(wrap);
    pluginLoaderEl = wrap;
    pluginLoaderProgress = 0;
    requestAnimationFrame(() => wrap.classList.add('cx-loader-visible'));
}

function setLoaderStep(step, state) {
    if (!pluginLoaderEl) return;
    pluginLoaderEl.querySelectorAll('.cx-loader-step').forEach((el) => {
        const n = parseInt(el.getAttribute('data-step'), 10);
        el.classList.remove('cx-step-active', 'cx-step-done');
        if (n < step || (n === step && state === 'done')) el.classList.add('cx-step-done');
        else if (n === step && state === 'active') el.classList.add('cx-step-active');
    });
}

function setPluginLoaderProgress(pct, text) {
    if (!pluginLoaderEl) showPluginLoader();
    if (!pluginLoaderEl) return;
    pluginLoaderProgress = Math.max(pluginLoaderProgress, Math.min(100, pct));
    const bar = pluginLoaderEl.querySelector('.cx-loader-bar');
    const status = pluginLoaderEl.querySelector('.cx-loader-status');
    const percent = pluginLoaderEl.querySelector('.cx-loader-percent');
    if (bar) bar.style.width = pluginLoaderProgress + '%';
    if (status && text) status.textContent = text;
    if (percent) percent.textContent = Math.round(pluginLoaderProgress) + '%';
}

function hidePluginLoader(delay) {
    if (!pluginLoaderEl) return;
    if (pluginLoaderHideTimer) clearTimeout(pluginLoaderHideTimer);
    pluginLoaderHideTimer = setTimeout(() => {
        if (!pluginLoaderEl) return;
        pluginLoaderEl.classList.add('cx-loader-hide');
        setTimeout(() => {
            try { pluginLoaderEl.remove(); } catch {}
            pluginLoaderEl = null;
            pluginLoaderHideTimer = null;
        }, 380);
    }, delay == null ? 450 : delay);
}

async function runPluginLoadSequence() {
    if (pluginLoadRunning) return;
    pluginLoadRunning = true;
    showPluginLoader();
    try {
        setLoaderStep(1, 'active');
        setPluginLoaderProgress(12, '插件启动中...');
        await sleep(50);

        setPluginLoaderProgress(35, '正在加载 API 配置...');
        await sleep(60);

        setPluginLoaderProgress(65, isLocalApiManagerConfigured() ? 'AI 服务已就绪' : '等待 AI 配置...');
        setPluginLoaderProgress(85, '初始化操作面板...');
        mountPanelIfOwner();
        try { updateAiStatusBadge(); } catch {}

        setLoaderStep(1, 'done');
        setPluginLoaderProgress(100, '插件加载完成');
        hidePluginLoader(350);

        runQuestionLoadSequence();
    } catch {
        hidePluginLoader(200);
        mountPanelIfOwner();
        runQuestionLoadSequence();
    } finally {
        pluginLoadRunning = false;
    }
}

function setQuestionLoadStatus(text) {
    const panel = document.getElementById('answer-helper-panel');
    const listEl = document.getElementById('cx-qp-list');
    if (!listEl) return;
    panel?.classList.add('has-question-picker');
    syncCxSidebarPush();
    listEl.innerHTML =
        '<div class="cx-qp-loading">' +
            cxIcon('spinner', { size: 28, className: 'cx-qp-spinner-svg', spin: true }) +
            '<span>' + text + '</span>' +
        '</div>';
}

async function runQuestionLoadSequence() {
    if (questionLoadRunning) return;
    questionLoadRunning = true;
    panelTaskRetryCount = 0;
    setQuestionLoadStatus('正在识别题目...');

    try {
        let attempt = 0;
        while (attempt < PANEL_TASK_RETRY_MAX) {
            if (hasDetectableTaskDeep()) break;
            attempt++;
            panelTaskRetryCount = attempt;
            setQuestionLoadStatus('扫描题目 (' + attempt + '/' + PANEL_TASK_RETRY_MAX + ')...');
            await sleep(PANEL_TASK_RETRY_MS);
        }

        if (hasDetectableTaskDeep()) {
            refreshQuestionPicker();
            const n = questionCatalog?.items?.length || 0;
            if (n > 0) {
                addLog('题目加载完成，共 ' + n + ' 题', 'success');
            } else {
                setQuestionLoadStatus('暂未识别到题目，可点刷新重试');
                try { broadcastBridge({ action: 'question-scan-request' }); } catch {}
            }
        } else {
            try { broadcastBridge({ action: 'question-scan-request' }); } catch {}
            const panel = document.getElementById('answer-helper-panel');
            panel?.classList.remove('has-question-picker');
            syncCxSidebarPush();
            showNoTaskToast();
        }
    } catch {
        setQuestionLoadStatus('题目识别失败，请点刷新重试');
    } finally {
        questionLoadRunning = false;
    }
}

function beginPluginLoadSequence() {
    runPluginLoadSequence();
}

function resetPluginRuntimeForReload() {
    pluginLoadRunning = false;
    questionLoadRunning = false;
    panelTaskRetryCount = 0;
    if (pluginLoaderHideTimer) {
        clearTimeout(pluginLoaderHideTimer);
        pluginLoaderHideTimer = null;
    }
    try { document.getElementById('cx-plugin-loader')?.remove(); } catch {}
    pluginLoaderEl = null;
    pluginLoaderProgress = 0;
}

function forceClaimPanelOwnership(force) {
    if (!shouldMountPanelInThisFrame(!!force)) return false;
    const nowTs = Date.now();
    setActivePanelRecord({
        id: PANEL_INSTANCE_ID,
        depth: FRAME_DEPTH,
        ts: nowTs,
        aliveTs: nowTs,
        url: location.href,
        workPage: isMooc1WorkPage(location.href),
        isTop: isTopWindow()
    });
    isActiveOwner = true;
    return true;
}

function manualReloadPluginPanel() {
    try {
        if (IS_ZHS_PLATFORM) {
            createdPanelEl = createPanel();
            bindPanelEvents();
            initApiSettingsPanel();
            exposeLunanHelper();
            toggleCxSidebar(true);
            return;
        }
        if (!/\.chaoxing\.com$/i.test(location.hostname)) {
            alert('请在超星学习通（chaoxing.com）页面使用此功能。');
            return;
        }
        resetPluginRuntimeForReload();
        stopHeartbeat();
        destroyPanelAndStop();
        clearPanelRegistration();
        isActiveOwner = false;

        if (!isMooc1PanelContext() && !isMooc1WorkPage(location.href)) {
            if (!confirm('当前页面可能不是标准答题/学习页，仍要强制打开面板吗？')) return;
        }

        forceClaimPanelOwnership(true);
        cxForceOpenSidebar = true;
        beginPluginLoadSequence();

        if (isMooc1WorkPage(location.href) && shouldMountPanelInThisFrame(true)) {
            [500, 1500, 3000].forEach((ms) => setTimeout(retryWorkPagePanel, ms));
        }
    } catch (e) {
        alert('重载失败: ' + (e && e.message ? e.message : e));
    }
}

if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('重载插件 / 打开面板', manualReloadPluginPanel);
} else if (typeof GM !== 'undefined' && GM.menu && typeof GM.menu.register === 'function') {
    GM.menu.register('重载插件 / 打开面板', manualReloadPluginPanel);
}


function showFeedbackModal() {
    const mask = document.createElement('div');
    mask.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.32);z-index:999998;-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);';
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:50%;top:120px;transform:translateX(-50%);width:400px;background:#fff;border:1px solid #e4e4e7;border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,0.10);overflow:hidden;z-index:999999;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Microsoft YaHei","Segoe UI",Arial,sans-serif;';
    box.innerHTML = (
        '<div style="padding:16px 20px;border-bottom:1px solid #ededef;font-weight:600;font-size:14px;color:#18181b;letter-spacing:.2px;">意见反馈</div>' +
        '<div style="padding:22px 20px;text-align:center;">' +
            '<div style="margin-bottom:18px;font-size:12px;color:#5f5f68;line-height:1.7;">' +
                '如果您在使用过程中遇到问题或有任何建议，欢迎通过以下方式联系我们：' +
            '</div>' +
            '<div style="background:#fafafa;border:1px solid #ededef;border-radius:8px;padding:18px;margin:14px 0;">' +
                '<div style="font-size:10px;font-weight:500;color:#9a9aa2;margin-bottom:8px;letter-spacing:0.08em;text-transform:uppercase;">联系邮箱</div>' +
                '<div style="font-size:15px;font-weight:600;color:#18181b;cursor:pointer;display:inline-block;padding:3px 6px;border-radius:6px;transition:background 160ms ease;" onclick="navigator.clipboard.writeText(\'' + CONTACT_EMAIL + '\')" title="点击复制" onmouseover="this.style.background=\'#f4f4f5\'" onmouseout="this.style.background=\'transparent\'">' + CONTACT_EMAIL + '</div>' +
                '<div style="font-size:11px;color:#9a9aa2;margin-top:8px;">点击邮箱地址即可复制</div>' +
            '</div>' +
            '<div style="font-size:11px;color:#9a9aa2;margin-top:14px;line-height:1.7;">我们将会认真对待每一条反馈，并且尽快回复您的问题。您的建议是我们改进产品的重要动力！</div>' +
        '</div>' +
        '<div style="padding:14px 20px;background:#fafafa;border-top:1px solid #ededef;text-align:right;">' +
            '<button id="feedback-close" style="padding:8px 20px;border-radius:8px;border:1px solid #18181b;background:#18181b;color:#fff;cursor:pointer;font-size:12px;font-weight:500;transition:background 160ms ease;">关闭</button>' +
        '</div>'
    );
    document.body.appendChild(mask);
    document.body.appendChild(box);

    const closeBtn = box.querySelector('#feedback-close');
    function close() {
        try {
            box.remove();
            mask.remove();
        } catch {}
    }

    closeBtn.onclick = close;
    mask.onclick = close;


    const emailDiv = box.querySelector('[onclick*="clipboard"]');
    if (emailDiv) {
        emailDiv.addEventListener('click', function() {
            const originalText = this.innerHTML;
            this.innerHTML = cxIconLabel('check', '已复制到剪贴板', { size: 16 });
            this.style.color = '#2563eb';
            setTimeout(() => {
                this.innerHTML = originalText;
                this.style.color = '#333';
            }, 2000);
        });
    }
}

function showAnswerProgress(show) {
    const wrap = document.getElementById('cx-answer-progress-wrap');
    if (wrap) wrap.style.display = show ? 'block' : 'none';
}

function setAnswerProgress(done, total, label) {
    const bar = document.getElementById('cx-answer-progress-bar');
    const text = document.getElementById('cx-answer-progress-text');
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    if (bar) bar.style.width = pct + '%';
    if (text) text.textContent = label || ('进度 ' + done + '/' + total + ' (' + pct + '%)');
}

function resetStreamDisplay() {
    const el = document.getElementById('cx-answer-stream');
    if (el) el.textContent = '';
}

function appendStreamDisplay(_delta, full) {
    const el = document.getElementById('cx-answer-stream');
    if (el) {
        el.textContent = full;
        el.scrollTop = el.scrollHeight;
    }
}

let cxApiSettingsEditingId = null;
let cxApiSettingsSaveBound = false;
let cxActivePanelTab = 'main';

function switchCxPanelTab(tabName) {
    const panel = document.getElementById('answer-helper-panel');
    if (!panel) return;
    cxActivePanelTab = tabName;
    panel.querySelectorAll('.cx-panel-tab').forEach((tab) => {
        tab.classList.toggle('cx-active', tab.dataset.tab === tabName);
    });
    const main = document.getElementById('cx-tab-main');
    const settings = document.getElementById('cx-tab-settings');
    if (main) main.style.display = tabName === 'main' ? 'flex' : 'none';
    if (settings) settings.style.display = tabName === 'settings' ? 'flex' : 'none';
    if (tabName === 'settings') {
        panel.classList.remove('has-question-picker');
        initApiSettingsPanel();
    } else if (questionCatalog?.items?.length) {
        panel.classList.add('has-question-picker');
    } else {
        panel.classList.remove('has-question-picker');
    }
    syncCxSidebarPush();
}

function showApiSettingsModal() {
    toggleCxSidebar(true);
    switchCxPanelTab('settings');
}

function renderApiSettingsTop() {
    const top = document.getElementById('cx-api-settings-top');
    if (!top) return;
    const defaultOpts = (API_MANAGER.apis || []).map(a =>
        '<option value="' + a.id + '"' + (a.id === API_MANAGER.defaultApiId ? ' selected' : '') + '>' + (a.name || a.id) + '</option>'
    ).join('');
    const current = getApiById(cxApiSettingsEditingId);
    top.innerHTML =
        '<div class="cx-set-field">' +
            '<div class="cx-set-label-row">' +
                '<label class="cx-set-label" for="cx-api-default-select">默认 API</label>' +
                '<span class="cx-set-inline-note">当前使用 ' + (current ? current.name : '—') + '</span>' +
            '</div>' +
            '<select id="cx-api-default-select">' + defaultOpts + '</select>' +
        '</div>' +
        '<label class="cx-set-switch">' +
            '<input type="checkbox" id="cx-api-failover-global"' + (API_MANAGER.failoverEnabled ? ' checked' : '') + '>' +
            '<span class="cx-set-switch-track"><span class="cx-set-switch-thumb"></span></span>' +
            '<span class="cx-set-switch-text">' +
                '<span class="cx-set-switch-title">容灾切换</span>' +
                '<span class="cx-set-switch-desc">当前 API 失败时自动尝试其他已启用 API</span>' +
            '</span>' +
        '</label>';
    top.querySelector('#cx-api-default-select').onchange = (e) => {
        API_MANAGER.defaultApiId = e.target.value;
        saveApiManagerState();
        try { updateAiStatusBadge(); } catch {}
    };
    top.querySelector('#cx-api-failover-global').onchange = (e) => {
        API_MANAGER.failoverEnabled = !!e.target.checked;
        saveApiManagerState();
        try { updateAiStatusBadge(); } catch {}
    };
}

function renderApiSettingsTabs() {
    const tabs = document.getElementById('cx-api-settings-tabs');
    if (!tabs) return;
    let html = '';
    (API_MANAGER.apis || []).forEach(a => {
        html += '<button type="button" class="cx-api-tab' + (a.id === cxApiSettingsEditingId ? ' active' : '') + '" data-id="' + a.id + '">' + (a.name || 'API') + '</button>';
    });
    html += '<button type="button" class="cx-api-tab cx-api-tab-add" data-add="deepseek">+ DeepSeek</button>';
    html += '<button type="button" class="cx-api-tab cx-api-tab-add" data-add="ollama">+ Ollama</button>';
    html += '<button type="button" class="cx-api-tab cx-api-tab-add" data-add="openai">+ OpenAI</button>';
    tabs.innerHTML = html;
    tabs.querySelectorAll('.cx-api-tab[data-id]').forEach(btn => {
        btn.onclick = () => { cxApiSettingsEditingId = btn.getAttribute('data-id'); renderApiSettingsAll(); };
    });
    tabs.querySelectorAll('.cx-api-tab-add').forEach(btn => {
        btn.onclick = () => {
            const preset = btn.getAttribute('data-add');
            const entry = createDefaultApiEntry(preset);
            API_MANAGER.apis.push(entry);
            cxApiSettingsEditingId = entry.id;
            saveApiManagerState();
            renderApiSettingsAll();
        };
    });
}

function renderApiSettingsBody(opts) {
    const body = document.getElementById('cx-api-settings-body');
    if (!body) return;
    const api = getApiById(cxApiSettingsEditingId);
    if (!api) {
        body.innerHTML = '<div class="cx-api-empty">请选择或添加 API</div>';
        return;
    }

    const modelOpts = (api.models || []).map((m, i) =>
        '<option value="' + i + '"' + (i === (api.selectedModelIndex || 0) ? ' selected' : '') + '>' + (m.label || m.model) + '</option>'
    ).join('');
    const modelCards = (api.models || []).map((m, i) => {
        const isCurrent = i === (api.selectedModelIndex || 0);
        return '<div class="cx-model-card' + (isCurrent ? ' is-current' : '') + '" data-idx="' + i + '">' +
            '<div class="cx-model-card-head">' +
                '<input type="text" class="cx-m-label" value="' + (m.label || '').replace(/"/g, '&quot;') + '" placeholder="菜单显示名">' +
                '<button type="button" class="cx-model-del cx-m-del" data-idx="' + i + '" title="删除此模型">' +
                    '<svg class="cx-svg" xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>' +
                '</button>' +
            '</div>' +
            '<div class="cx-model-card-grid">' +
                '<label class="cx-model-cell">' +
                    '<span>请求模型</span>' +
                    '<input type="text" class="cx-m-model" value="' + (m.model || '').replace(/"/g, '&quot;') + '" placeholder="gpt-4o-mini">' +
                '</label>' +
                '<label class="cx-model-cell">' +
                    '<span>上下文</span>' +
                    '<input type="text" class="cx-m-ctx" value="' + (m.context || '').replace(/"/g, '&quot;') + '" placeholder="128000">' +
                '</label>' +
            '</div>' +
            '<button type="button" class="cx-model-use' + (isCurrent ? ' is-on' : '') + '" data-idx="' + i + '">' +
                (isCurrent ? '当前使用' : '设为当前') +
            '</button>' +
        '</div>';
    }).join('');
    body.innerHTML =
        '<div class="cx-set-field">' +
            '<label class="cx-set-label" for="cx-api-name">配置名称</label>' +
            '<input type="text" id="cx-api-name" value="' + (api.name || '').replace(/"/g, '&quot;') + '">' +
        '</div>' +
        '<div class="cx-set-field">' +
            '<label class="cx-set-label" for="cx-api-url">API 地址</label>' +
            '<input type="text" id="cx-api-url" value="' + (api.url || '').replace(/"/g, '&quot;') + '" placeholder="https://api.example.com/v1/chat/completions">' +
            '<div class="cx-set-note">OpenAI 兼容接口，需填写完整的 chat/completions 地址</div>' +
        '</div>' +
        '<div class="cx-set-field">' +
            '<label class="cx-set-label" for="cx-api-key">API Key</label>' +
            '<input type="password" id="cx-api-key" value="' + (api.apiKey || '').replace(/"/g, '&quot;') + '" placeholder="sk-...">' +
        '</div>' +
        '<div class="cx-set-divider"></div>' +
        '<div class="cx-set-subhead">' +
            '<span>模型</span>' +
            '<button type="button" id="cx-api-fetch-models" class="cx-api-btn cx-api-btn-ghost">获取模型列表</button>' +
        '</div>' +
        '<div class="cx-set-field">' +
            '<label class="cx-set-label" for="cx-api-model-select">当前使用模型</label>' +
            '<select id="cx-api-model-select">' + modelOpts + '</select>' +
            '<div id="cx-api-model-status" class="cx-set-note"></div>' +
        '</div>' +
        '<div class="cx-model-list" id="cx-api-models-tbody">' + modelCards + '</div>' +
        '<div class="cx-set-actions">' +
            '<button type="button" id="cx-api-add-model" class="cx-api-btn">+ 添加模型</button>' +
        '</div>' +
        '<div class="cx-set-note">填写地址与 Key 后会自动请求 /v1/models 检测可用模型；「菜单显示名」仅影响下拉框展示。</div>' +
        '<div class="cx-set-divider"></div>' +
        '<div class="cx-set-switch-list">' +
            '<label class="cx-set-switch cx-set-switch-row">' +
                '<input type="checkbox" id="cx-api-failover-item"' + (api.failoverEnabled !== false ? ' checked' : '') + '>' +
                '<span class="cx-set-switch-track"><span class="cx-set-switch-thumb"></span></span>' +
                '<span class="cx-set-switch-title">参与容灾切换</span>' +
            '</label>' +
        '</div>' +
        '<div class="cx-set-danger">' +
            '<button type="button" id="cx-api-delete-current" class="cx-api-btn danger">删除当前配置</button>' +
        '</div>';

    body.querySelector('#cx-api-name').oninput = (e) => { api.name = e.target.value; saveApiManagerState(); renderApiSettingsTabs(); renderApiSettingsTop(); };
    const failoverItem = body.querySelector('#cx-api-failover-item');
    if (failoverItem) failoverItem.onchange = (e) => { api.failoverEnabled = !!e.target.checked; saveApiManagerState(); };
    body.querySelector('#cx-api-url').oninput = (e) => {
        api.url = e.target.value;
        saveApiManagerState();
        scheduleAutoDetectApiModels(api);
    };
    body.querySelector('#cx-api-key').oninput = (e) => {
        api.apiKey = e.target.value;
        saveApiManagerState();
        scheduleAutoDetectApiModels(api);
    };
    body.querySelector('#cx-api-model-select').onchange = (e) => {
        api.selectedModelIndex = parseInt(e.target.value, 10) || 0;
        saveApiManagerState();
        updateAiStatusBadge();
    };
    body.querySelector('#cx-api-add-model').onclick = () => {
        api.models = api.models || [];
        api.models.push({ label: '新模型', model: 'model-name', context: '' });
        saveApiManagerState();
        renderApiSettingsBody();
    };
    body.querySelectorAll('.cx-m-del').forEach(btn => {
        btn.onclick = () => {
            const idx = parseInt(btn.getAttribute('data-idx'), 10);
            api.models.splice(idx, 1);
            if (!api.models.length) api.models.push({ label: 'gpt-4o-mini', model: 'gpt-4o-mini', context: '' });
            if (api.selectedModelIndex >= api.models.length) api.selectedModelIndex = 0;
            saveApiManagerState();
            renderApiSettingsBody();
        };
    });
    body.querySelectorAll('#cx-api-models-tbody .cx-model-card').forEach(card => {
        const idx = parseInt(card.getAttribute('data-idx'), 10);
        card.querySelector('.cx-m-label').oninput = (e) => {
            api.models[idx].label = e.target.value;
            saveApiManagerState();
            const sel = body.querySelector('#cx-api-model-select');
            if (sel && sel.options[idx]) sel.options[idx].textContent = e.target.value || api.models[idx].model || '';
        };
        card.querySelector('.cx-m-model').oninput = (e) => { api.models[idx].model = e.target.value; saveApiManagerState(); };
        card.querySelector('.cx-m-ctx').oninput = (e) => { api.models[idx].context = e.target.value; saveApiManagerState(); };
    });
    body.querySelectorAll('.cx-model-use').forEach(btn => {
        btn.onclick = () => {
            const idx = parseInt(btn.getAttribute('data-idx'), 10);
            if (api.selectedModelIndex === idx) return;
            api.selectedModelIndex = idx;
            saveApiManagerState();
            updateAiStatusBadge();
            renderApiSettingsBody({ skipAutoDetect: true });
        };
    });
    body.querySelector('#cx-api-fetch-models').onclick = async () => {
        const btn = body.querySelector('#cx-api-fetch-models');
        btn.disabled = true;
        btn.textContent = '获取中...';
        try {
            const list = await fetchModelsForApi(api);
            if (!list.length) throw new Error('未返回模型');
            api.models = list;
            api.selectedModelIndex = 0;
            saveApiManagerState();
            _cxAutoFetchedModelKeys.add((api.id || '') + '|' + (api.url || ''));
            addLog('已从 ' + api.name + ' 获取 ' + list.length + ' 个模型', 'success');
            renderApiSettingsBody({ skipAutoDetect: true });
            setApiModelDetectStatus('已检测到 ' + list.length + ' 个模型', true);
        } catch (e) {
            addLog('获取模型列表失败: ' + e.message, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = '获取模型列表';
        }
    };
    body.querySelector('#cx-api-delete-current').onclick = () => {
        if ((API_MANAGER.apis || []).length <= 1) {
            addLog('至少保留一个 API 配置', 'warn');
            return;
        }
        API_MANAGER.apis = API_MANAGER.apis.filter(a => a.id !== api.id);
        if (API_MANAGER.defaultApiId === api.id) API_MANAGER.defaultApiId = API_MANAGER.apis[0].id;
        if (API_MANAGER.currentApiId === api.id) API_MANAGER.currentApiId = API_MANAGER.apis[0].id;
        cxApiSettingsEditingId = API_MANAGER.apis[0].id;
        saveApiManagerState();
        try { updateAiStatusBadge(); } catch {}
        renderApiSettingsAll();
    };
    if (!(opts && opts.skipAutoDetect)) {
        autoDetectApiModels(api);
    }
}

function renderApiSettingsAll() {
    renderApiSettingsTop();
    renderApiSettingsTabs();
    renderApiSettingsBody();
}

function initApiSettingsPanel() {
    if (!document.getElementById('cx-tab-settings')) return;
    if (cxApiSettingsEditingId == null) {
        cxApiSettingsEditingId = API_MANAGER.currentApiId || API_MANAGER.defaultApiId;
    }
    if (!cxApiSettingsSaveBound) {
        cxApiSettingsSaveBound = true;
        document.getElementById('cx-api-settings-save')?.addEventListener('click', () => {
            saveApiManagerState();
            updateAiStatusBadge();
            addLog('API 配置已保存', 'success');
        });
        bindAnswerAccuracyControls();
    }
    syncAnswerAccuracyInputs();
    renderApiSettingsAll();
}

async function ensureAccessAllowed() {
    if (!isLocalApiManagerConfigured()) {
        throw new Error(getNoUsableApiErrorMessage());
    }
    return true;
}

function isPasteUnlockPageContext() {
    if (isPasteUnlockWorkPage(location.href)) return true;
    try { if (isPasteUnlockWorkPage(window.top.location.href)) return true; } catch {}
    return false;
}

function getPanelStorage() {
    try { return sessionStorage; } catch { return null; }
}

function clearPanelRegistration() {
    const store = getPanelStorage();
    try { store?.removeItem(PANEL_REG_KEY); } catch {}
    try { localStorage.removeItem(PANEL_REG_KEY); } catch {}
}

function consumePanelReopenFlag() {
    try {
        if (getPanelStorage()?.getItem(PANEL_REOPEN_KEY) === '1') {
            getPanelStorage()?.removeItem(PANEL_REOPEN_KEY);
            return true;
        }
    } catch {}
    return false;
}

function markPanelReopenAfterReload() {
    try { getPanelStorage()?.setItem(PANEL_REOPEN_KEY, '1'); } catch {}
    clearPanelRegistration();
}

function enforceSinglePanelInDocument() {
    const roots = document.querySelectorAll('#' + CX_ROOT_ID);
    if (roots.length > 1) {
        for (let i = 1; i < roots.length; i++) {
            try { roots[i].remove(); } catch {}
        }
    }
    const panels = document.querySelectorAll('#answer-helper-panel');
    if (panels.length > 1) {
        for (let i = 1; i < panels.length; i++) {
            try { panels[i].remove(); } catch {}
        }
    }
    return document.getElementById('answer-helper-panel') || null;
}

function getActivePanelRecord() {
    try {
        const raw = getPanelStorage()?.getItem(PANEL_REG_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch { return null; }
}
function setActivePanelRecord(rec) {
    try { getPanelStorage()?.setItem(PANEL_REG_KEY, JSON.stringify(rec)); } catch {}
}
function clearActivePanelRecordIfOwner() {
    try {
        const cur = getActivePanelRecord();
        if (cur && cur.id === PANEL_INSTANCE_ID) {
            clearPanelRegistration();
        }
    } catch {}
}
function shouldWeOwn(current) {
    const nowTs = Date.now();

    if (!shouldMountPanelInThisFrame()) {
        return { own: false, ts: nowTs };
    }

    try {
        if (isNestedInFrame() && canAccessTopWindow() && topIsPanelContext()) {
            return { own: false, ts: nowTs };
        }
        if (isMooc1WorkPage(window.top.location.href) && isNestedInFrame()) {
            return { own: false, ts: nowTs };
        }
    } catch {}

    try {
        if (current && current.isTop && isNestedInFrame()) {
            return { own: false, ts: nowTs };
        }
    } catch {}

    if (!current) return { own: true, ts: nowTs };

    if (!current.aliveTs || nowTs - current.aliveTs > STALE_MS) return { own: true, ts: nowTs };

    const currentDepth = Number.isFinite(current.depth) ? current.depth : 0;
    if (shouldPreferOuterFramePanel()) {
        if (FRAME_DEPTH < currentDepth) return { own: true, ts: nowTs };
        if (FRAME_DEPTH > currentDepth) return { own: false, ts: nowTs };
    } else {
        if (FRAME_DEPTH > currentDepth) return { own: true, ts: nowTs };
        if (FRAME_DEPTH < currentDepth) return { own: false, ts: nowTs };
    }

    try { if (current.url && current.url !== location.href) return { own: true, ts: nowTs }; } catch {}
    if (FRAME_DEPTH === currentDepth && nowTs > (current.ts || 0)) return { own: true, ts: nowTs };
    return { own: false, ts: nowTs };
}
function claimOwnership(force) {
    if (!shouldMountPanelInThisFrame(!!force)) {
        isActiveOwner = false;
        destroyPanelAndStop();
        return false;
    }
    if (isMooc1WorkPage(location.href) && !force) {
        const cur = getActivePanelRecord();
        if (cur && cur.id && cur.id !== PANEL_INSTANCE_ID && cur.isTop && isNestedInFrame()) {
            isActiveOwner = false;
            destroyPanelAndStop();
            return false;
        }
    }
    const cur = getActivePanelRecord();
    const decision = shouldWeOwn(cur);
    if (decision.own) {
        setActivePanelRecord({
            id: PANEL_INSTANCE_ID,
            depth: FRAME_DEPTH,
            ts: decision.ts,
            aliveTs: Date.now(),
            url: location.href,
            workPage: isMooc1WorkPage(location.href),
            isTop: isTopWindow()
        });
        isActiveOwner = true;
    } else {
        isActiveOwner = false;
        destroyPanelAndStop();
    }
    return isActiveOwner;
}
function startHeartbeat() {
    if (heartbeatTimerId) return;
    heartbeatTimerId = setInterval(() => {
        if (!isActiveOwner) return;
        const cur = getActivePanelRecord();

        if (!cur || cur.id !== PANEL_INSTANCE_ID) {
            isActiveOwner = false;
            stopHeartbeat();
            destroyPanelAndStop();
            return;
        }
        cur.aliveTs = Date.now();
        try { cur.url = location.href; } catch {}
        setActivePanelRecord(cur);
    }, HEARTBEAT_INTERVAL_MS);
}
function stopHeartbeat() { if (heartbeatTimerId) { clearInterval(heartbeatTimerId); heartbeatTimerId = null; } }
const cleanupOwnership = () => {
    stopHeartbeat();
    clearActivePanelRecordIfOwner();
};
window.addEventListener('beforeunload', cleanupOwnership);
window.addEventListener('pagehide', cleanupOwnership);

function getCxSidebarPushWidth() {
    const panel = document.getElementById('answer-helper-panel');
    if (panel?.classList.contains('has-question-picker')) return CX_SIDEBAR_WIDE_WIDTH;
    return CX_SIDEBAR_WIDTH;
}

function cxPushElement(el, enabled, width) {
    if (!el || el.id === CX_ROOT_ID) return;
    const w = width + 'px';
    if (enabled) {
        el.dataset.cxPushed = '1';
        el.style.setProperty('margin-right', w, 'important');
        el.style.setProperty('width', 'calc(100% - ' + w + ')', 'important');
        el.style.setProperty('max-width', 'calc(100vw - ' + w + ')', 'important');
        el.style.setProperty('box-sizing', 'border-box', 'important');
    } else if (el.dataset.cxPushed) {
        delete el.dataset.cxPushed;
        ['margin-right', 'width', 'max-width', 'box-sizing'].forEach((prop) => el.style.removeProperty(prop));
    }
}

function cxPushFixedElements(doc, enabled, width) {
    const win = doc.defaultView;
    if (!win) return;

    doc.querySelectorAll('[data-cx-fixed-push]').forEach((el) => {
        const orig = el.getAttribute('data-cx-fixed-orig-right');
        if (orig) el.style.setProperty('right', orig);
        else el.style.removeProperty('right');
        el.style.removeProperty('transition');
        el.removeAttribute('data-cx-fixed-push');
        el.removeAttribute('data-cx-fixed-orig-right');
    });

    if (!enabled) return;

    const nodes = doc.querySelectorAll('body *');
    const limit = Math.min(nodes.length, 3000);
    for (let i = 0; i < limit; i += 1) {
        const el = nodes[i];
        if (!el || el.id === CX_ROOT_ID || el.closest('#' + CX_ROOT_ID)) continue;
        let style;
        try {
            style = win.getComputedStyle(el);
        } catch {
            continue;
        }
        if (style.position !== 'fixed' && style.position !== 'sticky') continue;
        const right = style.right;
        if (!right || right === 'auto') continue;
        const rightPx = parseFloat(right);
        if (Number.isNaN(rightPx)) continue;
        let rect;
        try {
            rect = el.getBoundingClientRect();
        } catch {
            continue;
        }
        if (rect.right < win.innerWidth - 40) continue;

        el.setAttribute('data-cx-fixed-push', '1');
        el.setAttribute('data-cx-fixed-orig-right', right);
        el.style.setProperty('right', rightPx + width + 'px', 'important');
        el.style.setProperty('transition', 'right 0.28s ease', 'important');
    }
}

function cxPushDocument(doc, enabled, width) {
    if (!doc || !doc.documentElement) return;
    const html = doc.documentElement;
    const body = doc.body;
    if (body) cxPushElement(body, enabled, width);
    Array.from(html.children).forEach((child) => {
        if (child === body || child.id === CX_ROOT_ID) return;
        cxPushElement(child, enabled, width);
    });
    cxPushFixedElements(doc, enabled, width);
    if (enabled) html.style.setProperty('overflow-x', 'hidden', 'important');
    else html.style.removeProperty('overflow-x');
}

function applyCxPagePush(enabled) {
    const html = document.documentElement;
    const width = getCxSidebarPushWidth();
    html.classList.toggle('cx-helper-sidebar-push', enabled);
    const seen = new Set();
    const visit = (win) => {
        if (!win || seen.has(win)) return;
        seen.add(win);
        try {
            cxPushDocument(win.document, enabled, width);
        } catch {}
        try {
            const len = win.frames ? win.frames.length : 0;
            for (let i = 0; i < len; i += 1) {
                try { visit(win.frames[i]); } catch {}
            }
        } catch {}
    };
    try { visit(window); } catch {}
    try { if (window.top && window.top !== window) visit(window.top); } catch {}
}

function toggleCxSidebar(show) {
    const panel = document.getElementById('answer-helper-panel');
    if (!panel) return;
    cxPanelVisible = show !== undefined ? !!show : !cxPanelVisible;
    panel.classList.toggle('cx-sidebar-visible', cxPanelVisible);
    document.documentElement.classList.toggle('cx-helper-sidebar-open', cxPanelVisible);
    applyCxPagePush(cxPanelVisible);
}

function syncCxSidebarPush() {
    if (cxPanelVisible) applyCxPagePush(true);
}

function readSidebarTabTop() {
    try {
        const raw = getPanelStorage()?.getItem(CX_SIDEBAR_TAB_POS_KEY);
        const top = parseFloat(raw);
        if (Number.isFinite(top)) return top;
    } catch {}
    return null;
}

function saveSidebarTabTop(top) {
    try { getPanelStorage()?.setItem(CX_SIDEBAR_TAB_POS_KEY, String(Math.round(top))); } catch {}
}

function clampSidebarTabTop(tab, top) {
    const margin = 12;
    const halfH = (tab?.offsetHeight || 72) / 2;
    const maxTop = (window.innerHeight || document.documentElement.clientHeight) - margin - halfH;
    const minTop = margin + halfH;
    return Math.max(minTop, Math.min(maxTop, top));
}

function applySidebarTabPosition(tab) {
    if (!tab) return;
    const saved = readSidebarTabTop();
    tab.style.right = '0';
    tab.style.left = 'auto';
    tab.style.transform = 'translateY(-50%)';
    if (saved == null) {
        tab.style.top = '50%';
        return;
    }
    tab.style.top = clampSidebarTabTop(tab, saved) + 'px';
}

function setupSidebarTabDrag(tab, onClick) {
    if (!tab || tab.dataset.cxTabDragInit === '1') return;
    tab.dataset.cxTabDragInit = '1';

    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let offsetY = 0;

    tab.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        dragging = true;
        moved = false;
        const rect = tab.getBoundingClientRect();
        offsetY = e.clientY - (rect.top + rect.height / 2);
        startX = e.clientX;
        startY = e.clientY;
        tab.classList.add('cx-sidebar-tab-dragging');
        tab.style.top = (rect.top + rect.height / 2) + 'px';
        tab.style.right = '0';
        tab.style.transform = 'translateY(-50%)';
        e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        if (
            Math.abs(e.clientX - startX) > CX_SIDEBAR_TAB_CLICK_THRESHOLD ||
            Math.abs(e.clientY - startY) > CX_SIDEBAR_TAB_CLICK_THRESHOLD
        ) {
            moved = true;
        }
        tab.style.top = clampSidebarTabTop(tab, e.clientY - offsetY) + 'px';
    });

    document.addEventListener('mouseup', () => {
        if (!dragging) return;
        dragging = false;
        tab.classList.remove('cx-sidebar-tab-dragging');
        const top = parseFloat(tab.style.top);
        if (Number.isFinite(top)) saveSidebarTabTop(top);
    });

    tab.addEventListener('click', (e) => {
        if (moved) {
            moved = false;
            return;
        }
        e.stopPropagation();
        onClick();
    });

    window.addEventListener('resize', () => {
        if (dragging) return;
        applySidebarTabPosition(tab);
    });
}

function destroyPanelAndStop() {
    try {
        if (studyIntervalId) { clearInterval(studyIntervalId); studyIntervalId = null; }
        isStudyingChapters = false;
        isAnswering = false;
        stopHeartbeat();
        applyCxPagePush(false);
        cxPanelVisible = false;
        document.documentElement.classList.remove('cx-helper-sidebar-open', 'cx-helper-sidebar-push');
        document.querySelectorAll('#' + CX_ROOT_ID).forEach((root) => {
            try { root.remove(); } catch {}
        });
        document.querySelectorAll('#answer-helper-panel').forEach((panel) => {
            try { panel.parentNode?.removeChild(panel); } catch {}
        });
        createdPanelEl = null;
    } catch {}
}
window.addEventListener('storage', (e) => {
    if (e.key !== PANEL_REG_KEY) return;
    if (isPanelBlockedPage(location.href)) return;
    if (!shouldMountPanelInThisFrame()) {
        destroyPanelAndStop();
        isActiveOwner = false;
        return;
    }
    const rec = getActivePanelRecord();
    if (!rec) return;
    if (rec.id === PANEL_INSTANCE_ID) {

        if (!createdPanelEl) {
            try { mountPanelIfOwner(); runQuestionLoadSequence(); } catch {}
        }
        isActiveOwner = true;
        startHeartbeat();
    } else {

        isActiveOwner = false;
        destroyPanelAndStop();
    }
});


GM_addStyle(`
/* ==========================================================================
   路南云 · 学习通研习助手 — 极简主题 (Minimal)
   规则：单一强调色 / 1px 细边框 / 无渐变 / 无光效 / 无重阴影 / 4px 栅格
   ========================================================================== */

/* ---------- 设计令牌 ---------- */
#answer-helper-panel,
#cx-sidebar-tab,
#no-task-toast,
#cx-plugin-loader {
    --cx-font: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC",
               "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", Roboto, Arial, sans-serif;
    --cx-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;

    --cx-bg: #111113;
    --cx-bg-2: #18181b;
    --cx-surface: #1e1e22;
    --cx-surface-hover: #26262b;

    --cx-border: rgba(255, 255, 255, 0.09);
    --cx-border-strong: rgba(255, 255, 255, 0.18);

    --cx-text: #e9e9ec;
    --cx-text-2: #a2a2aa;
    --cx-text-3: #6f6f78;

    --cx-accent: #7b93ff;
    --cx-accent-strong: #6380ff;
    --cx-accent-tint: rgba(123, 147, 255, 0.14);
    --cx-success: #4ec98a;
    --cx-warn: #e0a83c;
    --cx-danger: #ec6a5e;

    --cx-radius-sm: 6px;
    --cx-radius: 8px;
    --cx-radius-lg: 12px;

    --cx-font-base: 12px;
    --cx-t: 160ms cubic-bezier(0.2, 0, 0.2, 1);
    --cx-sidebar-width: 380px;

    color-scheme: dark;
}

@media (prefers-color-scheme: light) {
    #answer-helper-panel,
    #cx-sidebar-tab,
    #no-task-toast,
    #cx-plugin-loader {
        --cx-bg: #ffffff;
        --cx-bg-2: #f7f7f8;
        --cx-surface: #f4f4f5;
        --cx-surface-hover: #ebebed;

        --cx-border: rgba(0, 0, 0, 0.10);
        --cx-border-strong: rgba(0, 0, 0, 0.20);

        --cx-text: #18181b;
        --cx-text-2: #5f5f68;
        --cx-text-3: #9a9aa2;

        --cx-accent: #3b5bdb;
        --cx-accent-strong: #2f4fd0;
        --cx-accent-tint: rgba(59, 91, 219, 0.10);
        --cx-success: #17915a;
        --cx-warn: #a96f14;
        --cx-danger: #cf4038;

        color-scheme: light;
    }
}

#answer-helper-panel,
#answer-helper-panel *,
#cx-sidebar-tab,
#no-task-toast {
    box-sizing: border-box;
}

/* ---------- 启动遮罩 ---------- */
#cx-plugin-loader {
    position: fixed;
    inset: 0;
    z-index: 1000000;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.42);
    -webkit-backdrop-filter: blur(4px);
    backdrop-filter: blur(4px);
    font-family: var(--cx-font);
    opacity: 0;
    transition: opacity 240ms ease;
}
#cx-plugin-loader.cx-loader-visible { opacity: 1; }
#cx-plugin-loader.cx-loader-hide { opacity: 0; pointer-events: none; }

#cx-plugin-loader .cx-loader-card {
    width: 300px;
    padding: 24px;
    background: var(--cx-bg);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius-lg);
    color: var(--cx-text);
    transform: translateY(6px);
    transition: transform 240ms cubic-bezier(0.2, 0, 0.2, 1);
}
#cx-plugin-loader.cx-loader-visible .cx-loader-card { transform: translateY(0); }

#cx-plugin-loader .cx-loader-icon {
    width: 44px;
    height: 44px;
    margin: 0 0 16px;
    border-radius: var(--cx-radius);
    overflow: hidden;
}
#cx-plugin-loader .cx-loader-logo {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
}
#cx-plugin-loader .cx-loader-title {
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.2px;
}
#cx-plugin-loader .cx-loader-sub {
    margin-top: 2px;
    font-size: 11px;
    color: var(--cx-text-3);
}
#cx-plugin-loader .cx-loader-steps {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 16px 0;
}
#cx-plugin-loader .cx-loader-step {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11px;
    line-height: 1.4;
    color: var(--cx-text-3);
    transition: color var(--cx-t);
}
#cx-plugin-loader .cx-loader-step-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    flex: none;
    background: var(--cx-border-strong);
    transition: background var(--cx-t);
}
#cx-plugin-loader .cx-loader-step.cx-step-active { color: var(--cx-text); }
#cx-plugin-loader .cx-loader-step.cx-step-active .cx-loader-step-dot { background: var(--cx-accent); }
#cx-plugin-loader .cx-loader-step.cx-step-done { color: var(--cx-text-2); }
#cx-plugin-loader .cx-loader-step.cx-step-done .cx-loader-step-dot { background: var(--cx-success); }

#cx-plugin-loader .cx-loader-track {
    height: 3px;
    border-radius: 2px;
    overflow: hidden;
    background: var(--cx-border);
}
#cx-plugin-loader .cx-loader-bar {
    height: 100%;
    width: 0;
    border-radius: inherit;
    background: var(--cx-accent);
    transition: width 300ms ease;
}
#cx-plugin-loader .cx-loader-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-top: 10px;
    font-size: 11px;
}
#cx-plugin-loader .cx-loader-status {
    flex: 1;
    min-width: 0;
    color: var(--cx-text-3);
    line-height: 1.4;
    text-align: left;
}
#cx-plugin-loader .cx-loader-percent {
    flex: none;
    color: var(--cx-text-2);
    font-variant-numeric: tabular-nums;
}

/* ---------- 右侧悬浮入口 ---------- */
#cx-sidebar-tab {
    position: fixed;
    right: 0;
    top: 50%;
    transform: translateY(-50%);
    z-index: 2147483645;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    width: 34px;
    padding: 10px 0;
    background: var(--cx-bg);
    border: 1px solid var(--cx-border);
    border-right: none;
    border-radius: var(--cx-radius) 0 0 var(--cx-radius);
    color: var(--cx-text-2);
    font-family: var(--cx-font);
    cursor: grab;
    touch-action: none;
    user-select: none;
    transition: background var(--cx-t), color var(--cx-t), opacity var(--cx-t), top 120ms ease;
}
#cx-sidebar-tab.cx-sidebar-tab-dragging {
    cursor: grabbing;
    transition: background var(--cx-t), color var(--cx-t), opacity var(--cx-t);
}
#cx-sidebar-tab:hover {
    background: var(--cx-surface-hover);
    color: var(--cx-text);
}
#cx-sidebar-tab img {
    width: 20px;
    height: 20px;
    border-radius: 5px;
    object-fit: cover;
    display: block;
}
#cx-sidebar-tab span {
    font-size: 10px;
    letter-spacing: 2px;
    writing-mode: vertical-rl;
}
html.cx-helper-sidebar-open #cx-sidebar-tab {
    opacity: 0;
    pointer-events: none;
}
html.cx-helper-sidebar-open { overflow-x: hidden !important; }
html.cx-helper-sidebar-push > *:not(#cx-helper-root) {
    transition: margin-right 240ms cubic-bezier(0.2, 0, 0.2, 1),
                width 240ms cubic-bezier(0.2, 0, 0.2, 1),
                max-width 240ms cubic-bezier(0.2, 0, 0.2, 1);
}

/* ---------- 面板外壳 ---------- */
#answer-helper-panel {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    left: auto;
    width: var(--cx-sidebar-width);
    min-width: var(--cx-sidebar-width);
    max-width: min(92vw, 720px);
    height: 100vh !important;
    min-height: 100vh !important;
    max-height: 100vh !important;
    display: flex;
    flex-direction: column;
    padding: 0;
    background: var(--cx-bg);
    border: none;
    border-left: 1px solid var(--cx-border);
    border-radius: 0;
    z-index: 2147483647;
    font-family: var(--cx-font);
    font-size: var(--cx-font-base);
    line-height: 1.5;
    color: var(--cx-text);
    -webkit-font-smoothing: antialiased;
    user-select: none;
    overflow: hidden;
    transform: translateX(100%);
    transition: transform 240ms cubic-bezier(0.2, 0, 0.2, 1), width 240ms ease;
}
#answer-helper-panel.cx-sidebar-visible { transform: translateX(0); }
#answer-helper-panel.has-question-picker { --cx-sidebar-width: 720px; }

#answer-helper-panel button,
#answer-helper-panel input,
#answer-helper-panel select,
#answer-helper-panel textarea {
    font-family: inherit;
}

/* ---------- 顶栏 ---------- */
#answer-helper-header {
    flex: none;
    height: 44px;
    padding: 0 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    background: var(--cx-bg);
    border-bottom: 1px solid var(--cx-border);
}
#answer-helper-header .title {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex: 1;
    min-width: 0;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.2px;
    color: var(--cx-text);
}
#answer-helper-header .title .title-text {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.2;
}
#answer-helper-header .title .title-short { display: none; }
#answer-helper-header .title .accent { display: inline-flex; align-items: center; }
#answer-helper-header .cx-header-logo {
    width: 22px;
    height: 22px;
    border-radius: var(--cx-radius-sm);
    object-fit: cover;
    display: block;
    flex: none;
}
#answer-helper-header .cx-header-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: none;
}
#answer-helper-header .cx-collapse-btn {
    width: 26px;
    height: 26px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    background: none;
    border: 1px solid transparent;
    border-radius: var(--cx-radius-sm);
    color: var(--cx-text-3);
    cursor: pointer;
    transition: background var(--cx-t), color var(--cx-t), border-color var(--cx-t);
}
#answer-helper-header .cx-collapse-btn:hover {
    background: var(--cx-surface);
    border-color: var(--cx-border);
    color: var(--cx-text);
}
.cx-collapse-btn-inner {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    line-height: 1;
}

/* ---------- 图标 ---------- */
.cx-svg { display: inline-block; vertical-align: middle; flex-shrink: 0; }
.cx-svg-spin { animation: cx-svg-spin 0.75s linear infinite; transform-origin: center center; }
@keyframes cx-svg-spin { to { transform: rotate(360deg); } }
.cx-icon-label { display: inline-flex; align-items: center; gap: 6px; vertical-align: middle; }
.button-icon { display: inline-flex; align-items: center; justify-content: center; margin: 0; color: inherit; }

/* ---------- 标签页 ---------- */
.cx-panel-tabs {
    flex: none;
    display: flex;
    gap: 18px;
    padding: 0 14px;
    background: var(--cx-bg);
    border-bottom: 1px solid var(--cx-border);
}
.cx-panel-tab {
    flex: none;
    padding: 10px 0 9px;
    background: none;
    border: none;
    border-radius: 0;
    color: var(--cx-text-3);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    box-shadow: inset 0 -2px 0 transparent;
    transition: color var(--cx-t), box-shadow var(--cx-t);
}
.cx-panel-tab:hover { color: var(--cx-text-2); }
.cx-panel-tab.cx-active {
    color: var(--cx-text);
    background: none;
    box-shadow: inset 0 -2px 0 var(--cx-accent);
}

/* ---------- 内容区 ---------- */
#answer-helper-content {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}
.cx-tab-pane {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
}
#cx-tab-main { padding: 12px 14px; }

#answer-helper-content .panel-body {
    display: grid;
    grid-template-columns: 1fr;
    gap: 0;
    align-items: stretch;
    height: 100%;
    min-height: 0;
}
#answer-helper-panel.has-question-picker #answer-helper-content .panel-body {
    grid-template-columns: minmax(300px, 1fr) minmax(300px, 1fr);
    gap: 16px;
}
.panel-col-func {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    height: 100%;
}
.panel-col-picker {
    display: none;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    height: 100%;
}
#answer-helper-panel.has-question-picker .panel-col-picker { display: flex; }
.panel-main { min-width: 0; flex: 1; display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
.cx-study-block {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
}

/* ---------- 功能卡片 ---------- */
.cx-chroma-wrap { flex: none; margin-bottom: 10px; }
#cx-chroma-grid.chroma-grid {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    width: 100%;
}
#cx-chroma-grid .chroma-card {
    --cx-card-accent: var(--cx-text-2);
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 44px;
    padding: 9px 10px;
    background: var(--cx-surface);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius);
    cursor: pointer;
    user-select: none;
    transition: background var(--cx-t), border-color var(--cx-t);
}
#cx-chroma-grid .chroma-card:hover {
    background: var(--cx-surface-hover);
    border-color: var(--cx-border-strong);
}
#cx-chroma-grid .chroma-card:focus-visible {
    outline: 2px solid var(--cx-accent);
    outline-offset: 1px;
}
#cx-chroma-grid .chroma-card-brush { --cx-card-accent: var(--cx-success); }
#cx-chroma-grid .chroma-card-answer { --cx-card-accent: var(--cx-accent); }
#cx-chroma-grid .chroma-card-study { --cx-card-accent: var(--cx-accent); }
#cx-chroma-grid .chroma-card-paste { --cx-card-accent: var(--cx-warn); }
#cx-chroma-grid .chroma-card.chroma-card-pause { --cx-card-accent: var(--cx-danger); }
#cx-chroma-grid .chroma-card.cx-paste-unlock-on {
    --cx-card-accent: var(--cx-success);
    border-color: var(--cx-success);
    background: var(--cx-surface);
}
#cx-chroma-grid .chroma-img-wrapper {
    flex: none;
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--cx-radius-sm);
    background: var(--cx-bg-2);
    color: var(--cx-card-accent);
}
#cx-chroma-grid .chroma-icon { display: flex; align-items: center; justify-content: center; color: inherit; }
#cx-chroma-grid .chroma-icon .cx-svg { color: inherit; }
#cx-chroma-grid .chroma-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
}
#cx-chroma-grid .chroma-info .name {
    margin: 0;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.3;
    color: var(--cx-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
#cx-chroma-grid .chroma-info .role {
    margin: 0;
    font-size: 10px;
    line-height: 1.3;
    color: var(--cx-text-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
#cx-chroma-grid .chroma-info .handle { display: none; }
#cx-chroma-grid .chroma-overlay,
#cx-chroma-grid .chroma-fade { display: none; }

/* ---------- 答题核对 ---------- */
#answer-helper-panel #ae-auto-status {
    display: block;
    margin-top: 8px;
    font-size: 12px;
    line-height: 1.45;
    color: var(--cx-text-2, #52525b);
}
#answer-helper-panel #ae-question-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 8px;
    max-height: 220px;
    overflow-y: auto;
}
#answer-helper-panel #ae-question-list:empty { display: none; }
#answer-helper-panel .ae-q-item {
    padding: 8px 10px;
    border: 1px solid var(--cx-border);
    border-left: 3px solid #fbbf24;
    border-radius: var(--cx-radius-sm);
    background: var(--cx-bg-2);
}
#answer-helper-panel .ae-q-item.found { border-left-color: #34d399; }
#answer-helper-panel .ae-q-item.not-found,
#answer-helper-panel .ae-q-item.query-error { border-left-color: #f87171; }
#answer-helper-panel .ae-q-num { font-size: 11px; color: var(--cx-text-2, #71717a); }
#answer-helper-panel .ae-q-text {
    margin-top: 4px;
    font-size: 12px;
    line-height: 1.45;
    color: var(--cx-text, #18181b);
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
}
#answer-helper-panel .ae-q-answer {
    margin-top: 6px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.5;
    white-space: pre-line;
    color: #047857;
    word-break: break-word;
}
#answer-helper-panel .ae-q-item.searching .ae-q-answer { color: #b45309; }
#answer-helper-panel .ae-q-item.query-error .ae-q-answer,
#answer-helper-panel .ae-q-item.not-found .ae-q-answer { color: #b91c1c; }
#answer-helper-panel .ae-q-source { margin-top: 4px; font-size: 11px; color: var(--cx-text-2, #71717a); }

/* ---------- 日志 ---------- */
.cx-log-list-container {
    position: relative;
    flex: 1 1 auto;
    min-height: 120px;
    margin-top: 10px;
}
#answer-log.cx-scroll-list {
    height: 100%;
    overflow-y: auto;
    padding: 6px;
    background: var(--cx-bg-2);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius);
    scroll-behavior: smooth;
    overscroll-behavior: contain;
}
.log-item {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 6px 8px;
    margin-bottom: 2px;
    border: 1px solid transparent;
    border-radius: var(--cx-radius-sm);
    cursor: pointer;
    animation: cxLogItemIn 160ms ease both;
}
.log-item:last-child { margin-bottom: 0; }
.log-item:hover { background: var(--cx-surface); }
.log-item.selected {
    background: var(--cx-surface);
    border-color: var(--cx-border-strong);
}
.log-item .item-icon {
    flex: none;
    display: flex;
    margin-top: 2px;
    color: var(--cx-text-3);
}
.log-item.success .item-icon { color: var(--cx-success); }
.log-item.error .item-icon { color: var(--cx-danger); }
.log-item.warning .item-icon,
.log-item.warn .item-icon { color: var(--cx-warn); }
.log-item .item-body { flex: 1; min-width: 0; }
.log-item .item-time {
    display: block;
    margin-bottom: 1px;
    font-family: var(--cx-font);
    font-size: 10px;
    color: var(--cx-text-3);
    font-variant-numeric: tabular-nums;
}
.log-item .item-text {
    margin: 0;
    font-family: var(--cx-mono);
    font-size: 11px;
    line-height: 1.6;
    color: var(--cx-text-2);
    word-break: break-word;
}
.log-item.info .item-text { color: var(--cx-text-2); }
.log-item.success .item-text { color: var(--cx-text); }
.log-item.error .item-text { color: var(--cx-danger); }
.log-item.warning .item-text,
.log-item.warn .item-text { color: var(--cx-warn); }
.log-item.debug .item-text { color: var(--cx-text-3); }
.cx-log-top-gradient,
.cx-log-bottom-gradient { display: none; }
@keyframes cxLogItemIn {
    from { opacity: 0; transform: translateY(-2px); }
    to { opacity: 1; transform: none; }
}

/* ---------- 进度条 / 流式输出 ---------- */
#cx-answer-progress-wrap {
    flex: none;
    margin-bottom: 10px;
    padding: 10px;
    background: var(--cx-bg-2);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius);
}
.cx-api-progress-track {
    height: 4px;
    overflow: hidden;
    background: var(--cx-surface);
    border-radius: 2px;
}
.cx-api-progress-bar {
    height: 100%;
    width: 0;
    background: var(--cx-accent);
    border-radius: inherit;
    transition: width 240ms ease;
}
#cx-answer-progress-text,
#cx-api-progress-text {
    font-size: 10px;
    line-height: 1.5;
    color: var(--cx-text-3);
    font-variant-numeric: tabular-nums;
}
#cx-answer-progress-text { margin-top: 6px; }
#cx-answer-stream {
    max-height: 64px;
    overflow-y: auto;
    margin-top: 8px;
    padding: 8px;
    background: var(--cx-bg);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius-sm);
    font-family: var(--cx-mono);
    font-size: 10px;
    line-height: 1.6;
    color: var(--cx-text-2);
    white-space: pre-wrap;
    word-break: break-word;
}
#cx-answer-stream:empty { display: none; }

/* ---------- 按钮 ---------- */
#answer-helper-panel .ah-btn {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 28px;
    padding: 6px 10px;
    background: transparent;
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius-sm);
    color: var(--cx-text-2);
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    transition: background var(--cx-t), border-color var(--cx-t), color var(--cx-t);
}
#answer-helper-panel .ah-btn:hover {
    background: var(--cx-surface);
    border-color: var(--cx-border-strong);
    color: var(--cx-text);
}
#answer-helper-panel .ah-btn:active { background: var(--cx-surface-hover); }
#answer-helper-panel .ah-btn:disabled { opacity: 0.5; cursor: not-allowed; }

#answer-helper-panel .ah-primary {
    background: var(--cx-accent);
    border-color: var(--cx-accent);
    color: #ffffff;
}
#answer-helper-panel .ah-primary:hover {
    background: var(--cx-accent-strong);
    border-color: var(--cx-accent-strong);
    color: #ffffff;
}
#answer-helper-panel .ah-secondary {
    background: transparent;
    border-color: var(--cx-border);
    color: var(--cx-text-2);
}
#answer-helper-panel .ah-danger {
    background: transparent;
    border-color: var(--cx-border);
    color: var(--cx-danger);
}
#answer-helper-panel .ah-danger:hover {
    background: transparent;
    border-color: var(--cx-danger);
    color: var(--cx-danger);
}
#answer-helper-panel .ah-success {
    background: var(--cx-success);
    border-color: var(--cx-success);
    color: #ffffff;
}
#answer-helper-panel .ah-success:hover { background: var(--cx-success); border-color: var(--cx-success); }

/* ---------- 倍速 ---------- */
#playback-speed-controls.segmented {
    display: flex;
    gap: 6px;
    justify-content: flex-end;
    margin-bottom: 10px;
}
#playback-speed-controls.segmented .ah-btn {
    flex: none;
    min-width: 48px;
    padding: 5px 8px;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
}
.speed-button { transition: background var(--cx-t), border-color var(--cx-t), color var(--cx-t); }
.speed-active {
    background: var(--cx-accent-tint) !important;
    border-color: var(--cx-accent) !important;
    color: var(--cx-accent) !important;
}

/* ---------- AI 状态 ---------- */
#answer-helper-panel .cx-ai-status-badge {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid var(--cx-border);
    font-size: 10px;
    line-height: 1.4;
    color: var(--cx-text-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    cursor: pointer;
    transition: color var(--cx-t);
}
#answer-helper-panel .cx-ai-status-badge:hover { color: var(--cx-text-2); }
#answer-helper-panel .cx-ai-status-badge .cx-badge-icon { color: var(--cx-warn); }
.cx-ai-status-badge .cx-icon-label { justify-content: center; }

/* ---------- 题目选择器 ---------- */
#cx-question-picker {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    height: 100%;
    background: var(--cx-bg);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius);
    overflow: hidden;
}
#cx-question-picker .cx-qp-toolbar {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 9px 12px;
    border-bottom: 1px solid var(--cx-border);
}
#cx-question-picker .cx-qp-toolbar label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: var(--cx-text-2);
    cursor: pointer;
}
#cx-question-picker .cx-qp-toolbar input[type="checkbox"],
#cx-question-picker .cx-qp-group-head input[type="checkbox"] {
    width: 13px;
    height: 13px;
    flex: none;
    margin: 0;
    accent-color: var(--cx-accent);
    cursor: pointer;
}
#cx-question-picker .cx-qp-refresh {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 10px;
    background: transparent;
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius-sm);
    color: var(--cx-text-2);
    font-size: 11px;
    cursor: pointer;
    transition: background var(--cx-t), border-color var(--cx-t), color var(--cx-t);
}
#cx-question-picker .cx-qp-refresh:hover {
    background: var(--cx-surface);
    border-color: var(--cx-border-strong);
    color: var(--cx-text);
}
#cx-question-picker .cx-qp-list {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 12px;
    overscroll-behavior: contain;
}
#cx-question-picker .cx-qp-group { margin-bottom: 16px; }
#cx-question-picker .cx-qp-group:last-child { margin-bottom: 0; }
#cx-question-picker .cx-qp-group-head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--cx-text-2);
    cursor: pointer;
}
#cx-question-picker .cx-qp-questions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
}

/* 题目卡片（去掉描边光效，改为扁平选中态） */
#cx-question-picker .cx-qp-q.border-glow-card {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 34px;
    padding: 8px;
    background: var(--cx-bg-2);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius-sm);
    color: var(--cx-text-2);
    cursor: pointer;
    transition: background var(--cx-t), border-color var(--cx-t), color var(--cx-t);
}
#cx-question-picker .cx-qp-q.border-glow-card:hover {
    background: var(--cx-surface);
    border-color: var(--cx-border-strong);
    color: var(--cx-text);
}
#cx-question-picker .cx-qp-q.border-glow-card.cx-qp-q-active {
    background: var(--cx-accent-tint);
    border-color: var(--cx-accent);
    color: var(--cx-accent);
}
#cx-question-picker .cx-qp-q .border-glow-inner {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    font-size: 11px;
    font-weight: 500;
    line-height: 1.4;
    color: inherit;
}
#cx-question-picker .cx-qp-q .edge-light { display: none; }
#cx-question-picker .cx-qp-q input[type="checkbox"] { display: none; }
#cx-question-picker .cx-qp-empty {
    padding: 24px 12px;
    text-align: center;
    font-size: 11px;
    line-height: 1.6;
    color: var(--cx-text-3);
}
#cx-question-picker .cx-qp-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 140px;
    padding: 24px;
    font-size: 11px;
    color: var(--cx-text-3);
}
#cx-question-picker .cx-qp-spinner-svg { color: var(--cx-accent); }

/* ---------- 设置页 ---------- */
#answer-helper-panel .cx-api-settings { padding: 0; overflow: hidden; }

.cx-set-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0 0 18px;
    overscroll-behavior: contain;
}

.cx-set-section { padding: 14px; }
.cx-set-section + .cx-set-section {
    margin-top: 2px;
    padding-top: 14px;
    border-top: 1px solid var(--cx-border);
}
.cx-set-title {
    margin: 0 0 12px;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.1em;
    color: var(--cx-text-3);
}

/* 字段 */
.cx-set-field { margin-bottom: 12px; }
.cx-set-field:last-child { margin-bottom: 0; }
.cx-set-label {
    display: block;
    margin-bottom: 6px;
    font-size: 11px;
    line-height: 1.4;
    color: var(--cx-text-2);
}
.cx-set-label-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 6px;
}
.cx-set-label-row .cx-set-label { margin-bottom: 0; }
.cx-set-inline-note {
    flex: none;
    max-width: 55%;
    font-size: 10px;
    color: var(--cx-text-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

#answer-helper-panel .cx-set-field input[type="text"],
#answer-helper-panel .cx-set-field input[type="password"],
#answer-helper-panel .cx-set-field input[type="number"],
#answer-helper-panel .cx-set-field select {
    width: 100%;
    padding: 7px 9px;
    background: var(--cx-bg-2);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius-sm);
    color: var(--cx-text);
    font-size: 11px;
    line-height: 1.4;
    outline: none;
    transition: border-color var(--cx-t), background var(--cx-t), box-shadow var(--cx-t);
}
#answer-helper-panel .cx-set-field input[type="text"]:hover,
#answer-helper-panel .cx-set-field input[type="password"]:hover,
#answer-helper-panel .cx-set-field input[type="number"]:hover,
#answer-helper-panel .cx-set-field select:hover {
    border-color: var(--cx-border-strong);
}
#answer-helper-panel .cx-set-field input[type="text"]:focus,
#answer-helper-panel .cx-set-field input[type="password"]:focus,
#answer-helper-panel .cx-set-field input[type="number"]:focus,
#answer-helper-panel .cx-set-field select:focus {
    border-color: var(--cx-accent);
    background: var(--cx-bg);
    box-shadow: 0 0 0 3px var(--cx-accent-tint);
}
#answer-helper-panel .cx-set-field input::placeholder { color: var(--cx-text-3); opacity: 0.72; }

.cx-set-note {
    margin-top: 6px;
    font-size: 10px;
    line-height: 1.65;
    color: var(--cx-text-3);
}
.cx-set-note b { color: var(--cx-text-2); font-weight: 500; }

.cx-set-divider {
    height: 1px;
    margin: 14px 0;
    background: var(--cx-border);
}
.cx-set-subhead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
    font-size: 11px;
    font-weight: 600;
    color: var(--cx-text-2);
}
.cx-set-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
}
.cx-set-danger {
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid var(--cx-border);
}
.cx-set-danger .cx-api-btn { width: 100%; }

/* 开关 */
.cx-set-switch-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin: 12px 0 0;
}
.cx-set-switch {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
    user-select: none;
}
.cx-set-switch > input[type="checkbox"] {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    opacity: 0;
    pointer-events: none;
}
.cx-set-switch-track {
    position: relative;
    flex: none;
    width: 32px;
    height: 18px;
    border-radius: 999px;
    background: var(--cx-surface-hover);
    border: 1px solid var(--cx-border);
    transition: background var(--cx-t), border-color var(--cx-t), box-shadow var(--cx-t);
}
.cx-set-switch-thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--cx-text-3);
    transition: transform var(--cx-t), background var(--cx-t);
}
.cx-set-switch > input:checked + .cx-set-switch-track {
    background: var(--cx-accent);
    border-color: var(--cx-accent);
}
.cx-set-switch > input:checked + .cx-set-switch-track .cx-set-switch-thumb {
    transform: translateX(14px);
    background: #ffffff;
}
.cx-set-switch > input:focus-visible + .cx-set-switch-track {
    box-shadow: 0 0 0 3px var(--cx-accent-tint);
}
.cx-set-switch-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}
.cx-set-switch-title {
    font-size: 11px;
    line-height: 1.4;
    color: var(--cx-text);
}
.cx-set-switch-desc {
    font-size: 10px;
    line-height: 1.55;
    color: var(--cx-text-3);
}
.cx-set-switch:hover .cx-set-switch-title { color: var(--cx-text); }
.cx-set-switch-row { padding: 0; }

/* 正确率 */
#answer-helper-panel .cx-answer-accuracy-block {
    padding: 12px;
    background: var(--cx-bg-2);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius);
}
#answer-helper-panel .cx-answer-accuracy-title {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 10px;
    font-size: 11px;
    color: var(--cx-text-2);
}
#answer-helper-panel .cx-answer-accuracy-title span {
    color: var(--cx-text);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
#answer-helper-panel .cx-answer-accuracy-row {
    display: flex;
    align-items: center;
    gap: 10px;
}
#answer-helper-panel .cx-answer-accuracy-row input[type="range"] {
    flex: 1;
    min-width: 0;
    margin: 0;
    accent-color: var(--cx-accent);
    cursor: pointer;
}
#answer-helper-panel .cx-answer-accuracy-row input[type="number"] {
    flex: none;
    width: 54px;
    padding: 5px 6px;
    background: var(--cx-bg);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius-sm);
    color: var(--cx-text);
    font-family: inherit;
    font-size: 11px;
    text-align: center;
    outline: none;
    font-variant-numeric: tabular-nums;
    transition: border-color var(--cx-t), box-shadow var(--cx-t);
}
#answer-helper-panel .cx-answer-accuracy-row input[type="number"]:focus {
    border-color: var(--cx-accent);
    box-shadow: 0 0 0 3px var(--cx-accent-tint);
}
#answer-helper-panel .cx-answer-accuracy-block .cx-set-note { margin-top: 10px; }

#answer-helper-panel .cx-qd-block {
    padding: 12px;
    background: var(--cx-bg-2);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius);
    display: flex;
    flex-direction: column;
    gap: 8px;
}
#answer-helper-panel .cx-qd-field {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11px;
    color: var(--cx-text-2);
}
#answer-helper-panel .cx-qd-field span {
    flex: none;
    width: 84px;
}
#answer-helper-panel .cx-qd-field input {
    flex: 1;
    min-width: 0;
    padding: 5px 6px;
    background: var(--cx-bg);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius-sm);
    color: var(--cx-text);
    font-family: inherit;
    font-size: 11px;
    outline: none;
    transition: border-color var(--cx-t), box-shadow var(--cx-t);
}
#answer-helper-panel .cx-qd-field input:focus {
    border-color: var(--cx-accent);
    box-shadow: 0 0 0 3px var(--cx-accent-tint);
}
#answer-helper-panel .cx-qd-check {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: var(--cx-text-2);
    cursor: pointer;
}
#answer-helper-panel .cx-qd-actions {
    display: flex;
    gap: 8px;
    margin-top: 2px;
}
#answer-helper-panel .cx-qd-actions .ah-btn {
    flex: 1;
}
#answer-helper-panel .cx-qd-actions .ah-btn[disabled] {
    opacity: 0.45;
    cursor: not-allowed;
}
#answer-helper-panel .cx-qd-block .cx-set-note { margin-top: 4px; }

/* API 胶囊标签 */
#answer-helper-panel .cx-api-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 12px;
}
#answer-helper-panel .cx-api-tab {
    padding: 4px 10px;
    background: transparent;
    border: 1px solid var(--cx-border);
    border-radius: 999px;
    color: var(--cx-text-2);
    font-size: 10px;
    line-height: 1.5;
    cursor: pointer;
    transition: background var(--cx-t), border-color var(--cx-t), color var(--cx-t);
}
#answer-helper-panel .cx-api-tab:hover {
    background: var(--cx-surface);
    border-color: var(--cx-border-strong);
    color: var(--cx-text);
}
#answer-helper-panel .cx-api-tab.active {
    background: var(--cx-accent-tint);
    border-color: var(--cx-accent);
    color: var(--cx-accent);
}
#answer-helper-panel .cx-api-tab-add {
    border-style: dashed;
    color: var(--cx-text-3);
}
#answer-helper-panel .cx-api-tab-add:hover { color: var(--cx-text-2); }

#answer-helper-panel .cx-api-body {
    padding: 14px 0 0;
    overflow: visible;
}

/* 按钮 */
#answer-helper-panel .cx-api-btn {
    padding: 5px 12px;
    background: transparent;
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius-sm);
    color: var(--cx-text-2);
    font-family: inherit;
    font-size: 11px;
    line-height: 1.5;
    cursor: pointer;
    transition: background var(--cx-t), border-color var(--cx-t), color var(--cx-t);
}
#answer-helper-panel .cx-api-btn:hover {
    background: var(--cx-surface);
    border-color: var(--cx-border-strong);
    color: var(--cx-text);
}
#answer-helper-panel .cx-api-btn:disabled { opacity: 0.45; cursor: not-allowed; }
#answer-helper-panel .cx-api-btn.primary {
    background: var(--cx-accent);
    border-color: var(--cx-accent);
    color: #ffffff;
}
#answer-helper-panel .cx-api-btn.primary:hover {
    background: var(--cx-accent-strong);
    border-color: var(--cx-accent-strong);
}
#answer-helper-panel .cx-api-btn.danger {
    color: var(--cx-danger);
    border-color: var(--cx-border);
}
#answer-helper-panel .cx-api-btn.danger:hover {
    background: transparent;
    border-color: var(--cx-danger);
    color: var(--cx-danger);
}
#answer-helper-panel .cx-api-btn-ghost {
    padding: 2px 8px;
    border-color: transparent;
    color: var(--cx-text-3);
    font-size: 10px;
    font-weight: 400;
}
#answer-helper-panel .cx-api-btn-ghost:hover {
    background: var(--cx-surface);
    border-color: var(--cx-border);
    color: var(--cx-text);
}

/* 状态卡 */
#answer-helper-panel .cx-api-status {
    padding: 10px 12px;
    background: var(--cx-bg-2);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius);
}
#answer-helper-panel .cx-api-status-title {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 11px;
    font-weight: 500;
    color: var(--cx-text);
}
#answer-helper-panel .cx-status-dot {
    flex: none;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
}
#answer-helper-panel .cx-api-status-ok .cx-api-status-title { color: var(--cx-success); }
#answer-helper-panel .cx-api-status-warn .cx-api-status-title { color: var(--cx-warn); }
#answer-helper-panel .cx-status-kv {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 8px;
}
#answer-helper-panel .cx-status-kv-row {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
}
#answer-helper-panel .cx-status-kv-key {
    flex: none;
    width: 24px;
    font-size: 10px;
    color: var(--cx-text-3);
}
#answer-helper-panel .cx-status-kv-val {
    flex: 1;
    min-width: 0;
    font-family: var(--cx-mono);
    font-size: 10px;
    line-height: 1.6;
    color: var(--cx-text-2);
    word-break: break-all;
}
#answer-helper-panel .cx-api-empty {
    padding: 24px 0;
    text-align: center;
    font-size: 11px;
    color: var(--cx-text-3);
}

/* 模型卡片 */
.cx-model-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 2px;
}
.cx-model-card {
    padding: 10px;
    background: var(--cx-bg-2);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius);
    transition: border-color var(--cx-t), background var(--cx-t);
}
.cx-model-card:hover { border-color: var(--cx-border-strong); }
.cx-model-card.is-current {
    border-color: var(--cx-accent);
    box-shadow: inset 2px 0 0 var(--cx-accent);
}
.cx-model-card-head {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-bottom: 8px;
}
.cx-model-card-head input {
    flex: 1;
    min-width: 0;
    padding: 3px 6px;
    margin-left: -6px;
    background: transparent;
    border: 1px solid transparent;
    border-radius: 5px;
    color: var(--cx-text);
    font-family: inherit;
    font-size: 11px;
    font-weight: 500;
    line-height: 1.5;
    outline: none;
    transition: background var(--cx-t), border-color var(--cx-t);
}
.cx-model-card-head input:hover { border-color: var(--cx-border); }
.cx-model-card-head input:focus {
    background: var(--cx-bg);
    border-color: var(--cx-accent);
}
.cx-model-card-head input::placeholder { color: var(--cx-text-3); font-weight: 400; }
.cx-model-del {
    flex: none;
    width: 22px;
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    background: transparent;
    border: none;
    border-radius: 5px;
    color: var(--cx-text-3);
    cursor: pointer;
    transition: color var(--cx-t), background var(--cx-t);
}
.cx-model-del:hover { color: var(--cx-danger); background: var(--cx-surface-hover); }
.cx-model-card-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
    gap: 8px;
}
.cx-model-cell {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
}
.cx-model-cell > span {
    font-size: 9px;
    line-height: 1.3;
    letter-spacing: 0.04em;
    color: var(--cx-text-3);
}
.cx-model-cell input {
    width: 100%;
    min-width: 0;
    padding: 5px 7px;
    background: var(--cx-bg);
    border: 1px solid var(--cx-border);
    border-radius: 5px;
    color: var(--cx-text);
    font-family: var(--cx-mono);
    font-size: 10px;
    line-height: 1.5;
    outline: none;
    transition: border-color var(--cx-t), box-shadow var(--cx-t);
}
.cx-model-cell input:focus {
    border-color: var(--cx-accent);
    box-shadow: 0 0 0 2px var(--cx-accent-tint);
}
.cx-model-cell input::placeholder { color: var(--cx-text-3); opacity: 0.7; }
.cx-model-use {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-top: 8px;
    padding: 0;
    background: none;
    border: none;
    color: var(--cx-text-3);
    font-family: inherit;
    font-size: 10px;
    line-height: 1.6;
    cursor: pointer;
    transition: color var(--cx-t);
}
.cx-model-use::before {
    content: '';
    width: 5px;
    height: 5px;
    border-radius: 50%;
    border: 1px solid currentColor;
    transition: background var(--cx-t), border-color var(--cx-t);
}
.cx-model-use:hover { color: var(--cx-text-2); }
.cx-model-use.is-on {
    color: var(--cx-accent);
    cursor: default;
}
.cx-model-use.is-on::before {
    background: currentColor;
    border-color: currentColor;
}

/* 底栏 */
#answer-helper-panel .cx-api-settings-footer {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 14px;
    background: var(--cx-bg);
    border-top: 1px solid var(--cx-border);
}
.cx-set-autosave {
    font-size: 10px;
    color: var(--cx-text-3);
}
#answer-helper-panel .cx-api-settings-footer .ah-btn {
    flex: none;
    width: auto;
    min-width: 84px;
}

/* ---------- 滚动条 ---------- */
#answer-log.cx-scroll-list::-webkit-scrollbar,
#cx-question-picker .cx-qp-list::-webkit-scrollbar,
.cx-set-scroll::-webkit-scrollbar,
#cx-answer-stream::-webkit-scrollbar {
    width: 6px;
    height: 6px;
}
#answer-log.cx-scroll-list::-webkit-scrollbar-track,
#cx-question-picker .cx-qp-list::-webkit-scrollbar-track,
.cx-set-scroll::-webkit-scrollbar-track,
#cx-answer-stream::-webkit-scrollbar-track {
    background: transparent;
}
#answer-log.cx-scroll-list::-webkit-scrollbar-thumb,
#cx-question-picker .cx-qp-list::-webkit-scrollbar-thumb,
.cx-set-scroll::-webkit-scrollbar-thumb,
#cx-answer-stream::-webkit-scrollbar-thumb {
    background: var(--cx-border-strong);
    border-radius: 3px;
}

/* ---------- 轻提示 ---------- */
#no-task-toast {
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 10000;
    padding: 10px 14px;
    max-width: 320px;
    background: var(--cx-bg);
    border: 1px solid var(--cx-border);
    border-radius: var(--cx-radius-sm);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
    color: var(--cx-text);
    font-family: var(--cx-font);
    font-size: 12px;
    line-height: 1.5;
    animation: cxToastInOut 3s ease forwards;
}
@keyframes cxToastInOut {
    0% { opacity: 0; transform: translateY(-6px); }
    10%, 90% { opacity: 1; transform: none; }
    100% { opacity: 0; transform: translateY(-6px); }
}

/* ---------- 页面模式 ---------- */
#answer-helper-panel.panel-mode-brush-only .cx-study-block,
#answer-helper-panel.panel-mode-brush-only .panel-col-picker,
#answer-helper-panel.panel-mode-brush-only #cx_ai_status_badge,
#answer-helper-panel.panel-mode-brush-only .cx-chroma-card-answer,
#answer-helper-panel.panel-mode-brush-only .cx-chroma-card-study,
#answer-helper-panel.panel-mode-brush-only .cx-chroma-card-paste {
    display: none !important;
}
#answer-helper-panel.panel-mode-brush-only .cx-chroma-wrap {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
}
#answer-helper-panel.panel-mode-study .cx-chroma-card-brush { display: none !important; }

@keyframes cx-qp-spin { to { transform: rotate(360deg); } }
`);


function createZhsUnifiedPanel() {
    const kept = enforceSinglePanelInDocument();
    if (kept) return kept;
    if (document.getElementById(CX_ROOT_ID)) {
        return document.getElementById('answer-helper-panel');
    }
    const panel = document.createElement('div');
    panel.id = 'answer-helper-panel';
    panel.innerHTML = `
        <div id="answer-helper-header">
            <span class="title"><span class="title-text title-full">路南智慧树研习助手</span><span class="title-text title-short">路南研习助手</span></span>
            <div class="cx-header-actions">
                ${cxPluginLogoImg({ size: 32, className: 'cx-header-logo' })}
                <button id="cx-feedback-btn" class="ah-btn ah-secondary" style="min-width:28px; width:28px; height:28px; padding:0; border-radius:7px;" title="意见反馈">
                    <span class="button-icon">${cxIcon('message', { size: 14 })}</span>
                </button>
                <button class="cx-collapse-btn" title="收起侧边栏">
                  <span class="cx-collapse-btn-inner">›</span>
                </button>
            </div>
        </div>
        <div class="cx-panel-tabs">
            <button class="cx-panel-tab cx-active" data-tab="main" type="button">功能</button>
            <button class="cx-panel-tab" data-tab="settings" type="button">设置</button>
        </div>
        <div id="answer-helper-content">
            <div id="cx-tab-main" class="cx-tab-pane">
            <div class="panel-body">
                <div class="panel-col panel-col-func">
                    <div class="panel-main">
                        <div class="cx-study-block">
                            <div id="playback-speed-controls" class="segmented">
                                <button id="speed-1x" class="ah-btn ah-secondary speed-button"><span class="button-icon">1×</span></button>
                                <button id="speed-1.5x" class="ah-btn ah-secondary speed-button speed-active"><span class="button-icon">1.5×</span></button>
                                <button id="av-speed-down" type="button" hidden>−</button>
                                <span id="av-speed-val" hidden>1.5x</span>
                                <button id="av-speed-up" type="button" hidden>+</button>
                            </div>
                            <div class="cx-chroma-wrap">
                                <div id="cx-chroma-grid" class="chroma-grid">
                                    <article id="start-study" class="chroma-card cx-chroma-card-study" role="button" tabindex="0">
                                        <div class="chroma-img-wrapper"><div class="chroma-icon">${cxIcon('skipForward', { size: 18 })}</div></div>
                                        <footer class="chroma-info">
                                            <h3 class="name">开始刷课</h3>
                                            <span class="handle">AUTO</span>
                                            <p class="role">自动播放切课</p>
                                        </footer>
                                    </article>
                                    <article id="pause-study" class="chroma-card chroma-card-pause cx-chroma-card-study" role="button" tabindex="0">
                                        <div class="chroma-img-wrapper"><div class="chroma-icon">${cxIcon('stop', { size: 16 })}</div></div>
                                        <footer class="chroma-info">
                                            <h3 class="name">暂停刷课</h3>
                                            <span class="handle">STOP</span>
                                            <p class="role">停止当前学习任务</p>
                                        </footer>
                                    </article>
                                    <article id="start-answer" class="chroma-card cx-chroma-card-answer" role="button" tabindex="0">
                                        <div class="chroma-img-wrapper"><div class="chroma-icon">${cxIcon('play', { size: 18 })}</div></div>
                                        <footer class="chroma-info">
                                            <h3 class="name">开始答题</h3>
                                            <span class="handle">AI</span>
                                            <p class="role">使用已配置模型</p>
                                        </footer>
                                    </article>
                                    <article id="pause-answer" class="chroma-card chroma-card-pause cx-chroma-card-answer" role="button" tabindex="0" style="display:none;">
                                        <div class="chroma-img-wrapper"><div class="chroma-icon">${cxIcon('pause', { size: 18 })}</div></div>
                                        <footer class="chroma-info">
                                            <h3 class="name">暂停答题</h3>
                                            <span class="handle">STOP</span>
                                            <p class="role">暂停当前答题</p>
                                        </footer>
                                    </article>
                                    <article id="cx-paste-unlock-btn" class="chroma-card cx-chroma-card-paste${isPasteUnlockEnabled() ? ' cx-paste-unlock-on' : ''}" role="button" tabindex="0"
                                        title="${isPasteUnlockEnabled() ? '粘贴解除已开启（点击关闭并刷新）' : '粘贴解除已关闭（点击开启并刷新）'}">
                                        <div class="chroma-img-wrapper"><div class="chroma-icon">${cxIcon('clipboard', { size: 16 })}</div></div>
                                        <footer class="chroma-info">
                                            <h3 class="name">粘贴解除</h3>
                                            <span class="handle">${isPasteUnlockEnabled() ? '已开启' : '已关闭'}</span>
                                            <p class="role">复制粘贴限制</p>
                                        </footer>
                                    </article>
                                    <div class="chroma-overlay" aria-hidden="true"></div>
                                    <div class="chroma-fade" aria-hidden="true"></div>
                                </div>
                            </div>
                            <div id="cx_ai_status_badge" class="cx-ai-status-badge">检测 AI 配置...</div>
                            <div id="av-status" class="cx-set-note" role="status">等待课程就绪</div>
                            <div id="av-progress" hidden>--</div>
                            <div id="av-context-label" hidden></div>
                            <div id="av-workspace">
                                <div id="av-exam-panel">
                                    <button type="button" id="ae-answer-action" hidden>开始答题</button>
                                    <div id="ae-auto-status"></div>
                                    <span id="ae-found" hidden>0</span>
                                    <span id="ae-notfound" hidden>0</span>
                                    <span id="ae-total" hidden>0</span>
                                    <div id="ae-question-list"></div>
                                </div>
                            </div>
                            <div class="cx-log-list-container">
                                <div id="answer-log" class="cx-scroll-list" role="log" aria-live="polite"></div>
                                <div class="cx-log-top-gradient" aria-hidden="true"></div>
                                <div class="cx-log-bottom-gradient" aria-hidden="true"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            </div>
            <div id="cx-tab-settings" class="cx-tab-pane cx-api-settings" style="display:none">
                <div class="cx-set-scroll">
                    <section class="cx-set-section">
                        <div class="cx-set-title">播放</div>
                        <label class="cx-set-switch">
                            <input type="checkbox" id="av-mute-btn" checked>
                            <span class="cx-set-switch-track"><span class="cx-set-switch-thumb"></span></span>
                            <span class="cx-set-switch-text"><span class="cx-set-switch-title">静音播放</span></span>
                        </label>
                        <label class="cx-set-switch">
                            <input type="checkbox" id="av-autoplay-btn" checked>
                            <span class="cx-set-switch-track"><span class="cx-set-switch-thumb"></span></span>
                            <span class="cx-set-switch-text"><span class="cx-set-switch-title">自动播放</span></span>
                        </label>
                        <label class="cx-set-switch">
                            <input type="checkbox" id="av-autonext-btn" checked>
                            <span class="cx-set-switch-track"><span class="cx-set-switch-thumb"></span></span>
                            <span class="cx-set-switch-text"><span class="cx-set-switch-title">自动下一集</span></span>
                        </label>
                        <label class="cx-set-switch">
                            <input type="checkbox" id="av-autoanswer-btn" checked>
                            <span class="cx-set-switch-track"><span class="cx-set-switch-thumb"></span></span>
                            <span class="cx-set-switch-text"><span class="cx-set-switch-title">自动答题</span><span class="cx-set-switch-desc">随堂题、作业与掌握度测验走已配置模型</span></span>
                        </label>
                        <label class="cx-set-switch">
                            <input type="checkbox" id="ae-auto-submit" checked>
                            <span class="cx-set-switch-track"><span class="cx-set-switch-thumb"></span></span>
                            <span class="cx-set-switch-text"><span class="cx-set-switch-title">答完自动提交</span></span>
                        </label>
                        <label class="cx-set-switch">
                            <input type="checkbox" id="av-skip-answer">
                            <span class="cx-set-switch-track"><span class="cx-set-switch-thumb"></span></span>
                            <span class="cx-set-switch-text"><span class="cx-set-switch-title">跳过答题章节</span><span class="cx-set-switch-desc" id="av-skip-help">自动切课时略过作业/测试</span></span>
                        </label>
                    </section>
                    <section class="cx-set-section">
                        <div class="cx-set-title">掌握度</div>
                        <div class="cx-set-field">
                            <div class="cx-set-label-row">
                                <label class="cx-set-label" for="av-mastery-threshold">掌握度目标</label>
                                <span class="cx-set-inline-note">80–100</span>
                            </div>
                            <input type="number" id="av-mastery-threshold" min="80" max="100" step="1" value="95" inputmode="numeric">
                            <div class="cx-set-note">掌握度低于该值时自动打开「去提升」测验。</div>
                        </div>
                    </section>
                    <section class="cx-set-section">
                        <div class="cx-set-title">答题</div>
                        <div class="cx-answer-accuracy-block">
                            <div class="cx-answer-accuracy-title">答题正确率 <span id="cx-answer-accuracy-value">100%</span></div>
                            <div class="cx-answer-accuracy-row">
                                <input type="range" id="cx-answer-accuracy" min="0" max="100" step="1" value="100">
                                <input type="number" id="cx-answer-accuracy-num" min="0" max="100" step="1" value="100">
                            </div>
                            <div class="cx-set-note">默认 100%。低于 100% 时，客观题会按概率故意答错或跳过。</div>
                        </div>
                    </section>
                    <section class="cx-set-section">
                        <div class="cx-set-title">AI 接口</div>
                        <div id="cx-api-settings-top"></div>
                        <div id="cx-api-settings-tabs" class="cx-api-tabs"></div>
                        <div id="cx-api-settings-body" class="cx-api-body"></div>
                    </section>
                </div>
                <div class="cx-api-settings-footer">
                    <span class="cx-set-autosave">修改即时生效</span>
                    <button type="button" id="cx-api-settings-save" class="ah-btn ah-primary">保存配置</button>
                </div>
            </div>
        </div>
    `;

    const root = document.createElement('div');
    root.id = CX_ROOT_ID;
    root.innerHTML =
        '<button id="cx-sidebar-tab" type="button" title="拖动可上下移动，点击打开路南研习助手">' +
            cxPluginLogoImg({ size: 22, className: 'cx-sidebar-tab-icon' }) +
            '<span>研习</span>' +
        '</button>';
    root.appendChild(panel);
    document.documentElement.appendChild(root);

    const sidebarTab = root.querySelector('#cx-sidebar-tab');
    applySidebarTabPosition(sidebarTab);
    setupSidebarTabDrag(sidebarTab, () => toggleCxSidebar(true));
    panel.querySelector('.cx-collapse-btn')?.addEventListener('click', () => toggleCxSidebar(false));
    return panel;
}

function bindZhsPanelEvents() {
    const zhs = () => {
        try { return CX_PAGE.__lunanZhs || window.__lunanZhs || null; } catch { return window.__lunanZhs || null; }
    };
    document.getElementById('start-study')?.addEventListener('click', () => {
        addLog('开始刷课...', 'info');
        zhs()?.startStudy?.();
    });
    document.getElementById('pause-study')?.addEventListener('click', () => {
        addLog('正在暂停刷课...', 'info');
        zhs()?.stopStudy?.();
    });
    document.getElementById('start-answer')?.addEventListener('click', () => {
        addLog('开始答题，使用设置中的模型接口...', 'info');
        const start = document.getElementById('start-answer');
        const pause = document.getElementById('pause-answer');
        if (start) start.style.display = 'none';
        if (pause) pause.style.display = '';
        const restoreStartButtons = () => {
            if (start) start.style.display = '';
            if (pause) pause.style.display = 'none';
            addLog('当前无法开始答题（未进入题目页或已开启跳过答题），已恢复待机', 'warn');
        };
        let result;
        try {
            const controller = zhs();
            if (!controller || typeof controller.startAnswer !== 'function') {
                restoreStartButtons();
                return;
            }
            result = controller.startAnswer();
        } catch (e) {
            restoreStartButtons();
            return;
        }
        if (result === false) {
            restoreStartButtons();
        } else if (result && typeof result.then === 'function') {
            result.then((ok) => { if (ok === false) restoreStartButtons(); }).catch(() => {});
        }
    });
    document.getElementById('pause-answer')?.addEventListener('click', () => {
        addLog('正在暂停答题...', 'info');
        document.getElementById('pause-answer').style.display = 'none';
        const start = document.getElementById('start-answer');
        if (start) start.style.display = '';
        zhs()?.pauseAnswer?.();
    });
    document.getElementById('speed-1x')?.addEventListener('click', () => zhs()?.setSpeed?.(1));
    document.getElementById('speed-1.5x')?.addEventListener('click', () => zhs()?.setSpeed?.(1.5));
    document.querySelectorAll('.cx-panel-tab').forEach((tab) => {
        tab.addEventListener('click', () => switchCxPanelTab(tab.dataset.tab));
    });
    document.getElementById('cx-paste-unlock-btn')?.addEventListener('click', () => {
        setPasteUnlockEnabled(!isPasteUnlockEnabled());
        markPanelReopenAfterReload();
        location.reload();
    });
    document.getElementById('cx_ai_status_badge')?.addEventListener('click', () => { showApiSettingsModal(); });
    document.getElementById('cx-feedback-btn')?.addEventListener('click', () => { showFeedbackModal(); });
    const bindToggle = (id, key) => {
        document.getElementById(id)?.addEventListener('change', (e) => zhs()?.setConfig?.(key, !!e.target.checked));
    };
    bindToggle('av-mute-btn', 'soundOff');
    bindToggle('av-autoplay-btn', 'autoPlay');
    bindToggle('av-autonext-btn', 'autoNext');
    bindToggle('av-autoanswer-btn', 'autoAnswer');
    bindToggle('av-skip-answer', 'skipAnswer');
    document.getElementById('ae-auto-submit')?.addEventListener('change', (e) => zhs()?.setConfig?.('examAutoSubmit', !!e.target.checked));
    const masteryInput = document.getElementById('av-mastery-threshold');
    if (masteryInput) {
        const applyMasteryThreshold = (rewriteInput) => {
            const raw = parseInt(masteryInput.value, 10);
            const clamped = Number.isFinite(raw) ? Math.max(80, Math.min(100, raw)) : 95;
            if (rewriteInput) masteryInput.value = String(clamped);
            zhs()?.setConfig?.('masteryThreshold', clamped);
        };
        masteryInput.addEventListener('input', () => applyMasteryThreshold(false));
        masteryInput.addEventListener('change', () => applyMasteryThreshold(true));
    }
    setTimeout(updateAiStatusBadge, 0);
    initAnswerLogList();
    initChromaGrid();
    bindAnswerAccuracyControls();
}

function exposeLunanHelper() {
    const helper = {
        addLog,
        isApiConfigured: isLocalApiManagerConfigured,
        aiChat: async (messages, options) => {
            const result = await aiChatOnceWithFailover(messages, options || {});
            return result.content || '';
        },
        getAccuracy: getAnswerAccuracy,
        getSourceIdentity: () => {
            // 容灾切换会改 currentApiId，不能把它算进来源指纹，否则答题中途会被误判为“来源已变化”。
            const api = getDefaultApi();
            const model = api ? getSelectedModel(api) : '';
            let accuracy = '';
            try { if (typeof getAnswerAccuracy === 'function') accuracy = String(getAnswerAccuracy()); } catch {}
            const sources = getApisForFailover().map(item => (item && item.id || '') + ':' + getSelectedModel(item)).join('|');
            return JSON.stringify(['ai', api && api.id || '', model || '', accuracy, sources, API_MANAGER.failoverEnabled ? '1' : '0']);
        }
    };
    try { CX_PAGE.__lunanHelper = helper; } catch {}
    window.__lunanHelper = helper;
}

function createPanel() {
    if (IS_ZHS_PLATFORM) return createZhsUnifiedPanel();
    const kept = enforceSinglePanelInDocument();
    if (kept) return kept;
    if (document.getElementById(CX_ROOT_ID)) {
        return document.getElementById('answer-helper-panel');
    }
    let isChapterPage = false;
    try {
        isChapterPage = isChapterStudyFrameHostUrl(window.top.location.href);
    } catch (e) {
        isChapterPage = isChapterStudyFrameHostUrl(location.href);
    }
    const panel = document.createElement('div');
    panel.id = 'answer-helper-panel';
    panel.innerHTML = `
        <div id="answer-helper-header">
            <span class="title"><span class="title-text title-full">路南学习通研习助手</span><span class="title-text title-short">路南研习助手</span></span>
            <div class="cx-header-actions">
                ${cxPluginLogoImg({ size: 32, className: 'cx-header-logo' })}
                <button id="cx-feedback-btn" class="ah-btn ah-secondary" style="min-width:28px; width:28px; height:28px; padding:0; border-radius:7px;" title="意见反馈">
                    <span class="button-icon">${cxIcon('message', { size: 14 })}</span>
                </button>
                <button class="cx-collapse-btn" title="收起侧边栏">
                  <span class="cx-collapse-btn-inner">›</span>
                </button>
            </div>
        </div>
        <div class="cx-panel-tabs">
            <button class="cx-panel-tab cx-active" data-tab="main" type="button">功能</button>
            <button class="cx-panel-tab" data-tab="settings" type="button">设置</button>
        </div>
        <div id="answer-helper-content">
            <div id="cx-tab-main" class="cx-tab-pane">
            <div class="panel-body">
                <div class="panel-col panel-col-func">
                    <div class="panel-main">
                        <div class="cx-study-block">
                            <div id="cx-answer-progress-wrap" style="display:none;">
                                <div class="cx-api-progress-wrap">
                                    <div class="cx-api-progress-track"><div id="cx-answer-progress-bar" class="cx-api-progress-bar"></div></div>
                                    <div id="cx-answer-progress-text">准备中...</div>
                                </div>
                                <div id="cx-answer-stream"></div>
                            </div>
                            <div id="playback-speed-controls" class="segmented" style="display:none;">
                                <button id="speed-1x" class="ah-btn ah-secondary speed-button speed-active"><span class="button-icon">1×</span></button>
                                <button id="speed-1.5x" class="ah-btn ah-secondary speed-button"><span class="button-icon">1.5×</span></button>
                                <button id="speed-2x" class="ah-btn ah-secondary speed-button"><span class="button-icon">2×</span></button>
                            </div>
                            <div class="cx-chroma-wrap">
                                <div id="cx-chroma-grid" class="chroma-grid">
                                    <article id="cx-api-goto" class="chroma-card cx-chroma-card-brush" role="button" tabindex="0"
                                       >
                                        <div class="chroma-img-wrapper"><div class="chroma-icon">${cxIcon('bolt', { size: 18 })}</div></div>
                                        <footer class="chroma-info">
                                            <h3 class="name">打开刷课页</h3>
                                            <span class="handle">API</span>
                                            <p class="role">批量刷课</p>
                                        </footer>
                                    </article>
                                    <article id="start-answer" class="chroma-card cx-chroma-card-answer" role="button" tabindex="0"
                                        style="${isChapterPage ? 'display:none;' : ''}">
                                        <div class="chroma-img-wrapper"><div class="chroma-icon">${cxIcon('play', { size: 18 })}</div></div>
                                        <footer class="chroma-info">
                                            <h3 class="name">一键答题</h3>
                                            <span class="handle">AI</span>
                                            <p class="role">自动填答案</p>
                                        </footer>
                                    </article>
                                    <article id="pause-answer" class="chroma-card chroma-card-pause cx-chroma-card-answer" role="button" tabindex="0"
                                        style="display:none;">
                                        <div class="chroma-img-wrapper"><div class="chroma-icon">${cxIcon('pause', { size: 18 })}</div></div>
                                        <footer class="chroma-info">
                                            <h3 class="name">暂停答题</h3>
                                            <span class="handle">STOP</span>
                                            <p class="role">点击停止当前答题</p>
                                        </footer>
                                    </article>
                                    <article id="start-study" class="chroma-card cx-chroma-card-study" role="button" tabindex="0"
                                       >
                                        <div class="chroma-img-wrapper"><div class="chroma-icon">${cxIcon('skipForward', { size: 18 })}</div></div>
                                        <footer class="chroma-info">
                                            <h3 class="name">${isChapterPage ? '开始刷章节' : '刷章节测验'}</h3>
                                            <span class="handle">AUTO</span>
                                            <p class="role">自动刷课</p>
                                        </footer>
                                    </article>
                                    <article id="pause-study" class="chroma-card chroma-card-pause cx-chroma-card-study" role="button" tabindex="0"
                                        style="display:none;">
                                        <div class="chroma-img-wrapper"><div class="chroma-icon">${cxIcon('stop', { size: 16 })}</div></div>
                                        <footer class="chroma-info">
                                            <h3 class="name">暂停刷章节</h3>
                                            <span class="handle">STOP</span>
                                            <p class="role">点击停止刷课任务</p>
                                        </footer>
                                    </article>
                                    <article id="cx-qiangda-card" class="chroma-card cx-chroma-card-answer" role="button" tabindex="0"
                                        title="监控抢答活动并自动抢占">
                                        <div class="chroma-img-wrapper"><div class="chroma-icon">${cxIcon('bolt', { size: 16 })}</div></div>
                                        <footer class="chroma-info">
                                            <h3 class="name" id="cx-qiangda-card-name">抢答监控</h3>
                                            <span class="handle" id="cx-qiangda-card-state">OFF</span>
                                            <p class="role">自动抢占抢答题</p>
                                        </footer>
                                    </article>
                                    <article id="cx-paste-unlock-btn" class="chroma-card cx-chroma-card-paste${isPasteUnlockEnabled() ? ' cx-paste-unlock-on' : ''}" role="button" tabindex="0"
                                        style="${isPasteUnlockPageContext() ? '' : 'display:none;'}"
                                        title="${isPasteUnlockEnabled() ? '粘贴解除已开启（点击关闭并刷新）' : '粘贴解除已关闭（点击开启并刷新）'}">
                                        <div class="chroma-img-wrapper"><div class="chroma-icon">${cxIcon('clipboard', { size: 16 })}</div></div>
                                        <footer class="chroma-info">
                                            <h3 class="name">粘贴解除</h3>
                                            <span class="handle">${isPasteUnlockEnabled() ? '已开启' : '已关闭'}</span>
                                            <p class="role">作业粘贴限制</p>
                                        </footer>
                                    </article>
                                    <div class="chroma-overlay" aria-hidden="true"></div>
                                    <div class="chroma-fade" aria-hidden="true"></div>
                                </div>
                            </div>
                            <div id="cx_ai_status_badge" class="cx-ai-status-badge">检测 AI 配置...</div>
                            <div class="cx-log-list-container">
                                <div id="answer-log" class="cx-scroll-list" role="log" aria-live="polite"></div>
                                <div class="cx-log-top-gradient" aria-hidden="true"></div>
                                <div class="cx-log-bottom-gradient" aria-hidden="true"></div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="panel-col panel-col-picker">
                    <div id="cx-question-picker">
                        <div class="cx-qp-toolbar">
                            <label><input type="checkbox" id="cx-qp-select-all" checked> 全选题目</label>
                            <button type="button" class="cx-qp-refresh" id="cx-qp-refresh">${cxIconLabel('refresh', '刷新', { size: 12 })}</button>
                        </div>
                        <div id="cx-qp-list" class="cx-qp-list"></div>
                    </div>
                </div>
            </div>
            </div>
            <div id="cx-tab-settings" class="cx-tab-pane cx-api-settings" style="display:none">
                <div class="cx-set-scroll">
                    <section class="cx-set-section">
                        <div class="cx-set-title">答题</div>
                        <div class="cx-answer-accuracy-block">
                            <div class="cx-answer-accuracy-title">答题正确率 <span id="cx-answer-accuracy-value">100%</span></div>
                            <div class="cx-answer-accuracy-row">
                                <input type="range" id="cx-answer-accuracy" min="0" max="100" step="1" value="100">
                                <input type="number" id="cx-answer-accuracy-num" min="0" max="100" step="1" value="100">
                            </div>
                            <div class="cx-set-note">默认 100%。低于 100% 时，客观题会按概率故意答错或跳过。</div>
                        </div>
                    </section>
                    <section class="cx-set-section">
                        <div class="cx-set-title">抢答监控</div>
                        <div class="cx-qd-block">
                            <label class="cx-qd-field"><span>抢答姓名</span><input type="text" id="cx-qd-name" placeholder="填写真实姓名"></label>
                            <label class="cx-qd-field"><span>监控频率（秒）</span><input type="number" id="cx-qd-interval" min="1" max="60" step="1" value="2"></label>
                            <label class="cx-qd-field"><span>课程 ID</span><input type="text" id="cx-qd-course" placeholder="留空则自动识别"></label>
                            <label class="cx-qd-field"><span>班级 ID</span><input type="text" id="cx-qd-class" placeholder="留空则自动识别"></label>
                            <label class="cx-qd-check"><input type="checkbox" id="cx-qd-autostop" checked> 抢到后自动停止</label>
                            <div class="cx-qd-actions">
                                <button type="button" id="cx-qd-start" class="ah-btn ah-primary">开始监控</button>
                                <button type="button" id="cx-qd-stop" class="ah-btn ah-secondary">停止</button>
                            </div>
                            <div class="cx-set-note">在活动里轮询抢答任务，出现即自动抢占。频率不要低于 1 秒；抢答依赖课程与班级 ID，可留空自动从页面读取。</div>
                        </div>
                    </section>
                    <section class="cx-set-section">
                        <div class="cx-set-title">AI 接口</div>
                        <div id="cx-api-settings-top"></div>
                        <div id="cx-api-settings-tabs" class="cx-api-tabs"></div>
                        <div id="cx-api-settings-body" class="cx-api-body"></div>
                    </section>
                </div>
                <div class="cx-api-settings-footer">
                    <span class="cx-set-autosave">修改即时生效</span>
                    <button type="button" id="cx-api-settings-save" class="ah-btn ah-primary">保存配置</button>
                </div>
            </div>
        </div>
    `;

    const root = document.createElement('div');
    root.id = CX_ROOT_ID;
    root.innerHTML =
        '<button id="cx-sidebar-tab" type="button" title="拖动可上下移动，点击打开路南研习助手">' +
            cxPluginLogoImg({ size: 22, className: 'cx-sidebar-tab-icon' }) +
            '<span>研习</span>' +
        '</button>';
    root.appendChild(panel);
    document.documentElement.appendChild(root);

    const sidebarTab = root.querySelector('#cx-sidebar-tab');
    applySidebarTabPosition(sidebarTab);
    setupSidebarTabDrag(sidebarTab, () => toggleCxSidebar(true));
    panel.querySelector('.cx-collapse-btn')?.addEventListener('click', () => toggleCxSidebar(false));

    return panel;
}

function setPanelFixedHeight(px) {
    /* 侧边栏模式：全屏高度，无需动态调整 */
}

function initChromaGrid() {
    const root = document.getElementById('cx-chroma-grid');
    if (!root || root.dataset.cxChromaInit === '1') return;
    root.dataset.cxChromaInit = '1';

    const fade = root.querySelector('.chroma-fade');
    let pos = { x: root.clientWidth / 2, y: root.clientHeight / 2 };
    let target = { x: pos.x, y: pos.y };
    let rafId = null;

    const applyPos = () => {
        root.style.setProperty('--x', target.x + 'px');
        root.style.setProperty('--y', target.y + 'px');
    };

    const tick = () => {
        pos.x += (target.x - pos.x) * 0.14;
        pos.y += (target.y - pos.y) * 0.14;
        root.style.setProperty('--x', pos.x + 'px');
        root.style.setProperty('--y', pos.y + 'px');
        if (Math.abs(pos.x - target.x) > 0.4 || Math.abs(pos.y - target.y) > 0.4) {
            rafId = requestAnimationFrame(tick);
        } else {
            rafId = null;
            applyPos();
        }
    };

    const moveTo = (x, y) => {
        target.x = x;
        target.y = y;
        if (!rafId) rafId = requestAnimationFrame(tick);
    };

    root.addEventListener('pointermove', (e) => {
        const r = root.getBoundingClientRect();
        moveTo(e.clientX - r.left, e.clientY - r.top);
        if (fade) fade.style.opacity = '0';
    });
    root.addEventListener('pointerleave', () => {
        if (fade) fade.style.opacity = '1';
    });

    root.querySelectorAll('.chroma-card').forEach((card) => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            card.style.setProperty('--mouse-x', (e.clientX - rect.left) + 'px');
            card.style.setProperty('--mouse-y', (e.clientY - rect.top) + 'px');
        });
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                card.click();
            }
        });
    });

    applyPos();
}

/* ---------- 抢答监控 ---------- */
const CX_QD_CFG_KEY = 'cx_qiangda_cfg_v1';
const QD_MIN_INTERVAL = 1;
const QD_SUBMIT_COOLDOWN_MS = 1500;
let qdTimer = null;
let qdRunning = false;
let qdRound = 0;
let qdSeen = new Set();
let qdFailCount = new Map();
let qdSubmitAt = 0;
let qdLastWarnKey = '';
let qdTicking = false;
const QD_MAX_SUBMIT_ATTEMPTS = 3;
const QD_SEEN_LIMIT = 200;

function getQiangdaConfig() {
    const def = { name: '', courseId: '', classId: '', interval: 2, autoStop: true };
    try {
        const raw = localStorage.getItem(CX_QD_CFG_KEY);
        if (!raw) return def;
        const saved = JSON.parse(raw) || {};
        return {
            name: String(saved.name || def.name),
            courseId: String(saved.courseId || def.courseId),
            classId: String(saved.classId || def.classId),
            interval: Math.max(QD_MIN_INTERVAL, Number(saved.interval) || def.interval),
            autoStop: saved.autoStop !== false
        };
    } catch {
        return def;
    }
}

function saveQiangdaConfig(patch) {
    const next = Object.assign(getQiangdaConfig(), patch || {});
    try { localStorage.setItem(CX_QD_CFG_KEY, JSON.stringify(next)); } catch {}
    return next;
}

function pickQueryValue(keys) {
    const searches = [];
    try { searches.push(location.search || ''); } catch {}
    try { if (window.top && window.top !== window) searches.push(window.top.location.search || ''); } catch {}
    for (const q of searches) {
        let sp = null;
        try { sp = new URLSearchParams(String(q).replace(/^\?/, '')); } catch { sp = null; }
        if (!sp) continue;
        for (const k of keys) {
            const v = sp.get(k);
            if (v) return v;
        }
    }
    return '';
}

function resolveQiangdaIds() {
    const cfg = getQiangdaConfig();
    const d = studyPageDefaults || {};
    const courseId = String(cfg.courseId || '').trim()
        || pickQueryValue(['courseId', 'courseid'])
        || String(d.courseId || d.courseid || '').trim();
    const classId = String(cfg.classId || '').trim()
        || pickQueryValue(['classId', 'clazzId', 'jclassId', 'clazzid', 'classid'])
        || String(d.clazzId || d.clazzid || d.classId || '').trim();
    return { courseId: String(courseId).trim(), classId: String(classId).trim() };
}

function qiangdaRequest(path, query) {
    const qs = query ? '?' + query : '';
    const url = 'https://mobilelearn.chaoxing.com' + path + qs;
    return new Promise((resolve) => {
        try {
            GM_xmlhttpRequest({
                method: 'GET',
                url: url,
                timeout: 15000,
                headers: {
                    'Accept': 'application/json, text/javascript, */*; q=0.01'
                },
                onload(xhr) {
                    const status = Number(xhr.status) || 0;
                    if (status >= 400) { resolve(null); return; }
                    const body = String(xhr.responseText || '').trim();
                    if (!body) { resolve(null); return; }
                    try { resolve(JSON.parse(body)); }
                    catch { resolve({ __raw: body, __status: status }); }
                },
                onerror() { resolve(null); },
                ontimeout() { resolve(null); }
            });
        } catch {
            resolve(null);
        }
    });
}

function qiangdaQuery(ids) {
    return 'courseId=' + encodeURIComponent(ids.courseId) + '&classId=' + encodeURIComponent(ids.classId);
}

function isQiangdaActive(item) {
    if (!item) return false;
    return Number(item.activeType) === 4 && Number(item.status) === 1;
}

async function submitQiangda(answerId, ids, name) {
    const query = 'answerId=' + encodeURIComponent(answerId)
        + '&classId=' + encodeURIComponent(ids.classId)
        + '&role='
        + '&courseId=' + encodeURIComponent(ids.courseId)
        + '&general='
        + '&appType=15'
        + '&stuMiddlePage=1'
        + '&stuName=' + encodeURIComponent(name);
    return qiangdaRequest('/pptAnswer/stuAnswer', query);
}

function qiangdaLooksOk(resp) {
    if (resp === null || resp === undefined) return false;
    if (typeof resp === 'object') {
        if (resp.__raw !== undefined) {
            const raw = String(resp.__raw || '');
            if (!raw) return false;
            if (/<html|<!doctype|login|验证码/i.test(raw)) return false;
            return true;
        }
        if (resp.error) return false;
        if (resp.status === false || resp.success === false || resp.result === false) return false;
        return true;
    }
    if (typeof resp === 'string') return resp.trim() !== '';
    return Boolean(resp);
}

async function qiangdaTick() {
    if (!qdRunning || qdTicking) return;
    qdTicking = true;
    try {
        await qiangdaTickInner();
    } finally {
        qdTicking = false;
    }
}

async function qiangdaTickInner() {
    if (!qdRunning) return;
    const cfg = getQiangdaConfig();
    const ids = resolveQiangdaIds();
    if (!ids.courseId || !ids.classId) {
        addLog('抢答缺少课程/班级 ID，请在设置中填写', 'error');
        stopQiangdaMonitor();
        return;
    }
    qdRound++;
    const json = await qiangdaRequest('/ppt/activeAPI/taskactivelist', qiangdaQuery(ids));
    if (!qdRunning) return;
    const list = json && Array.isArray(json.activeList) ? json.activeList : null;
    if (!list) {
        const warnKey = 'list';
        if (qdLastWarnKey !== warnKey) {
            qdLastWarnKey = warnKey;
            addLog('抢答列表获取失败，将在下一轮重试（请确认已登录）', 'warning');
        }
        return;
    }
    qdLastWarnKey = '';

    const pending = list.filter((item) => isQiangdaActive(item) && item && item.id && !qdSeen.has(String(item.id)));
    if (pending.length === 0) {
        if (qdRound === 1) addLog('抢答监控已就绪，等待抢答活动出现', 'info');
        return;
    }

    for (const item of pending) {
        if (!qdRunning) return;
        const idKey = String(item.id);
        const attempts = qdFailCount.get(idKey) || 0;
        if (attempts >= QD_MAX_SUBMIT_ATTEMPTS) continue;

        const wait = QD_SUBMIT_COOLDOWN_MS - (Date.now() - qdSubmitAt);
        if (wait > 0) await sleep(wait);
        qdSubmitAt = Date.now();
        addLog('发现抢答活动，正在抢占：' + idKey, 'info');
        const resp = await submitQiangda(item.id, ids, cfg.name);
        if (qiangdaLooksOk(resp)) {
            qdFailCount.delete(idKey);
            markQiangdaSeen(idKey);
            addLog('抢答成功（' + cfg.name + '）', 'success');
            if (cfg.autoStop) {
                addLog('已按设置停止抢答监控', 'info');
                stopQiangdaMonitor(true);
                return;
            }
        } else {
            qdFailCount.set(idKey, attempts + 1);
            const left = QD_MAX_SUBMIT_ATTEMPTS - (attempts + 1);
            addLog(left > 0
                ? '抢答提交未确认成功，将重试（剩余 ' + left + ' 次）'
                : '抢答提交多次未成功，跳过该活动', 'warning');
        }
    }
}

function markQiangdaSeen(idKey) {
    qdSeen.add(idKey);
    if (qdSeen.size > QD_SEEN_LIMIT) {
        const first = qdSeen.values().next();
        if (!first.done) qdSeen.delete(first.value);
    }
}

function qdScheduleNext() {
    if (!qdRunning) return;
    const interval = Math.max(QD_MIN_INTERVAL, Number(getQiangdaConfig().interval) || 2);
    if (qdTimer) clearTimeout(qdTimer);
    qdTimer = setTimeout(async () => {
        qdTimer = null;
        if (!qdRunning) return;
        try { await qiangdaTick(); } catch (e) { addLog('抢答轮询出错: ' + e.message, 'error'); }
        qdScheduleNext();
    }, interval * 1000);
}

function updateQiangdaUi(running) {
    const cardState = document.getElementById('cx-qiangda-card-state');
    const cardName = document.getElementById('cx-qiangda-card-name');
    const startBtn = document.getElementById('cx-qd-start');
    const stopBtn = document.getElementById('cx-qd-stop');
    if (cardState) cardState.textContent = running ? 'ON' : 'OFF';
    if (cardName) cardName.textContent = running ? '停止抢答' : '抢答监控';
    if (startBtn) startBtn.disabled = running;
    if (stopBtn) stopBtn.disabled = !running;
}

function startQiangdaMonitor() {
    if (qdRunning) { addLog('抢答监控已在运行', 'info'); return; }
    const cfg = getQiangdaConfig();
    if (!String(cfg.name || '').trim()) {
        addLog('请先在设置里填写抢答姓名', 'error');
        return;
    }
    const ids = resolveQiangdaIds();
    if (!ids.courseId || !ids.classId) {
        addLog('缺少课程/班级 ID，请在设置中填写', 'error');
        return;
    }
    qdRunning = true;
    qdRound = 0;
    qdSeen = new Set();
    qdFailCount = new Map();
    qdLastWarnKey = '';
    qdTicking = false;
    qdSubmitAt = 0;
    updateQiangdaUi(true);
    addLog('开始监控抢答：课程 ' + ids.courseId + ' · 班级 ' + ids.classId + ' · 姓名 ' + cfg.name, 'success');
    qdScheduleNext();
}

function stopQiangdaMonitor(silent) {
    if (!qdRunning) {
        if (!silent) addLog('抢答监控未在运行', 'info');
        return;
    }
    qdRunning = false;
    if (qdTimer) { clearTimeout(qdTimer); qdTimer = null; }
    updateQiangdaUi(false);
    if (!silent) addLog('已停止抢答监控', 'info');
}

function syncQiangdaInputs() {
    const cfg = getQiangdaConfig();
    const ids = resolveQiangdaIds();
    const nameEl = document.getElementById('cx-qd-name');
    const intervalEl = document.getElementById('cx-qd-interval');
    const courseEl = document.getElementById('cx-qd-course');
    const classEl = document.getElementById('cx-qd-class');
    const autoEl = document.getElementById('cx-qd-autostop');
    if (nameEl) nameEl.value = cfg.name || '';
    if (intervalEl) intervalEl.value = String(Math.max(QD_MIN_INTERVAL, Number(cfg.interval) || 2));
    if (courseEl) courseEl.value = cfg.courseId || ids.courseId || '';
    if (classEl) classEl.value = cfg.classId || ids.classId || '';
    if (autoEl) autoEl.checked = cfg.autoStop !== false;
    if (courseEl) courseEl.placeholder = ids.courseId ? '自动识别：' + ids.courseId : '留空则自动识别';
    if (classEl) classEl.placeholder = ids.classId ? '自动识别：' + ids.classId : '留空则自动识别';
    updateQiangdaUi(qdRunning);
}

function bindQiangdaControls() {
    const nameEl = document.getElementById('cx-qd-name');
    const intervalEl = document.getElementById('cx-qd-interval');
    const courseEl = document.getElementById('cx-qd-course');
    const classEl = document.getElementById('cx-qd-class');
    const autoEl = document.getElementById('cx-qd-autostop');

    const persist = () => {
        const patch = {};
        if (nameEl) patch.name = String(nameEl.value || '').trim();
        if (intervalEl) patch.interval = Math.max(QD_MIN_INTERVAL, Number(intervalEl.value) || 2);
        if (courseEl) patch.courseId = String(courseEl.value || '').trim();
        if (classEl) patch.classId = String(classEl.value || '').trim();
        if (autoEl) patch.autoStop = !!autoEl.checked;
        saveQiangdaConfig(patch);
    };

    [nameEl, intervalEl, courseEl, classEl, autoEl].forEach((el) => {
        if (!el) return;
        el.addEventListener('change', persist);
        el.addEventListener('blur', persist);
    });

    document.getElementById('cx-qd-start')?.addEventListener('click', () => {
        persist();
        startQiangdaMonitor();
    });
    document.getElementById('cx-qd-stop')?.addEventListener('click', () => {
        stopQiangdaMonitor();
    });
    document.getElementById('cx-qiangda-card')?.addEventListener('click', () => {
        if (qdRunning) stopQiangdaMonitor();
        else startQiangdaMonitor();
    });

    syncQiangdaInputs();
}

function bindPanelEvents() {
    if (IS_ZHS_PLATFORM) { bindZhsPanelEvents(); return; }
    document.getElementById('start-answer')?.addEventListener('click', () => {
        addLog('本助手仅供学习研究，请遵守课程与平台规则。', 'info');
        addLog('开始自动答题...');
        autoAnswer();
    });
    document.getElementById('pause-answer')?.addEventListener('click', () => {
        isAnswering = false;
        addLog('正在暂停自动答题...', 'info');
    });
    const startStudyBtn = document.getElementById('start-study');
    const pauseStudyBtn = document.getElementById('pause-study');
    if (startStudyBtn && pauseStudyBtn) {
        startStudyBtn.addEventListener('click', () => {
            addLog('本助手仅供学习研究，请遵守课程与平台规则。', 'info');
            startStudyChapters();
        });
        pauseStudyBtn.addEventListener('click', () => { stopStudyChapters(); });
    }

    document.getElementById('speed-1x')?.addEventListener('click', () => {
        setVideoPlaybackSpeed(1.0);
    });
    document.getElementById('speed-1.5x')?.addEventListener('click', () => {
        setVideoPlaybackSpeed(1.5);
        if (isChapterStudyPageContext()) {
            addLog('章节视频请勿倍速观看，倍速观看可能导致账号异常哦', 'warning');
        }
    });
    document.getElementById('speed-2x')?.addEventListener('click', () => {
        setVideoPlaybackSpeed(2.0);
        if (isChapterStudyPageContext()) {
            addLog('章节视频请勿倍速观看，倍速观看可能导致账号异常哦', 'warning');
        }
    });

    updateSpeedButtonsState();
    bindQuestionPickerEvents();
    bindQiangdaControls();
    setTimeout(updateAiStatusBadge, 0);
    initAnswerLogList();
    initChromaGrid();

    document.getElementById('cx-feedback-btn')?.addEventListener('click', () => { showFeedbackModal(); });
    document.querySelectorAll('.cx-panel-tab').forEach((tab) => {
        tab.addEventListener('click', () => switchCxPanelTab(tab.dataset.tab));
    });
    document.getElementById('cx-paste-unlock-btn')?.addEventListener('click', () => {
        setPasteUnlockEnabled(!isPasteUnlockEnabled());
        markPanelReopenAfterReload();
        location.reload();
    });
    document.getElementById('cx_ai_status_badge')?.addEventListener('click', () => { showApiSettingsModal(); });

    document.getElementById('cx-api-goto')?.addEventListener('click', () => {
        addLog('正在打开路南云 API 刷课页…', 'info');
        openApiBrushPage();
    });
    bindAnswerAccuracyControls();
}


function safeClick(el) {
    try {
        if (!el) return false;
        el.click();
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        return true;
    } catch { return false; }
}


function forEachSameOriginFrame(callback) {
    const seen = new Set();
    const visit = (win) => {
        if (!win || seen.has(win)) return;
        seen.add(win);
        try {
            const doc = win.document || win.contentDocument;
            if (doc) {
                let href = '';
                try { href = doc.location && doc.location.href || ''; } catch {}
                if (!href || href.includes('.chaoxing.com') || href.startsWith('about:')) {
                    try { callback(doc); } catch {}
                }
            }
        } catch {}
        try {
            const len = win.frames ? win.frames.length : 0;
            for (let i = 0; i < len; i++) {
                try { visit(win.frames[i]); } catch {}
            }
        } catch {}
    };
    try { visit(window); } catch {}
    try { if (window.top && window.top !== window) visit(window.top); } catch {}
}


function forEachAllSameOriginDocs(callback) {
    const seen = new Set();
    const visit = (win) => {
        if (!win || seen.has(win)) return;
        seen.add(win);
        try {
            const doc = win.document || win.contentDocument;
            if (doc) callback(doc);
        } catch {}
        try {
            const len = win.frames ? win.frames.length : 0;
            for (let i = 0; i < len; i++) {
                try { visit(win.frames[i]); } catch {}
            }
        } catch {}
    };
    try { visit(window); } catch {}
    try { if (window.top && window.top !== window) visit(window.top); } catch {}
}

const CX_BRIDGE_TYPE = 'cx-lunan-bridge-v1';
let studyBridgeDelegated = false;
let studyBridgeWorker = false;
let studyBridgeAckAt = 0;
let studyBridgeAckLogged = false;

function docLooksLikeStudyCards(doc) {
    try {
        if (!doc) return false;
        if (doc.querySelector('.ans-attach-ct, .ans-job-ct, .chapter-item')) return true;
        if (doc.querySelector('.wrap .ans-cc, #coursetest, .ans-cc')) return true;
        if (typeof extractStudyPayloadFromPage === 'function' && extractStudyPayloadFromPage(doc)) return true;
    } catch {}
    return false;
}

function findCardsDoc() {
    let cd = null;
    let fallback = null;
    forEachSameOriginFrame(function(doc) {
        if (cd) return;
        try {
            const path = (doc.location && doc.location.pathname) || '';
            const href = (doc.location && doc.location.href) || '';
            if (isKnowledgeCardsPath(path) || isKnowledgeCardsPath(href)) {
                cd = doc;
                return;
            }
            if (!fallback && docLooksLikeStudyCards(doc)) fallback = doc;
        } catch (e) {}
    });
    if (!cd) {
        try {
            if (isKnowledgeCardsPath(location.pathname) || isKnowledgeCardsPath(location.href)) cd = document;
        } catch (e) {}
    }
    if (!cd && docLooksLikeStudyCards(document)) cd = document;
    return cd || fallback;
}

function collectCardsIframeHints() {
    const hints = [];
    const seen = new Set();
    const scan = (doc) => {
        if (!doc || seen.has(doc)) return;
        seen.add(doc);
        try {
            Array.from(doc.querySelectorAll('iframe')).forEach((ifr) => {
                const src = ifr.getAttribute('src') || ifr.src || '';
                if (!isKnowledgeCardsPath(src)) return;
                let accessible = false;
                try {
                    const d = ifr.contentDocument || (ifr.contentWindow && ifr.contentWindow.document);
                    if (d) accessible = true;
                } catch (e) {}
                hints.push({ src: src, accessible: accessible });
            });
        } catch (e) {}
    };
    forEachSameOriginFrame(scan);
    try { scan(document); } catch (e) {}
    return hints;
}

function postBridge(target, payload) {
    try {
        if (!target || typeof target.postMessage !== 'function') return;
        target.postMessage(Object.assign({ __cx: CX_BRIDGE_TYPE, from: PANEL_INSTANCE_ID }, payload), '*');
    } catch (e) {}
}

function broadcastBridge(payload) {
    try { postBridge(window, payload); } catch (e) {}
    try { if (window.parent && window.parent !== window) postBridge(window.parent, payload); } catch (e) {}
    try { if (window.top && window.top !== window) postBridge(window.top, payload); } catch (e) {}
    const visit = (win) => {
        if (!win || !win.frames) return;
        for (let i = 0; i < win.frames.length; i++) {
            try { postBridge(win.frames[i], payload); } catch (e) {}
            try { visit(win.frames[i]); } catch (e) {}
        }
    };
    try { visit(window); } catch (e) {}
    try { if (window.top) visit(window.top); } catch (e) {}
}

function clickNextChapterInThisFrame() {
    try {
        const chapterNext = document.querySelector('#prevNextFocusNext');
        if (chapterNext) {
            chapterNext.click();
            return true;
        }
    } catch (e) {}
    try {
        const tip = document.querySelector('.maskDiv.jobFinishTip.maskFadeOut, .maskDiv.jobFinishTip');
        if (tip) {
            const tipNext = document.querySelector('.jb_btn.jb_btn_92.fr.fs14.nextChapter, .nextChapter');
            if (tipNext) {
                tipNext.click();
                return true;
            }
        }
    } catch (e) {}
    return false;
}

function handleStudyBridgeMessage(event) {
    const data = event && event.data;
    if (!data || data.__cx !== CX_BRIDGE_TYPE || data.from === PANEL_INSTANCE_ID) return;
    const action = data.action;

    if (action === 'log') {
        if (!document.getElementById('answer-log')) return;
        appendLogLocal(data.message, data.logType || 'info');
        return;
    }

    if (action === 'study-ack') {
        studyBridgeAckAt = Date.now();
        if (studyBridgeDelegated && !studyBridgeAckLogged && document.getElementById('answer-log')) {
            studyBridgeAckLogged = true;
            appendLogLocal('已桥接到学习内容框架，开始处理任务', 'success');
        }
        return;
    }

    if (action === 'click-next-chapter') {
        if (clickNextChapterInThisFrame()) return;
        return;
    }

    if (action === 'stop-study') {
        if (studyBridgeWorker || isStudyingChapters) {
            studyBridgeWorker = false;
            stopStudyChapters();
        }
        return;
    }

    if (action === 'start-study') {
        const selfIsCards =
            isKnowledgeCardsPath(location.pathname) ||
            isKnowledgeCardsPath(location.href) ||
            docLooksLikeStudyCards(document);
        if (!selfIsCards) return;
        studyBridgeWorker = true;
        broadcastBridge({ action: 'study-ack' });
        if (!isStudyingChapters) {
            startStudyChapters({ fromBridge: true });
        }
        return;
    }

    if (action === 'question-scan-request') {
        const n = getQuestionContainers(document).length;
        if (n <= 0 && !docLooksLikeStudyCards(document) && !isKnowledgeCardsPath(location.href)) return;
        broadcastBridge({
            action: 'question-scan-result',
            count: n,
            href: location.href,
            hasStudyContent: docLooksLikeStudyCards(document) || !!findCardsDoc()
        });
        return;
    }

    if (action === 'question-scan-result') {
        if (!document.getElementById('answer-helper-panel')) return;
        if ((data.count || 0) > 0) {
            appendLogLocal('子框架检测到 ' + data.count + ' 道题目（若本页列表为空，请在题目所在页刷新）', 'info');
        }
    }
}

try {
    window.addEventListener('message', handleStudyBridgeMessage);
} catch (e) {}


const QUESTION_CONTAINER_SELECTOR = '.question, .questionLi, .subject_item, .examPaper_subject, .questionContainer, .q-item, .subject_node, .ti-item, .exam-item, .TiMu, .singleQuesId';

function isNullPageDoc(doc) {
    try {
        const nullEl = doc.querySelector('.nullpage');
        if (!nullEl) return false;
        const txt = (nullEl.textContent || '').trim();
        return txt.includes('暂无内容');
    } catch {}
    return false;
}

function isLikelyQuestionContainer(el) {
    try {
        if (!el) return false;
        if (el.closest('.translationBox, .func-pop, .colorPop, .nullpage')) return false;

        if (el.id === 'fanyaMarking') return false;
        if (el.querySelector('.singleQuesId, .questionLi') && !el.classList.contains('singleQuesId') && !el.classList.contains('questionLi')) return false;
        if (el.querySelector('.stem_answer, .subject_describe, .questionContent, .subject_stem, .type_title, .subject_type, .stem_type, [id^="answertype"], .Zy_TItle, ul.Zy_ulTop')) return true;
        if (el.querySelector('input[type="radio"], input[type="checkbox"], textarea, [id^="answerEditor"], iframe[id^="ueditor_"], div[contenteditable="true"]')) return true;
        const t = (el.textContent || '').trim();
        if (/单选题|多选题|判断题|填空题|简答题|名词解释|论述题|计算题|完形填空|写作题|连线题|分录题/.test(t)) return true;
    } catch {}
    return false;
}

function isUtilityElement(el) {
    try {
        if (!el || !el.closest) return false;
        return !!el.closest('.translationBox, .func-pop, .colorPop, #markDiv, .code-tool-wrap');
    } catch {}
    return false;
}

function isVisibleElement(el) {
    try {
        if (!el) return false;
        const win = (el.ownerDocument && el.ownerDocument.defaultView) || window;
        const st = win.getComputedStyle ? win.getComputedStyle(el) : null;
        if (st && (st.display === 'none' || st.visibility === 'hidden')) return false;
        const r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
        return !!(r && r.width > 0 && r.height > 0);
    } catch {}
    return true;
}

function getInteractiveInputs(doc) {
    try {
        const list = Array.from(doc.querySelectorAll('input[type="radio"], input[type="checkbox"], textarea, select, input[type="text"], div[contenteditable="true"], [id^="answerEditor"], iframe[id^="ueditor_"]'));
        return list.filter(el => !isUtilityElement(el) && isVisibleElement(el));
    } catch {}
    return [];
}

function getQuestionContainers(doc) {
    try {
        if (!doc || isNullPageDoc(doc)) return [];
        const all = Array.from(doc.querySelectorAll(QUESTION_CONTAINER_SELECTOR));
        return all.filter(isLikelyQuestionContainer);
    } catch {}
    return [];
}

const QUESTION_TYPE_LABELS = {
    single: '单选题', multiple: '多选题', judge: '判断题', blank: '填空题',
    short: '简答题', term: '名词解释', essay: '论述题', calculation: '计算题',
    cloze: '完形填空', writing: '写作题', matching: '连线题', accounting: '分录题',
    text: '其他题', unknown: '其他题'
};
const SECTION_HEADER_RE = /([一二三四五六七八九十百千]+)[、.．]\s*([^（(]+?)[（(]([\d.]+)\s*分[）)]/;
const CN_SECTION_LABELS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

function compareNodeOrder(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 0;
    const pos = a.compareDocumentPosition(b);
    if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
    if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
    return 0;
}

function parseSectionHeaderText(text) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    const m = t.match(SECTION_HEADER_RE);
    if (!m) return null;
    return { sectionLabel: m[1], typeLabel: m[2].trim(), score: m[3], scoreText: m[3] + '分' };
}

function findSectionHeadersInDoc(doc) {
    const headers = [];
    const seen = new Set();
    const tryAdd = (el) => {
        if (!el || seen.has(el)) return;
        const parsed = parseSectionHeaderText(el.textContent || '');
        if (!parsed) return;
        seen.add(el);
        headers.push(Object.assign({ element: el, doc: doc }, parsed));
    };
    try {
        doc.querySelectorAll('h1,h2,h3,h4,h5,.part_title,.big_title,.quesType,.type_describe,.titleCon,.TiMu_type,.mark_name').forEach(tryAdd);
        if (headers.length === 0) {
            doc.querySelectorAll('div,p,span,li,td').forEach((el) => {
                if (el.children.length > 3) return;
                const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
                if (txt.length < 6 || txt.length > 36) return;
                tryAdd(el);
            });
        }
    } catch {}
    headers.sort((a, b) => compareNodeOrder(a.element, b.element));
    return headers;
}

function findPrecedingSectionHeader(questionEl, headers) {
    let best = null;
    const doc = questionEl.ownerDocument;
    for (const h of headers) {
        if (h.doc !== doc) continue;
        if (compareNodeOrder(h.element, questionEl) < 0) {
            if (!best || compareNodeOrder(h.element, best.element) > 0) best = h;
        }
    }
    return best;
}

function resolveTypeLabel(info) {
    if (!info) return '其他题';
    for (const key of Object.keys(QUESTION_TYPE_LABELS)) {
        if (info.type === key) return QUESTION_TYPE_LABELS[key];
    }
    return QUESTION_TYPE_LABELS.unknown;
}

function makeQuestionKey(doc, el, idx) {
    try {
        const href = (doc.location && doc.location.href) || '';
        const qid = el.id || el.getAttribute('data') || '';
        const inp = el.querySelector('input[id^="answertype"]');
        const ansId = inp ? inp.id.replace('answertype', '') : '';
        return href + '::' + (qid || ansId || ('idx_' + idx));
    } catch {
        return 'q_' + idx + '_' + Math.random().toString(36).slice(2, 7);
    }
}

function buildQuestionCatalog() {
    const items = [];
    forEachAllSameOriginDocs((doc) => {
        const headers = findSectionHeadersInDoc(doc);
        const containers = getQuestionContainers(doc);
        containers.forEach((el, idx) => {
            let info = null;
            try { info = getQuestionInfo(el); } catch {}
            if (!info) {
                info = {
                    type: 'unknown',
                    question: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120),
                    options: [],
                    questionId: el.id || ''
                };
            }
            const header = findPrecedingSectionHeader(el, headers);
            const typeLabel = (header && header.typeLabel) || resolveTypeLabel(info);
            const groupKey = header
                ? header.sectionLabel + '_' + typeLabel + '_' + header.score
                : 'type_' + typeLabel;
            items.push({
                key: makeQuestionKey(doc, el, idx),
                doc: doc,
                element: el,
                info: info,
                sectionLabel: header ? header.sectionLabel : '',
                typeLabel: typeLabel,
                score: header ? header.score : '',
                scoreText: header ? header.scoreText : '',
                groupKey: groupKey
            });
        });
    });

    const groups = [];
    const groupMap = new Map();
    items.forEach((item) => {
        if (!groupMap.has(item.groupKey)) {
            const g = {
                key: item.groupKey,
                sectionLabel: item.sectionLabel,
                typeLabel: item.typeLabel,
                score: item.score,
                scoreText: item.scoreText,
                questions: []
            };
            groupMap.set(item.groupKey, g);
            groups.push(g);
        }
        const g = groupMap.get(item.groupKey);
        g.questions.push(Object.assign(item, { numberInGroup: g.questions.length + 1 }));
    });
    groups.forEach((g, i) => {
        if (!g.sectionLabel) g.sectionLabel = CN_SECTION_LABELS[i] || String(i + 1);
    });
    return { items: items, groups: groups };
}

function syncQuestionSelectionAllSelected() {
    questionSelection = new Set((questionCatalog && questionCatalog.items || []).map((it) => it.key));
}

function isQuestionSelected(key) {
    if (!questionCatalog || !questionCatalog.items.length) return true;
    return questionSelection.has(key);
}

function getSelectedQuestionEntries() {
    if (!questionCatalog || !questionCatalog.items.length) {
        const fallback = [];
        forEachAllSameOriginDocs((doc) => {
            getQuestionContainers(doc).forEach((el) => fallback.push({ doc: doc, element: el }));
        });
        return fallback;
    }
    return questionCatalog.items.filter((it) => questionSelection.has(it.key));
}

function updateQuestionPickerSelectAllState() {
    const allCb = document.getElementById('cx-qp-select-all');
    if (!allCb || !questionCatalog) return;
    const total = questionCatalog.items.length;
    const selected = questionSelection.size;
    allCb.checked = total > 0 && selected === total;
    allCb.indeterminate = selected > 0 && selected < total;
}

function updateQuestionPickerGroupState(groupKey) {
    const group = (questionCatalog && questionCatalog.groups || []).find((g) => g.key === groupKey);
    const groupCb = document.querySelector('.cx-qp-group-cb[data-group="' + groupKey + '"]');
    if (!group || !groupCb) return;
    const keys = group.questions.map((q) => q.key);
    const selectedCount = keys.filter((k) => questionSelection.has(k)).length;
    groupCb.checked = selectedCount === keys.length;
    groupCb.indeterminate = selectedCount > 0 && selectedCount < keys.length;
}

function renderQuestionPicker() {
    const panel = document.getElementById('answer-helper-panel');
    const listEl = document.getElementById('cx-qp-list');
    const pickerEl = document.getElementById('cx-question-picker');
    if (!listEl || !pickerEl) return;

    if (!questionCatalog || !questionCatalog.items.length) {
        panel?.classList.remove('has-question-picker');
        syncCxSidebarPush();
        listEl.innerHTML = '<div class="cx-qp-empty">暂未识别到题目，请等待页面加载后点刷新</div>';
        return;
    }

    panel?.classList.add('has-question-picker');
    syncCxSidebarPush();
    listEl.innerHTML = questionCatalog.groups.map((g) => {
        const title = g.sectionLabel + '. ' + g.typeLabel + (g.scoreText ? '（' + g.scoreText + '）' : '');
        const qs = g.questions.map((q) =>
            '<label class="cx-qp-q border-glow-card' + (questionSelection.has(q.key) ? ' cx-qp-q-active' : '') + '" title="' + String(q.info.question || '').replace(/"/g, '&quot;').slice(0, 60) + '">' +
            '<span class="edge-light" aria-hidden="true"></span>' +
            '<span class="border-glow-inner">' +
            '<input type="checkbox" class="cx-qp-q-cb" data-key="' + q.key + '" ' + (questionSelection.has(q.key) ? 'checked' : '') + '>' +
            '第' + q.numberInGroup + '题' +
            '</span></label>'
        ).join('');
        return (
            '<div class="cx-qp-group" data-group="' + g.key + '">' +
                '<label class="cx-qp-group-head">' +
                    '<input type="checkbox" class="cx-qp-group-cb" data-group="' + g.key + '">' +
                    '<span>' + title + '</span>' +
                '</label>' +
                '<div class="cx-qp-questions">' + qs + '</div>' +
            '</div>'
        );
    }).join('');

    questionCatalog.groups.forEach((g) => updateQuestionPickerGroupState(g.key));
    updateQuestionPickerSelectAllState();
}

function refreshQuestionPicker() {
    questionCatalog = buildQuestionCatalog();
    syncQuestionSelectionAllSelected();
    renderQuestionPicker();
}

function bindQuestionPickerEvents() {
    const listEl = document.getElementById('cx-qp-list');
    const allCb = document.getElementById('cx-qp-select-all');
    const refreshBtn = document.getElementById('cx-qp-refresh');
    if (!listEl) return;

    allCb?.addEventListener('change', () => {
        if (!questionCatalog) return;
        if (allCb.checked) syncQuestionSelectionAllSelected();
        else questionSelection.clear();
        listEl.querySelectorAll('.cx-qp-q-cb').forEach((cb) => {
            cb.checked = allCb.checked;
            cb.closest('.cx-qp-q')?.classList.toggle('cx-qp-q-active', allCb.checked);
        });
        listEl.querySelectorAll('.cx-qp-group-cb').forEach((cb) => {
            cb.checked = allCb.checked;
            cb.indeterminate = false;
        });
    });

    refreshBtn?.addEventListener('click', () => {
        refreshQuestionPicker();
        addLog('已刷新题目列表，共 ' + (questionCatalog?.items.length || 0) + ' 题', 'info');
    });

    listEl.addEventListener('change', (e) => {
        const t = e.target;
        if (!t || !questionCatalog) return;
        if (t.classList.contains('cx-qp-group-cb')) {
            const gk = t.getAttribute('data-group');
            const group = questionCatalog.groups.find((g) => g.key === gk);
            if (!group) return;
            group.questions.forEach((q) => {
                if (t.checked) questionSelection.add(q.key);
                else questionSelection.delete(q.key);
            });
            group.questions.forEach((q) => {
                const cb = listEl.querySelector('.cx-qp-q-cb[data-key="' + q.key + '"]');
                if (cb) {
                    cb.checked = t.checked;
                    cb.closest('.cx-qp-q')?.classList.toggle('cx-qp-q-active', t.checked);
                }
            });
            t.indeterminate = false;
            updateQuestionPickerSelectAllState();
            return;
        }
        if (t.classList.contains('cx-qp-q-cb')) {
            const key = t.getAttribute('data-key');
            if (t.checked) questionSelection.add(key);
            else questionSelection.delete(key);
            t.closest('.cx-qp-q')?.classList.toggle('cx-qp-q-active', t.checked);
            const item = questionCatalog.items.find((it) => it.key === key);
            if (item) updateQuestionPickerGroupState(item.groupKey);
            updateQuestionPickerSelectAllState();
        }
    });
}

function isQuizReviewDoc(doc) {
    try {
        if (!doc) return false;
        const hasQuizShell = !!doc.querySelector('.newTestCon, #RightCon .newTestTitle, form[name="form1"]');
        if (!hasQuizShell) return false;
        const hasAnswerView = !!doc.querySelector('.newAnswerBx .myAnswer, .answerFont, .answerScore, .myAllAnswerBx');
        if (!hasAnswerView) return false;
        const hasEditable = !!doc.querySelector('input[type="radio"], input[type="checkbox"], textarea:not([readonly]), input[type="text"]:not([readonly]), [id^="answerEditor"], iframe[id^="ueditor_"], div[contenteditable="true"]');
        const hasSubmit = !!doc.querySelector('button[type="submit"], input[type="submit"], .submit-btn, [onclick*="submit"], .btnBlueSubmit');
        return !hasEditable && !hasSubmit;
    } catch {}
    return false;
}

function isQuizEffectivelyCompletedDoc(doc) {
    try {
        if (!doc) return false;
        if (isQuizReviewDoc(doc)) return true;

        const pageText = String((doc.body && (doc.body.innerText || doc.body.textContent)) || '').replace(/\s+/g, ' ').trim();
        if (/待批阅|已完成|已交|提交成功|成绩|得分|查看结果|答题结果|作答记录/.test(pageText)) {
            const hasSubmit = !!doc.querySelector('button[type="submit"], input[type="submit"], .submit-btn, [onclick*="submit"], .btnBlueSubmit');
            if (!hasSubmit) return true;
        }

        if (isQuizPageDoc(doc) && !hasUnansweredQuestions(doc)) {
            const hasSubmit = !!doc.querySelector('button[type="submit"], input[type="submit"], .submit-btn, [onclick*="submit"], .btnBlueSubmit');
            const hasEditable = !!doc.querySelector('input[type="radio"], input[type="checkbox"], textarea:not([readonly]), input[type="text"]:not([readonly]), [id^="answerEditor"], iframe[id^="ueditor_"], div[contenteditable="true"]');
            if (!hasSubmit || !hasEditable) return true;
        }
    } catch {}
    return false;
}

async function waitForQuestionsRenderAny(timeoutMs = 8000) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
        let hit = null;
        forEachAllSameOriginDocs((doc) => {
            if (hit) return;
            try {
                const qs = getQuestionContainers(doc);
                if (qs && qs.length > 0) hit = doc;
            } catch {}
        });
        if (hit) return hit;
        await new Promise(r => setTimeout(r, 300));
    }
    return null;
}


function scheduleSkipChapter(delay) {
    if (pendingSkipTimeoutId) {
        clearTimeout(pendingSkipTimeoutId);
    }
    pendingSkipTimeoutId = setTimeout(function() {
        pendingSkipTimeoutId = null;
        if (isStudyingChapters) skipChapter();
    }, delay);
}

function skipChapter() {
    if (!isStudyingChapters) return;
    if (isSkippingChapter) return;
    if (Date.now() - lastChapterNavTs < 8000) { return; }
    addLog("跳过章节", 'info');
    isSkippingChapter = true;
    lastChapterNavTs = Date.now();
    processingBatch = false;
    arrayEchelon = [];
    autoSkipDone = false;
    stopProgressMonitor();
    blankSectionChecks = 0;
    lastBlankSectionUrl = '';

    var clicked = false;
    try {
        var chapterNext = window.top.document.querySelector("#prevNextFocusNext");
        if (chapterNext) {
            chapterNext.click();
            clicked = true;
        }
    } catch (e) {
        broadcastBridge({ action: 'click-next-chapter' });
        clicked = true;
    }
    if (!clicked) {
        if (clickNextChapterInThisFrame()) {
            clicked = true;
        } else {
            broadcastBridge({ action: 'click-next-chapter' });
            clicked = true;
        }
    }
    if (!clicked) {
        addLog("未找到 #prevNextFocusNext 元素", 'warning');
    }

    setTimeout(function() {
        try {
            var tip = document.querySelector(".maskDiv.jobFinishTip.maskFadeOut, .maskDiv.jobFinishTip");
            if (tip) {
                var tipNextChapter = document.querySelector(".jb_btn.jb_btn_92.fr.fs14.nextChapter, .nextChapter");
                if (tipNextChapter) tipNextChapter.click();
            } else {
                broadcastBridge({ action: 'click-next-chapter' });
            }
        } catch (e) {
            broadcastBridge({ action: 'click-next-chapter' });
        }
        isSkippingChapter = false;
    }, 6000);
}


function videoHandler(entry) {
    var idocument = entry.document;
    addLog("处理视频任务中...", 'info');
    var retries = 0;
    var maxRetries = 10;

    function tryFindVideo() {
        try {
            var video = idocument.querySelector("video");
            var videoPlayButton = idocument.querySelector(".vjs-big-play-button");
            var modalDialog = idocument.querySelector(".vjs-modal-dialog-content");
            var closeButton = idocument.querySelector(".vjs-done-button");

            if (!video || !videoPlayButton) {
                var iframes = idocument.querySelectorAll("iframe");
                for (var i = 0; i < iframes.length; i++) {
                    try {
                        var innerDoc = iframes[i].contentDocument || iframes[i].contentWindow.document;
                        video = innerDoc.querySelector("video");
                        videoPlayButton = innerDoc.querySelector(".vjs-big-play-button");
                        modalDialog = innerDoc.querySelector(".vjs-modal-dialog-content");
                        closeButton = innerDoc.querySelector(".vjs-done-button");
                        if (video && videoPlayButton) break;
                    } catch(e) {}
                }
            }

            if (!video || !videoPlayButton) {
                retries++;
                if (retries < maxRetries) {
                    setTimeout(tryFindVideo, 2000);
                } else {
                    addLog("没有找到视频或播放按钮", 'error');
                    setTimeout(function() { document.dispatchEvent(dealEvent); }, 3000);
                }
                return;
            }

            video.muted = true;
            if (!Number.isNaN(video.playbackRate)) video.playbackRate = currentPlaybackSpeed;

            var playVideo = function() {
                if (video && typeof video.play === 'function') {
                    video.muted = true;
                    video.play().catch(function(error) {
                        videoPlayButton.click();
                    });
                } else {
                    videoPlayButton.click();
                }
            };

            var clickPlayVideo = function() {
                if (videoPlayButton && typeof videoPlayButton.click === 'function') {
                    videoPlayButton.click();
                } else {
                    video.muted = true;
                    video.play().catch(function() {
                        videoPlayButton.click();
                    });
                }
            };

            var closeModalDialog = function() {
                if (modalDialog && closeButton && modalDialog.getAttribute("aria-hidden") !== "true") {
                    setTimeout(function() { closeButton.click(); }, 2000);
                }
            };

            var handlePause = function() {
                if (video.ended) return;
                clickPlayVideo();
                closeModalDialog();
            };

            video.addEventListener("pause", handlePause);

            video.addEventListener("ended", function() {
                addLog("视频任务已完成", 'success');
                video.removeEventListener("pause", handlePause);
                setTimeout(function() { document.dispatchEvent(dealEvent); }, 500);
            }, { once: true });

            setTimeout(function() {
                if (video.paused && !video.ended) {
                    playVideo();
                }
            }, 10000);

            playVideo();
        } catch(e) {
            retries++;
            if (retries < maxRetries) {
                setTimeout(tryFindVideo, 2000);
            } else {
                addLog('视频处理出错: ' + e.message, 'error');
                setTimeout(function() { document.dispatchEvent(dealEvent); }, 2000);
            }
        }
    }

    tryFindVideo();
}


function handlePPTInDocument(doc) {
    try {
        const nextSelectors = ['.next', '.vc-next', '.reader-next', 'a[title="下一页"]', '.btn-next', '#next'];
        for (const sel of nextSelectors) {
            const btn = doc.querySelector(sel);
            if (btn && !btn.className.includes('disabled') && !btn.getAttribute('disabled')) {
                if (safeClick(btn)) { return true; }
            }
        }

        return false;
    } catch { return false; }
}


function findChapterQuizTab(doc) {
    try {

        const byTitle = doc.querySelector('li[title*="章节测验"], li[title*="测验"], a[title*="章节测验"], a[title*="测验"]');
        if (byTitle) return byTitle;

        const byOnClick = Array.from(doc.querySelectorAll('li[onclick], a[onclick], button[onclick]')).find(el => {
            const oc = (el.getAttribute('onclick') || '').toString();
            return oc.includes('changeDisplayContent') && (oc.includes('(2,2') || oc.includes(',2)'));
        });
        if (byOnClick) return byOnClick;

        const candidates = Array.from(doc.querySelectorAll('li, a, button, [role="tab"], [role="option"]'));
        const textEl = candidates.find(el => /章节测验|测验/.test(((el.textContent || el.getAttribute('title') || '') + '').trim()));
        if (textEl) return textEl;
    } catch {}
    return null;
}


async function waitForQuestionsRender(doc, timeoutMs = 6000) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
        try {
            const qs = getQuestionContainers(doc);
            if (qs.length > 0) return true;
        } catch {}
        await new Promise(r => setTimeout(r, 300));
    }
    return false;
}



let TYPR_MD5_LIB, FONT_TABLE_DATA;
try {
    TYPR_MD5_LIB = GM_getResourceText('typrMd5Lib');
    FONT_TABLE_DATA = GM_getResourceText('fontTableData');


    if (TYPR_MD5_LIB) {
        window.TYPR_MD5_LIB = TYPR_MD5_LIB;
    }
    if (FONT_TABLE_DATA) {
        window.FONT_TABLE_DATA = FONT_TABLE_DATA;
    }
} catch (e) {
    console.error('加载外部资源失败:', e);

    TYPR_MD5_LIB = '';
    FONT_TABLE_DATA = '{}';
}


function injectConsoleDecryptCode(doc, timeoutMs = 3000) {
    return new Promise((resolve) => {
        try {
            const consoleCode = `

if (!window.Typr || !window.md5) {
${TYPR_MD5_LIB || window.TYPR_MD5_LIB || ''}
}


if (!window.chaoXingFontTable) {
window.chaoXingFontTable = ${FONT_TABLE_DATA || window.FONT_TABLE_DATA || '{}'};
}


const decryptChaoXingFont = async () => {
const { Typr, md5, chaoXingFontTable: table } = window;


const base64ToUint8Array = (base64) => {
const data = atob(base64);
const buffer = new Uint8Array(data.length);
for (let i = 0; i < data.length; i++) {
  buffer[i] = data.charCodeAt(i);
}
return buffer;
};


const styleElements = [...document.querySelectorAll('style')];
const cxStyle = styleElements.find(el =>
el.textContent.includes('font-cxsecret')
);

if (!cxStyle) {
return;
}


const fontData = cxStyle.textContent.match(/base64,([\\w\\W]+?)'/)[1];
const parsedFont = Typr.parse(base64ToUint8Array(fontData))[0];


const charMap = {};
for (let charCode = 19968; charCode < 40870; charCode++) {
const glyph = Typr.U.codeToGlyph(parsedFont, charCode);
if (!glyph) continue;

const path = Typr.U.glyphToPath(parsedFont, glyph);
const pathHash = md5(JSON.stringify(path)).slice(24);
charMap[String.fromCharCode(charCode)] =
  String.fromCharCode(table[pathHash]);
}


document.querySelectorAll('.font-cxsecret').forEach(element => {
let htmlContent = element.innerHTML;
Object.entries(charMap).forEach(([encryptedChar, decryptedChar]) => {
  const regex = new RegExp(encryptedChar, 'g');
  htmlContent = htmlContent.replace(regex, decryptedChar);
});
element.innerHTML = htmlContent;
element.classList.remove('font-cxsecret');
});
};


decryptChaoXingFont().catch(console.error);
`;
            const beforeCnt = (() => { try { return doc.querySelectorAll('.font-cxsecret').length; } catch { return -1; } })();

            let script = doc.createElement('script');
            script.type = 'text/javascript';
            let blobUrl = '';
            try {
                const blob = new Blob([consoleCode], { type: 'text/javascript' });
                blobUrl = (doc.defaultView || window).URL.createObjectURL(blob);
                script.src = blobUrl;
            } catch {

                script.textContent = consoleCode;
            }
            (doc.head || doc.documentElement).appendChild(script);
            script.onload = () => { try { if (blobUrl) (doc.defaultView || window).URL.revokeObjectURL(blobUrl); } catch {} };

            const start = Date.now();
            const timer = setInterval(() => {
                try {
                    const cnt = doc.querySelectorAll('.font-cxsecret').length;
                    if (cnt === 0 || (beforeCnt >= 0 && cnt < beforeCnt)) { clearInterval(timer); resolve(); return; }
                } catch {}
                if (Date.now() - start > timeoutMs) { clearInterval(timer); resolve(); }
            }, 200);
        } catch { resolve(); }
    });
}


async function tryEnterQuizAndAnswer(contextDoc) {
    try {
        if (!isStudyingChapters) return false;
        if (isChapterQuizEnteringForCurrentSection()) return true;
        let targetDoc = null;
        let tabEl = null;

        forEachAllSameOriginDocs((doc) => {
            if (tabEl) return;
            const el = findChapterQuizTab(doc);
            if (el) { tabEl = el; targetDoc = doc; }
        });
        if (!tabEl || !targetDoc) return false;
        addLog('正在进入章节测验...', 'info');
        markChapterQuizEnteringForCurrentSection(12000);

        await new Promise((r) => {
            let pending = 0; let done = false;
            forEachAllSameOriginDocs((doc) => {
                pending++; injectConsoleDecryptCode(doc).finally(() => { if (--pending === 0 && !done) { done = true; r(); } });
            });
            if (pending === 0) r();
        });

        safeClick(tabEl);

        const qDoc = await waitForQuestionsRenderAny(4000);
        if (!isStudyingChapters) return false;
        if (!qDoc) {
            clearChapterQuizEnteringForCurrentSection();
            markChapterQuizHandledForCurrentSection();
            addLog('章节测验未检测到题目', 'warning');
            return false;
        }

        clearChapterQuizEnteringForCurrentSection();
        await injectConsoleDecryptCode(qDoc);

        if (!isStudyingChapters) return false;
        await autoAnswerInDocument(qDoc);
        addLog('章节测验已完成', 'success');
        markChapterQuizHandledForCurrentSection();
        return true;
    } catch (e) {
        clearChapterQuizEnteringForCurrentSection();
        addLog(`进入章节测验失败: ${e.message}`, 'error');
        return false;
    }
}


function hasActionableStudyContent(doc) {
    try {
        if (isNullPageDoc(doc)) return false;
        if (isQuizReviewDoc(doc)) return false;


        if (isQuizPageDoc(doc)) return true;
        if (doc.querySelector('#form1, .newTestCon, .TiMu, .singleQuesId, [id^="answertype"], .Zy_TItle, ul.Zy_ulTop')) return true;

        if (doc.querySelector('video, .video-js video')) return true;


        const docSelectors = [
            '.ans-attach-ct', '.reader', '.ppt', '.ppt-play', '.vjs-control', '.vjs-big-play-button'
        ];
        if (docSelectors.some(sel => !!doc.querySelector(sel))) return true;

        if (getQuestionContainers(doc).length > 0) return true;


        if (getInteractiveInputs(doc).length > 0) return true;


        const iframes = Array.from(doc.querySelectorAll('iframe'));
        if (iframes.some(f => {
            const src = (f.getAttribute('src') || '').toLowerCase();
            return src.includes('mooc-ans') || src.includes('document') || src.includes('ppt') || src.includes('video') || src.includes('knowledgeid');
        })) return true;
    } catch {}
    return false;
}


function hasUnansweredQuestions(doc) {
    try {
        if (isNullPageDoc(doc)) return false;
        if (isQuizReviewDoc(doc)) return false;

        const containers = getQuestionContainers(doc);
        for (const q of containers) {
            try { if (!isQuestionAnswered(q)) return true; } catch {}
        }


        const radios = getInteractiveInputs(doc).filter(el => el.tagName && el.tagName.toLowerCase() === 'input' && el.type === 'radio');
        if (radios.length > 0) {
            const groups = new Map();
            radios.forEach(r => {
                const k = r.name || `__radio_${Math.random()}`;
                if (!groups.has(k)) groups.set(k, []);
                groups.get(k).push(r);
            });
            for (const [, list] of groups) {
                if (!list.some(r => r.checked)) return true;
            }
        }


        const texts = getInteractiveInputs(doc).filter(el => {
            const tag = (el.tagName || '').toLowerCase();
            return tag === 'textarea' || (tag === 'input' && el.type === 'text') || (tag === 'div' && el.getAttribute('contenteditable') === 'true');
        });
        if (texts.length > 0) {
            if (texts.some(el => {
                if (el.tagName && el.tagName.toLowerCase() === 'div') return ((el.innerText || el.textContent || '').trim().length === 0);
                return ((el.value || '').trim().length === 0);
            })) return true;
        }


        if (doc.querySelector('[id^="answertype"], .TiMu, .singleQuesId, .Zy_TItle, ul.Zy_ulTop')) return !isQuizReviewDoc(doc);
    } catch {}
    return false;
}


function getDocPathname(doc) {
    try {
        return new URL(doc.location.href).pathname || '';
    } catch {}
    return '';
}

function getQueryParamFromUrl(url, key) {
    try {
        return new URL(String(url || ''), location.origin).searchParams.get(key) || '';
    } catch {}
    return '';
}

function buildSectionKeyFromUrl(url) {
    const chapterId = getQueryParamFromUrl(url, 'chapterId');
    const knowledgeId = getQueryParamFromUrl(url, 'knowledgeId') || getQueryParamFromUrl(url, 'knowledgeid');
    if (!chapterId && !knowledgeId) return '';
    return `chapter:${chapterId || ''}|knowledge:${knowledgeId || ''}`;
}

function getCurrentStudySectionKey() {
    const urls = [];
    try { urls.push(window.top.location.href); } catch {}
    try { urls.push(window.location.href); } catch {}
    forEachAllSameOriginDocs((doc) => {
        try { urls.push(doc.location.href); } catch {}
    });
    for (const url of urls) {
        const key = buildSectionKeyFromUrl(url);
        if (key) return key;
    }
    return '';
}

function markChapterQuizHandledForCurrentSection() {
    const key = currentStudySectionKey || getCurrentStudySectionKey();
    if (!key) return;
    chapterQuizHandledSectionKey = key;
    chapterQuizEnteringSectionKey = '';
    chapterQuizEnterRetryAt = 0;
}

function isChapterQuizHandledForCurrentSection() {
    const key = currentStudySectionKey || getCurrentStudySectionKey();
    if (!key) return false;
    return chapterQuizHandledSectionKey === key;
}

function markChapterQuizEnteringForCurrentSection(waitMs = 12000) {
    const key = currentStudySectionKey || getCurrentStudySectionKey();
    if (!key) return;
    chapterQuizEnteringSectionKey = key;
    chapterQuizEnterRetryAt = Date.now() + waitMs;
}

function clearChapterQuizEnteringForCurrentSection() {
    chapterQuizEnteringSectionKey = '';
    chapterQuizEnterRetryAt = 0;
}

function isChapterQuizEnteringForCurrentSection() {
    const key = currentStudySectionKey || getCurrentStudySectionKey();
    if (!key) return false;
    if (chapterQuizEnteringSectionKey !== key) return false;
    if (Date.now() >= chapterQuizEnterRetryAt) {
        clearChapterQuizEnteringForCurrentSection();
        return false;
    }
    return true;
}

function findNestedDoc(root, predicate, depth = 0) {
    if (!root || depth > 4) return null;
    try {
        if (predicate(root)) return root;
    } catch {}
    try {
        const iframes = Array.from(root.querySelectorAll('iframe'));
        for (const iframe of iframes) {
            try {
                const nextDoc = iframe.contentDocument || iframe.contentWindow?.document;
                const result = findNestedDoc(nextDoc, predicate, depth + 1);
                if (result) return result;
            } catch {}
        }
    } catch {}
    return null;
}

function handlePPTInDocument(doc) {
    try {
        const nextSelectors = ['.next', '.vc-next', '.reader-next', 'a[title="下一页"]', '.btn-next', '#next'];
        for (const sel of nextSelectors) {
            const btn = doc.querySelector(sel);
            if (btn && !btn.className.includes('disabled') && !btn.getAttribute('disabled')) {
                if (safeClick(btn)) { return true; }
            }
        }
        return false;
    } catch { return false; }
}

var arrayEchelon = [];
var completedJobCache = new Set();
var studyPageDefaults = null;
var studyPageTasks = null;
var dealEvent = new Event("redeal", { bubbles: false, cancelable: false });
var testDom = null;
var ifTest = 'take';
var testType = 'submit';
var taskInterval = 6000;
var isMainInstance = false;
var autoSkipDone = false;
var progressMonitor = null;

function getReaderMissionApiPaths(mission) {
    const type = String((mission && mission.type) || '').toLowerCase();
    if (type === 'ppt' || type === 'pdf' || type === 'reader') {
        return ['/ananas/job/document', '/ananas/job/readv2', '/ananas/job'];
    }
    return ['/ananas/job/document'];
}

async function handleQuizTest(doc) {
    try {
        if (!doc) return;
        await injectConsoleDecryptCode(doc);
        if (isQuizEffectivelyCompletedDoc(doc)) {
            addLog('章节测验已处于完成状态', 'success');
            return;
        }
        const handled = await autoAnswerQuizInDocument(doc);
        if (handled) {
            addLog('章节测验已完成', 'success');
        }
    } catch (e) {
        addLog(`章节答题出错: ${e.message}`, 'error');
    }
}


async function autoAnswerInDocument(rootDoc) {
    try {
        if (!isStudyingChapters) return false;

        if (isQuizPageDoc(rootDoc)) {
            if (!isStudyingChapters) return false;
            const ok = await autoAnswerQuizInDocument(rootDoc);
            if (ok) return true;
        }

        const questions = getQuestionContainers(rootDoc);
        if (questions.length === 0) return false;
        addLog(`章节内发现 ${questions.length} 个题目，自动作答...`, 'info');
        for (let q of questions) {
            if (!isStudyingChapters) return false;
            const info = getQuestionInfo(q);
            if (!info || !info.question) continue;
            const ans = applyAnswerByAccuracy(info, await getAnswer(info));
            if (ans) {
                const infoResolved = inferQuestionType(q, info, null);
                await fillAnswer(ans, q, infoResolved);
                await new Promise(r => setTimeout(r, 800));
            }
        }
        return true;
    } catch (e) { addLog(`章节答题出错: ${e.message}`, 'error'); return false; }
}


function isStudyPage() { return /mycourse\/studentstudy|mooc2-ans|knowledgeId|chapterId/.test(location.href); }

function isLikelyTaskPage() {
    if (isStudyPage()) return true;
    try {
        const href = location.href || '';
        if (isMooc1WorkPage(href)) return true;
        if (/\/mooc-ans\/mooc2\/work\/dowork/i.test(href)) return true;
        if (/\/(?:work|exam|quiz|paper|anandoes|job|task|test)/i.test(href)) return true;
        if (/[?&](?:workId|examId|taskId|jobId|testId)=/i.test(href)) return true;
    } catch {}
    return false;
}


function hasStudyContentDeep() {
    let found = false;
    const tryDoc = (doc) => {
        try {
            if (doc.querySelector('video, .video-js, .ans-attach-ct, .reader, .ppt, .ppt-play, .catalog, .vjs-play-control')) { found = true; return; }
            if (getQuestionContainers(doc).length > 0) { found = true; return; }
        } catch {}
    };
    forEachSameOriginFrame(tryDoc);
    return found;
}



let currentPlaybackSpeed = 1.0;
const PLAYBACK_SPEED_KEY = 'cx_playback_speed';


try {
    const savedSpeed = localStorage.getItem(PLAYBACK_SPEED_KEY);
    if (savedSpeed) {
        currentPlaybackSpeed = parseFloat(savedSpeed);
    }
} catch {}


function updateSpeedButtonsState() {
    const speedButtons = document.querySelectorAll('.speed-button');
    speedButtons.forEach(btn => {
        btn.classList.remove('speed-active');
    });

    const activeButton = document.getElementById(`speed-${currentPlaybackSpeed}x`);
    if (activeButton) {
        activeButton.classList.add('speed-active');
    }
}


function setVideoPlaybackSpeed(speed) {
    currentPlaybackSpeed = speed;
    try {
        localStorage.setItem(PLAYBACK_SPEED_KEY, speed.toString());
    } catch {}

    updateSpeedButtonsState();


    forEachSameOriginFrame((doc) => {
        try {
            const videos = doc.querySelectorAll('video, .video-js video');
            videos.forEach(v => {
                if (!Number.isNaN(v.playbackRate)) v.playbackRate = speed;
            });
        } catch {}
    });

    addLog(`视频播放速度已设置为 ${speed}×`, 'success');
}

function updateStudyButtons(running) {
    const startBtn = document.getElementById('start-study');
    const pauseBtn = document.getElementById('pause-study');
    const speedControls = document.getElementById('playback-speed-controls');

    if (!startBtn || !pauseBtn) return;

    if (running) {
        startBtn.style.display = 'none';
        pauseBtn.style.display = 'flex';
        if (speedControls) speedControls.style.display = 'flex';
    } else {
        startBtn.style.display = 'flex';
        pauseBtn.style.display = 'none';
        if (speedControls) speedControls.style.display = 'none';
    }
}

function initAllInDoc(targetDoc) {
    if (!isStudyingChapters) return;
    autoSkipDone = false;
    isMainInstance = true;
    addLog('正在加载当前页面的任务...', 'info');

    var rawPayload = extractStudyPayloadFromPage(targetDoc);
    if (rawPayload && rawPayload.defaults) {
        studyPageDefaults = rawPayload.defaults;
    }
    if (rawPayload && Array.isArray(rawPayload.attachments)) {
        studyPageTasks = rawPayload.attachments;
    }

    var arrayAns = targetDoc.querySelectorAll(".ans-attach-ct");
    if (arrayAns.length === 0) {
        arrayAns = targetDoc.querySelectorAll(".ans-job-ct");
    }
    if (arrayAns.length === 0) {
        arrayAns = targetDoc.querySelectorAll(".chapter-item");
    }
    if (arrayAns.length === 0) {
        arrayAns = targetDoc.querySelectorAll('[class*="ans"], [class*="task"], [class*="chapter"]');
    }

    addLog(`当前页面任务数量为: ${arrayAns.length}`, 'info');

    var filteredArrayAns = targetDoc.querySelectorAll('.ans-attach-ct:not(.ans-job-finished), .ans-job-ct:not(.ans-job-finished)');

    var taskCount = filteredArrayAns.length;
    if (taskCount > 0) {
        try {
            var arrayType = getIframesType(filteredArrayAns);
            var arrayDocument = getAllIframesDocument(filteredArrayAns);
            arrayEchelon = distributeAns(arrayType, arrayDocument);
            if (completedJobCache.size > 0) {
                var before = arrayEchelon.length;
                arrayEchelon = arrayEchelon.filter(function(item) {
                    if (!item.dataStr) return true;
                    try {
                        var d = JSON.parse(item.dataStr);
                        var jobid = d.jobid || (d.property && d.property.jobid) || '';
                        return !completedJobCache.has(jobid);
                    } catch(e) { return true; }
                });
                if (arrayEchelon.length < before) {
                    addLog('已过滤 ' + (before - arrayEchelon.length) + ' 个缓存中已完成的任务', 'info');
                }
            }

            startProgressMonitor();
            document.dispatchEvent(dealEvent);
        } catch (error) {
            addLog('初始化过程中发生错误: ' + error, 'error');
        }
    } else {
        addLog('当前页面没有可处理的任务，等待确认', 'info');
        var retryKey = 'cx_retry_' + (targetDoc.location ? targetDoc.location.href : '');
        if (!targetDoc[retryKey]) {
            targetDoc[retryKey] = true;
            setTimeout(function() {
                targetDoc[retryKey] = false;
                var retryTasks = targetDoc.querySelectorAll('.ans-attach-ct:not(.ans-job-finished), .ans-job-ct:not(.ans-job-finished)');
                if (retryTasks.length > 0) {
                    initAllInDoc(targetDoc);
                    return;
                }
                addLog('确认无待处理任务，跳过章节', 'info');
                scheduleSkipChapter(3000);
            }, 4000);
        }
    }
}

var studyObserver = null;
var lastChapterNavTs = 0;
var lastLoadingLogTs = 0;
var processingBatch = false;
var isSkippingChapter = false;
var pendingSkipTimeoutId = null;

var initRetryCount = 0;
var blankSectionChecks = 0;
var lastBlankSectionUrl = '';

function startStudyChapters(options) {
    options = options || {};
    const fromBridge = !!options.fromBridge;
    if (isStudyingChapters) {
        if (!fromBridge) addLog('刷章节已在运行', 'info');
        return;
    }
    isStudyingChapters = true;
    studyBridgeDelegated = false;
    studyBridgeAckLogged = false;
    studyBridgeAckAt = 0;
    if (!fromBridge) studyBridgeWorker = false;
    setPanelFixedHeight(360);
    updateStudyButtons(true);
    addLog(fromBridge ? '子框架开始刷章节...' : '正在初始化中', 'info');
    initRetryCount = 0;

    setTimeout(function() {
        if (!isStudyingChapters) return;
        if (!fromBridge) addLog('开始刷章节...', 'success');

    function checkAndInit(cardsDoc) {
        if (!cardsDoc) return false;
        if (processingBatch) return false;
        if (Date.now() - lastChapterNavTs < 5000) { if (Date.now() - lastLoadingLogTs > 8000) { lastLoadingLogTs = Date.now(); addLog('页面内容加载中，请稍等', 'info'); } return false; }

        var unfinished = cardsDoc.querySelectorAll('.ans-attach-ct:not(.ans-job-finished), .ans-job-ct:not(.ans-job-finished)');
        if (unfinished.length === 0) {
            var anyExists = cardsDoc.querySelectorAll('.ans-attach-ct, .ans-job-ct, .chapter-item').length;
            if (anyExists > 0) {
                blankSectionChecks = 0;
                lastBlankSectionUrl = '';
                addLog('检测到章节任务均已完成，准备跳转', 'info');
                scheduleSkipChapter(2000);
                return false;
            }

            var currentUrl = (cardsDoc.location ? cardsDoc.location.href : '') || location.href;
            if (currentUrl !== lastBlankSectionUrl) {
                blankSectionChecks = 0;
                lastBlankSectionUrl = currentUrl;
            }
            blankSectionChecks++;
            if (blankSectionChecks >= 2) {
                blankSectionChecks = 0;
                addLog('检测到空白小节，自动跳过', 'info');
                scheduleSkipChapter(500);
            } else {
                addLog('检测到空白小节，等待确认', 'info');
            }
            return false;
        }

        blankSectionChecks = 0;
        lastBlankSectionUrl = '';
        processingBatch = true;
        addLog('发现 ' + unfinished.length + ' 个待处理任务', 'info');
        initAllInDoc(cardsDoc);
        return true;
    }

    function setupObserver(cardsDoc) {
        if (!cardsDoc) return;
        try { if (studyObserver) studyObserver.disconnect(); } catch(e) {}
        var target = cardsDoc.querySelector('.wrap, .ans-cc, #coursetest, [class*="catalog"]') || cardsDoc.body || cardsDoc.documentElement;
        if (!target) return;
        try {
            studyObserver = new MutationObserver(function() {
                if (!isStudyingChapters || processingBatch) return;
                if (Date.now() - lastChapterNavTs < 5000) { if (Date.now() - lastLoadingLogTs > 8000) { lastLoadingLogTs = Date.now(); addLog('页面内容加载中，请稍等', 'info'); } return; }
                var cd = findCardsDoc();
                if (!cd) return;
                var freshTasks = cd.querySelectorAll('.ans-attach-ct:not(.ans-job-finished), .ans-job-ct:not(.ans-job-finished)');
                if (freshTasks.length > 0 && arrayEchelon.length === 0) {
                    addLog('检测到章节内容变化，重新初始化任务', 'info');
                    checkAndInit(cd);
                }
            });
            studyObserver.observe(target, { childList: true, subtree: true });
        } catch(e) {}
    }

    function tryDelegateToCardsFrame(reason) {
        studyBridgeDelegated = true;
        broadcastBridge({ action: 'start-study' });
        if (reason) addLog(reason, 'info');
    }

    var initialCardsDoc = findCardsDoc();
    if (initialCardsDoc) {
        addLog('正在检测任务', 'info');
        setupObserver(initialCardsDoc);
        checkAndInit(initialCardsDoc);
    } else {
        var hints = collectCardsIframeHints();
        var hasCross = hints.some(function(h) { return !h.accessible; });
        if (hasCross) {
            tryDelegateToCardsFrame('检测到跨域学习内容框架，正在桥接启动...');
        } else if (fromBridge) {
            addLog('正在定位学习页面...', 'info');
        } else {
            tryDelegateToCardsFrame('正在定位学习页面，并尝试桥接子框架...');
        }
    }

    if (studyIntervalId) clearInterval(studyIntervalId);
    studyIntervalId = setInterval(function() {
        if (!isStudyingChapters) {
            clearInterval(studyIntervalId);
            studyIntervalId = null;
            return;
        }
        if (processingBatch) return;
        if (Date.now() - lastChapterNavTs < 5000) { if (Date.now() - lastLoadingLogTs > 8000) { lastLoadingLogTs = Date.now(); addLog('页面内容加载中，请稍等', 'info'); } return; }

        if (arrayEchelon.length > 0 && isMainInstance) {
            return;
        }

        var cardsDoc = findCardsDoc();
        if (!cardsDoc) {
            initRetryCount++;
            if (studyBridgeDelegated) {
                if (Date.now() - studyBridgeAckAt > 8000) {
                    broadcastBridge({ action: 'start-study' });
                }
                if (initRetryCount === 3) {
                    addLog(studyBridgeAckAt ? '桥接已建立，等待子框架回报任务...' : '正在等待跨域学习页响应...', 'info');
                }
                if (initRetryCount % 10 === 0 && !studyBridgeAckAt) {
                    addLog('仍未桥接到学习页，请确认已打开课程章节且脚本在全部框架生效', 'warning');
                }
                return;
            }
            if (!fromBridge && initRetryCount === 2) {
                tryDelegateToCardsFrame('本页未找到任务卡片，尝试桥接子框架...');
            }
            if (initRetryCount === 3) {
                addLog('正在等待学习页面加载完成...', 'info');
            }
            if (initRetryCount % 10 === 0) {
                var hintCount = collectCardsIframeHints().length;
                if (hintCount > 0) {
                    addLog('检测到 knowledge/cards 框架但无法直接读取，正在重试桥接', 'warning');
                    tryDelegateToCardsFrame('');
                } else {
                    addLog('仍在等待学习页面，请确认在课程章节页面中', 'warning');
                }
            }
            return;
        }

        initRetryCount = 0;
        studyBridgeDelegated = false;
        setupObserver(cardsDoc);
        checkAndInit(cardsDoc);
    }, 3000);
    }, 3000);
}

function stopStudyChapters() {
    if (!isStudyingChapters) return;
    const wasDelegator = studyBridgeDelegated && !studyBridgeWorker;
    isStudyingChapters = false;
    isMainInstance = false;
    processingBatch = false;
    isSkippingChapter = false;
    if (wasDelegator) {
        broadcastBridge({ action: 'stop-study' });
    }
    studyBridgeDelegated = false;
    studyBridgeWorker = false;
    studyBridgeAckAt = 0;
    studyBridgeAckLogged = false;
    if (pendingSkipTimeoutId) { clearTimeout(pendingSkipTimeoutId); pendingSkipTimeoutId = null; }
    autoSkipDone = false;
    arrayEchelon = [];
    completedJobCache.clear();
    studyPageDefaults = null;
    studyPageTasks = null;
    setPanelFixedHeight(320);
    if (studyIntervalId) { clearInterval(studyIntervalId); studyIntervalId = null; }
    try { if (studyObserver) { studyObserver.disconnect(); studyObserver = null; } } catch(e) {}

    forEachSameOriginFrame((doc) => {
        try {
            doc.querySelectorAll('video, .video-js video').forEach(v => {
                try { v.pause(); } catch {}
            });
        } catch {}
    });
    updateStudyButtons(false);
    addLog('已暂停刷章节', 'info');
}

function getIframesType(arrayAns) {
    return Array.from(arrayAns).map(function(ans) {
        const iframe = ans.querySelector("iframe");
        const jsonStr = iframe ? iframe.getAttribute("data") : null;
        let type = null;

        if (!jsonStr) {
            const src = iframe ? iframe.getAttribute("src") : null;
            if (src) {
                if (src.includes('work') || src.includes('exam') || src.includes('test') || src.includes('quiz') || src.includes('homework')) {
                    type = "workA";
                } else if (src.includes('video') || src.includes('.mp4')) {
                    type = ".mp4";
                } else if (src.includes('.pdf') || src.includes('.ppt')) {
                    type = ".pdf";
                }
            }
        } else {
            try {
                const json = JSON.parse(jsonStr);
                if (json && json.type) {
                    type = json.type;
                } else if (json && json.worktype) {
                    type = json.worktype;
                } else if (json && json.resourceType) {
                    type = json.resourceType;
                }
            } catch (error) {}
        }

        if (!type) {
            const className = ans.className || '';
            if (className.includes('work') || className.includes('exam') || className.includes('test')) {
                type = "workA";
            }
        }
        return type;
    }).filter(function(type) { return type !== null; });
}

function getAllIframesDocument(arrayAns) {
    return Array.from(arrayAns).map(function(ans) {
        var iframe = ans.querySelector('iframe');
        var idoc = iframe ? (iframe.contentWindow ? iframe.contentWindow.document : null) : null;
        var dataStr = iframe ? iframe.getAttribute('data') : null;
        return { doc: idoc, dataStr: dataStr };
    }).filter(function(item) { return item !== undefined && item !== null; });
}

const handlerMap = {
    ".mp4": videoHandler,
    ".wmv": videoHandler,
    ".avi": videoHandler,
    ".mkv": videoHandler,
    ".flv": videoHandler,
    ".mov": videoHandler,
    ".doc": pptxHandler,
    ".docx": pptxHandler,
    ".pptx": pptxHandler,
    ".pdf": pptxHandler,
    ".ppt": pptxHandler,
    ".mp3": audioHandler,
    ".wav": audioHandler,
    "workA": testHandler,
    "workB": testHandler,
    "workC": testHandler,
    "workD": testHandler,
    "homework": testHandler,
    "exam": testHandler,
    "test": testHandler,
    "quiz": testHandler
};

function distributeAns(arrayType, arrayItems) {
    return arrayType.map(function(type, index) {
        var handler = handlerMap[type] || ignoreAns;
        return { document: arrayItems[index].doc, handler: handler, type: type, dataStr: arrayItems[index].dataStr };
    });
}

function dealSingleAns(singleAns) {
    if (!isStudyingChapters) { processingBatch = false; return; }
    if (singleAns && singleAns.handler && typeof singleAns.handler === 'function') {
        singleAns.handler(singleAns);
    } else {
        document.dispatchEvent(dealEvent);
    }
}

function dealAnsEchelon(echelonArray) {
    if (!isStudyingChapters) { processingBatch = false; return; }
    var remainingTasks = echelonArray.length;
    if (remainingTasks === 0) {
        stopProgressMonitor();
        processingBatch = false;
        addLog('该章节任务已处理完成，即将跳转下一章节', 'success');
        scheduleSkipChapter(3000);
        return;
    }
    processingBatch = true;
    var nextTask = echelonArray.shift();
    try {
        dealSingleAns(nextTask);
    } catch (error) {
        addLog('处理任务时发生错误，继续处理下一个', 'error');
        dealAnsEchelon(echelonArray);
    }
}

function testHandler(entry) {
    var idocument = entry.document;
    addLog("处理章节测试任务中...", 'info');

    if (ifTest == 'skip') {
        setTimeout(function() {
            addLog("根据配置选项，跳过章节测试", 'info');
            document.dispatchEvent(dealEvent);
        }, 1000);
        return;
    }

    var retryCount = 0;
    var maxRetries = 10;

    function tryFindQuestions() {
        try {
            var foundDoc = null;
            var foundQuestions = null;

            // 策略1: 在嵌套 iframe 中查找 form > .singleQuesId
            var iframe = idocument.querySelector("iframe");
            if (iframe) {
                try {
                    var sDocument = iframe.contentWindow ? iframe.contentWindow.document : null;
                    if (sDocument) {
                        var form = sDocument.querySelector("form");
                        if (form) {
                            foundQuestions = form.querySelectorAll('.singleQuesId');
                            if (foundQuestions.length > 0) foundDoc = sDocument;
                        }
                    }
                } catch(e) {}
            }

            // 策略2: 直接在 idocument 中查找题目
            if (!foundDoc || foundQuestions.length === 0) {
                var qContainers = getQuestionContainers(idocument);
                if (qContainers.length > 0) {
                    addLog('在页面中直接找到章节测验内容', 'info');
                    handleQuizTest(idocument).then(function() {
                        addLog('章节测验答题完成', 'success');
                        submitQuizAndContinue(idocument);
                    }).catch(function(e) {
                        addLog('答题失败: ' + e.message, 'error');
                        setTimeout(function() { document.dispatchEvent(dealEvent); }, 2000);
                    });
                    return;
                }
            }

            if (foundDoc && foundQuestions && foundQuestions.length > 0) {
                addLog('找到 ' + foundQuestions.length + ' 道章节测试题，开始答题', 'info');
                handleQuizTest(foundDoc).then(function() {
                    addLog('章节测试答题完成', 'success');
                    submitQuizAndContinue(foundDoc);
                }).catch(function(e) {
                    addLog('答题失败: ' + e.message, 'error');
                    setTimeout(function() { document.dispatchEvent(dealEvent); }, 2000);
                });
                return;
            }

            // 策略3: 查找章节测验标签页（未作为任务点列出的测验）
            if (retryCount >= 3) {
                tryEnterQuizAndAnswer(document).then(function(handled) {
                    if (handled) {
                        addLog('章节测验标签页答题完成', 'success');
                        setTimeout(function() { document.dispatchEvent(dealEvent); }, 2000);
                    } else {
                        retryCount++;
                        if (retryCount < maxRetries) {
                            addLog("等待章节测验加载 (" + retryCount + "/" + maxRetries + ")", 'info');
                            setTimeout(tryFindQuestions, 2500);
                        } else {
                            addLog("无法找到章节测验内容，跳过", 'warning');
                            setTimeout(function() { document.dispatchEvent(dealEvent); }, 1000);
                        }
                    }
                });
                return;
            }

            retryCount++;
            if (retryCount < maxRetries) {
                addLog("等待章节测验加载 (" + retryCount + "/" + maxRetries + ")", 'info');
                setTimeout(tryFindQuestions, 2500);
            } else {
                addLog("无法找到章节测验内容，跳过", 'warning');
                setTimeout(function() { document.dispatchEvent(dealEvent); }, 1000);
            }
        } catch(e) {
            retryCount++;
            if (retryCount < maxRetries) {
                addLog("等待章节测验加载 (" + retryCount + "/" + maxRetries + ")", 'info');
                setTimeout(tryFindQuestions, 2500);
            } else {
                addLog("无法找到章节测验内容，跳过", 'warning');
                setTimeout(function() { document.dispatchEvent(dealEvent); }, 1000);
            }
        }
    }

    function submitQuizAndContinue(doc) {
        var btnDoc = doc.querySelector(".ZY_sub");
        if (!btnDoc) btnDoc = doc;
        var submit_btn = btnDoc.querySelector('.btnSubmit') || doc.querySelector('.btnSubmit');
        var save_btn = btnDoc.querySelector('.btnSave') || doc.querySelector('.btnSave');
        if (submit_btn) {
            submit_btn.click();
            addLog('章节测试答案已提交', 'success');
        } else if (save_btn) {
            save_btn.click();
            addLog('章节测试答案已保存', 'info');
        } else {
            addLog('未找到提交/保存按钮', 'warning');
        }
        setTimeout(function() { document.dispatchEvent(dealEvent); }, 3000);
    }

    tryFindQuestions();
}

function audioHandler(entry) {
    var idocument = entry.document;
    addLog("处理音频任务中...", 'info');
    var retries = 0;
    var maxRetries = 8;
    function tryFindAudio() {
        try {
            const audio = idocument.querySelector("audio");
            const audioPlayButton = idocument.querySelector(".vjs-play-control.vjs-control.vjs-button, .vjs-big-play-button");
            if (!audio) {
                retries++;
                if (retries < maxRetries) {
                    setTimeout(tryFindAudio, 2000);
                } else {
                    addLog("没有找到音频元素，跳过", 'warning');
                    setTimeout(function() { document.dispatchEvent(dealEvent); }, 1000);
                }
                return;
            }
            if (audioPlayButton) audioPlayButton.click();
            audio.addEventListener("ended", function() {
                addLog("音频任务已完成", 'success');
                setTimeout(function() { document.dispatchEvent(dealEvent); }, 500);
            }, { once: true });
            audio.addEventListener("pause", function() { if (audioPlayButton) audioPlayButton.click(); });
        } catch(e) {
            retries++;
            if (retries < maxRetries) {
                setTimeout(tryFindAudio, 2000);
            } else {
                addLog('音频处理出错: ' + e.message, 'error');
                setTimeout(function() { document.dispatchEvent(dealEvent); }, 2000);
            }
        }
    }
    tryFindAudio();
}

function getUrlParam(name) {
    var searchStr = '';
    try { searchStr = window.top.location.search; } catch(e) { searchStr = location.search; }
    var match = searchStr.match(new RegExp('[?&]' + name + '=([^&]*)'));
    return match ? decodeURIComponent(match[1]) : '';
}

function extractStudyPayloadFromPage(pageDoc) {
    if (!pageDoc || !pageDoc.scripts) return null;
    var scripts = Array.from(pageDoc.scripts);
    for (var i = 0; i < scripts.length; i++) {
        var content = String(scripts[i].textContent || '');
        if (!content.includes('mArg') || !content.includes('attachments')) continue;
        var match = content.match(/try\s*\{\s*mArg\s*=\s*([\s\S]*?)\s*;\s*\}\s*catch/);
        if (!match || !match[1]) continue;
        var raw = match[1].trim();
        if (!raw || raw === '""' || raw === '$mArg') continue;
        try {
            return JSON.parse(raw);
        } catch(e) {}
    }
    return null;
}

async function callDocApi(path, jobid, jtoken) {
    var courseid = (studyPageDefaults && (studyPageDefaults.courseId || studyPageDefaults.courseid)) || getUrlParam('courseId');
    var clazzid = (studyPageDefaults && (studyPageDefaults.clazzId || studyPageDefaults.clazzid)) || getUrlParam('clazzId');
    var knowledgeid = (studyPageDefaults && (studyPageDefaults.knowledgeId || studyPageDefaults.knowledgeid)) || getUrlParam('knowledgeId');
    var url = new URL(path, location.origin);
    if (jobid) url.searchParams.set('jobid', jobid);
    if (knowledgeid) url.searchParams.set('knowledgeid', knowledgeid);
    if (courseid) url.searchParams.set('courseid', courseid);
    if (clazzid) url.searchParams.set('clazzid', clazzid);
    if (jtoken) url.searchParams.set('jtoken', jtoken);
    url.searchParams.set('_dc', String(Date.now()));
    try {
        var response = await fetch(url.toString(), { credentials: 'include' });
        return response.ok;
    } catch(e) {
        return false;
    }
}

function pptxHandler(entry) {
    var idocument = entry.document;
    addLog("处理 PPT/PDF 任务中...", 'info');
    var retries = 0;
    var maxRetries = 6;

    function markTaskDomFinished(jobid) {
        completedJobCache.add(jobid);
        setTimeout(function() { completedJobCache.delete(jobid); }, 120000);
        try {
            var cd = null;
            forEachSameOriginFrame(function(doc) {
                if (cd) return;
                try { if (doc.location.pathname.includes('/knowledge/cards')) cd = doc; } catch(e) {}
            });
            if (!cd) return;
            var attachCts = cd.querySelectorAll('.ans-attach-ct');
            for (var i = 0; i < attachCts.length; i++) {
                var iframe = attachCts[i].querySelector('iframe');
                if (!iframe) continue;
                var dataStr = iframe.getAttribute('data');
                if (!dataStr) continue;
                try {
                    var d = JSON.parse(dataStr);
                    var dj = d.jobid || (d.property && d.property.jobid) || '';
                    if (dj === jobid) {
                        attachCts[i].classList.add('ans-job-finished');
                        break;
                    }
                } catch(e) {}
            }
        } catch(e) {}
    }

    function tryApiThenDoc() {
        var taskData = null;
        if (entry.dataStr) {
            try { taskData = JSON.parse(entry.dataStr); } catch(e) {}
        }

        if (taskData && (taskData.jobid || (taskData.property && taskData.property.jobid))) {
            var jobid = taskData.jobid || (taskData.property && taskData.property.jobid);
            if (completedJobCache.has(jobid)) {
                addLog('该文档任务已完成（缓存中），跳过', 'info');
                setTimeout(function() { document.dispatchEvent(dealEvent); }, 500);
                return;
            }
            var jtoken = taskData.jtoken || '';
            if (!jtoken && studyPageTasks) {
                for (var t = 0; t < studyPageTasks.length; t++) {
                    var pt = studyPageTasks[t];
                    var ptJobid = (pt && pt.property && pt.property.jobid) || (pt && pt.jobid) || '';
                    if (ptJobid === jobid) {
                        jtoken = pt.jtoken || '';
                        break;
                    }
                }
            }
            var apiPaths = getReaderMissionApiPaths({ type: entry.type });

            addLog('正在阅读', 'info');
            tryApiRecursive(apiPaths, 0, jobid, jtoken);
        } else {
            addLog('未获取到任务数据，直接翻页处理', 'info');
            fallbackToPageTurning();
        }
    }

    function tryApiRecursive(paths, index, jobid, jtoken) {
        if (index >= paths.length) {
            addLog('API回调全部失败，转为翻页处理', 'warning');
            fallbackToPageTurning();
            return;
        }
        callDocApi(paths[index], jobid, jtoken).then(function(success) {
            if (success) {
                markTaskDomFinished(jobid);
                addLog('文档任务已完成 (' + paths[index] + ')', 'success');
                setTimeout(function() { document.dispatchEvent(dealEvent); }, 1500);
            } else {
                addLog('任务失败，尝试下一个', 'info');
                tryApiRecursive(paths, index + 1, jobid, jtoken);
            }
        });
    }

    function fallbackToPageTurning() {
        try {
            var handled = handlePPTInDocument(idocument);
            if (!handled) {
                var hasReader = idocument.querySelector('.reader, .ppt, .ppt-play, .reader-box, .reader_container, .np-viewer, .file-reader, .slide-content, .swiper-slide');
                if (!hasReader) {
                    retries++;
                    if (retries < maxRetries) {
                        setTimeout(tryApiThenDoc, 2000);
                    } else {
                        addLog('未找到文档阅读器，跳过', 'warning');
                        setTimeout(function() { document.dispatchEvent(dealEvent); }, 1000);
                    }
                    return;
                }
            }
            setTimeout(function() { document.dispatchEvent(dealEvent); }, 2000);
        } catch(e) {
            retries++;
            if (retries < maxRetries) {
                setTimeout(tryApiThenDoc, 2000);
            } else {
                addLog('文档处理出错: ' + e.message, 'error');
                setTimeout(function() { document.dispatchEvent(dealEvent); }, 2000);
            }
        }
    }

    tryApiThenDoc();
}

function ignoreAns(entry) {
    var idocument = entry.document;
    addLog('忽略未知任务类型', 'info');
    setTimeout(function() { document.dispatchEvent(dealEvent); }, 2000);
}

function removeNewlines(str) {
    return str.replace(/\n/g, '');
}

function extractText(str) {
    var match = str.match(/【(.*?)】/);
    return match ? match[1] : null;
}

function getTrueStatusPercentage(arr) {
    var trueCount = arr.filter(function(item) { return item.status === true; }).length;
    return (trueCount / arr.length) * 100;
}

function formatTime(seconds) {
    var m = Math.floor(seconds / 60);
    var s = Math.floor(seconds % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
}

function startProgressMonitor() {
    if (progressMonitor) return;

    progressMonitor = setInterval(function() {
        var anyDone = false;
        forEachSameOriginFrame(function(doc) {
            if (anyDone) return;
            try {
                var at = doc.querySelectorAll('.ans-attach-ct, .ans-job-ct, .chapter-item');
                var dt = doc.querySelectorAll('.ans-attach-ct.ans-job-finished, .ans-job-ct.ans-job-finished');
                if (at.length > 0) {
                    var taskPct = ((dt.length / at.length) * 100).toFixed(0);
                    if (dt.length === at.length && !autoSkipDone) {
                        autoSkipDone = true;
                        addLog('[进度] 当前章节所有任务已全部完成，准备自动跳转下一章', 'info');
                        stopProgressMonitor();
                        scheduleSkipChapter(3000);
                    }
                    anyDone = true;
                }
            } catch(e) {}
        });
    }, 30000);
}

function stopProgressMonitor() {
    if (progressMonitor) {
        clearInterval(progressMonitor);
        progressMonitor = null;
    }
}

document.addEventListener("redeal", function() {
    if (!isMainInstance || !isStudyingChapters) return;
    setTimeout(function() { dealAnsEchelon(arrayEchelon); }, 1500);
});


const LOG_MAX_ITEMS = 120;

function updateAnswerLogGradients(logContainer) {
    const wrap = logContainer?.closest('.cx-log-list-container');
    if (!wrap) return;
    const topG = wrap.querySelector('.cx-log-top-gradient');
    const bottomG = wrap.querySelector('.cx-log-bottom-gradient');
    if (!topG || !bottomG) return;
    const { scrollTop, scrollHeight, clientHeight } = logContainer;
    topG.style.opacity = String(Math.min(scrollTop / 50, 1));
    const bottomDistance = scrollHeight - (scrollTop + clientHeight);
    bottomG.style.opacity = scrollHeight <= clientHeight ? '0' : String(Math.min(bottomDistance / 50, 1));
}

function initAnswerLogList() {
    const logContainer = document.getElementById('answer-log');
    if (!logContainer || logContainer.dataset.cxLogInit === '1') return;
    logContainer.dataset.cxLogInit = '1';

    logContainer.addEventListener('scroll', () => updateAnswerLogGradients(logContainer), { passive: true });

    logContainer.addEventListener('click', (e) => {
        const item = e.target.closest('.log-item');
        if (!item || !logContainer.contains(item)) return;
        logContainer.querySelectorAll('.log-item.selected').forEach((el) => el.classList.remove('selected'));
        item.classList.add('selected');
    });

    updateAnswerLogGradients(logContainer);
}

function appendLogLocal(message, type = 'info') {
    try {
        const logContainer = document.getElementById('answer-log');
        if (!logContainer) return false;
        initAnswerLogList();

        const text = String(message || '')
            .replace(/\s+/g, ' ')
            .slice(0, 5000);

        const normType = type === 'warn' ? 'warning' : type;
        const logItem = document.createElement('div');
        logItem.className = `log-item ${normType}`;
        logItem.dataset.index = String(logContainer.querySelectorAll('.log-item').length);

        const iconEl = document.createElement('span');
        iconEl.className = 'item-icon';
        iconEl.innerHTML = cxIcon(cxLogIconName(normType), { size: 12 });

        const bodyEl = document.createElement('div');
        bodyEl.className = 'item-body';

        const timeEl = document.createElement('span');
        timeEl.className = 'item-time';
        timeEl.textContent = new Date().toLocaleTimeString();

        const textEl = document.createElement('p');
        textEl.className = 'item-text';
        textEl.textContent = text;

        bodyEl.appendChild(timeEl);
        bodyEl.appendChild(textEl);
        logItem.appendChild(iconEl);
        logItem.appendChild(bodyEl);
        logContainer.appendChild(logItem);

        logContainer.querySelectorAll('.log-item.selected').forEach((el) => el.classList.remove('selected'));
        logItem.classList.add('selected');

        const items = logContainer.querySelectorAll('.log-item');
        if (items.length > LOG_MAX_ITEMS) {
            const removeCount = items.length - LOG_MAX_ITEMS;
            for (let i = 0; i < removeCount; i++) {
                const n = logContainer.firstElementChild;
                if (n) logContainer.removeChild(n);
            }
        }

        logContainer.scrollTop = logContainer.scrollHeight;
        updateAnswerLogGradients(logContainer);
        return true;
    } catch {
        return false;
    }
}

function addLog(message, type = 'info') {
    try { if (typeof unsafeWindow !== 'undefined') unsafeWindow.__cxPanelLog = addLog; } catch {}
    try {
        if (appendLogLocal(message, type)) return;
        if (studyBridgeWorker || !document.getElementById('answer-helper-panel')) {
            broadcastBridge({ action: 'log', message: message, logType: type });
        }
    } catch {}
}


async function updateAiStatusBadge() {
    try {
        const el = document.getElementById('cx_ai_status_badge');
        if (!el) return;
        if (isLocalApiManagerConfigured()) {
            const info = getActiveAiDisplayInfo();
            el.textContent = info.tag + ' · ' + info.model;
            el.title = '点击打开 API 设置';
            return;
        }
        el.innerHTML = cxIconLabel('warning', '点击配置 API', { size: 11, className: 'cx-badge-icon' });
        el.title = '点击打开 API 设置';
    } catch {}
}

function isCxDecorativeImage(image) {
    if (!image || image.tagName !== 'IMG') return true;
    if (image.closest('button, [role="button"], .answer, .answer-analysis, .analy, .result, .avatar, .logo, .icon')) return true;
    const width = Number(image.getAttribute('width') || image.naturalWidth || image.width || 0);
    const height = Number(image.getAttribute('height') || image.naturalHeight || image.height || 0);
    return width > 0 && height > 0 && width <= 3 && height <= 3;
}

function getCxQuestionImageURL(image) {
    if (!image) return '';
    const attrs = ['data-src', 'data-original', 'data-lazy-src', 'data-actualsrc', 'src'];
    const candidates = attrs.map(name => image.getAttribute(name));
    candidates.push(image.currentSrc);
    for (const candidate of candidates) {
        const raw = String(candidate || '').trim();
        if (!raw || /^(?:javascript:|about:|#)/i.test(raw)) continue;
        try {
            const resolved = new URL(raw, image.ownerDocument?.baseURI || location.href);
            if (/^(?:https?:|blob:)$/.test(resolved.protocol) || /^data:image\//i.test(raw)) return resolved.href;
        } catch {}
    }
    return '';
}

function collectCxQuestionImages(root) {
    if (!root || !root.querySelectorAll) return [];
    const images = [];
    const seen = new Set();
    Array.from(root.querySelectorAll('img')).forEach((image, index) => {
        if (isCxDecorativeImage(image)) return;
        const url = getCxQuestionImageURL(image);
        if (!url || seen.has(url)) return;
        seen.add(url);
        const optionRoot = image.closest('li, .answerBg, .stem_answer > div, .Zy_ulTop li');
        images.push({
            url,
            role: optionRoot && root.contains(optionRoot) ? 'option' : 'question',
            alt: String(image.getAttribute('alt') || image.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 120),
            sourceIndex: index
        });
    });
    return images;
}

function readCxTextWithImagePlaceholders(node) {
    if (!node) return '';
    const read = current => {
        if (current.nodeType === Node.TEXT_NODE) return current.nodeValue || '';
        if (current.nodeType !== Node.ELEMENT_NODE) return '';
        if (current.tagName === 'IMG') return isCxDecorativeImage(current) ? '' : ' [配图] ';
        if (current.tagName === 'BR') return ' ';
        return Array.from(current.childNodes || []).map(read).join('');
    };
    return read(node).replace(/\s+/g, ' ').trim();
}

function cxImageBytesToDataURL(bytes) {
    if (!bytes?.length || bytes.length > 5 * 1024 * 1024) throw new Error('题图为空或超过 5 MB');
    const prefix = String.fromCharCode(...bytes.subarray(0, 12));
    let mime = '';
    if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) mime = 'image/png';
    else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) mime = 'image/jpeg';
    else if (/^GIF8[79]a/.test(prefix)) mime = 'image/gif';
    else if (prefix.startsWith('RIFF') && prefix.slice(8, 12) === 'WEBP') mime = 'image/webp';
    if (!mime) throw new Error('题图格式不支持或下载到了登录页面');
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 32768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
    return 'data:' + mime + ';base64,' + btoa(binary);
}

function gmGetBinary(url) {
    return new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
            method: 'GET',
            url,
            responseType: 'arraybuffer',
            timeout: 15000,
            onload: (r) => {
                if (r.status >= 200 && r.status < 300 && r.response) resolve(new Uint8Array(r.response));
                else reject(new Error('题图读取失败'));
            },
            onerror: () => reject(new Error('题图读取失败')),
            ontimeout: () => reject(new Error('题图读取超时'))
        });
    });
}

async function loadCxQuestionImage(source) {
    if (/^data:image\//i.test(source)) return source;
    const url = new URL(source, location.href);
    if (url.protocol === 'blob:') {
        const res = await fetch(url.href);
        if (!res.ok) throw new Error('题图读取失败');
        return cxImageBytesToDataURL(new Uint8Array(await res.arrayBuffer()));
    }
    if (!/^https?:$/i.test(url.protocol)) throw new Error('题图地址不受支持');
    return cxImageBytesToDataURL(await gmGetBinary(url.href));
}

function loadCxHtmlImage(dataURL) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('题图解码失败'));
        img.src = dataURL;
    });
}

async function upscaleCxQuestionImage(dataURL) {
    try {
        const img = await loadCxHtmlImage(dataURL);
        const width = img.naturalWidth || img.width || 0;
        const height = img.naturalHeight || img.height || 0;
        const maxSide = Math.max(width, height);
        if (!maxSide || maxSide >= 256) return dataURL;
        const scale = Math.max(2, Math.ceil(256 / maxSide));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width * scale);
        canvas.height = Math.max(1, height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return dataURL;
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/png');
    } catch {
        return dataURL;
    }
}

async function prepareCxQuestionImages(images) {
    const parts = [];
    const unique = [];
    const seen = new Set();
    for (const image of images || []) {
        const url = typeof image === 'string' ? image : image?.url;
        if (!url || seen.has(url)) continue;
        seen.add(url);
        unique.push(typeof image === 'string' ? { url, role: 'question' } : image);
    }
    if (unique.length > 6) throw new Error('题目图片超过 6 张');
    let index = 0;
    for (const image of unique) {
        const dataURL = await upscaleCxQuestionImage(await loadCxQuestionImage(image.url));
        const role = image.role === 'option' ? '选项配图' : '题干配图';
        parts.push({ type: 'text', text: '图片 ' + (++index) + '（' + role + (image.alt ? '：' + image.alt : '') + '）' });
        parts.push({ type: 'image_url', image_url: { url: dataURL, detail: 'original' } });
    }
    return parts;
}

function getQuestionInfo(questionElement) {
    try {

        const questionId = questionElement.id || '';
        const possibleTypeSelectors = [
            '.type_title',
            '.mark_name',
            '.questionType',
            'div[class*="type"]',
            'div[class*="Type"]',
            '.subject_type',
            '.q-type',
            'div[class*="questionType"]',
            '.stem_type'
        ];

        const possibleQuestionSelectors = [
            '.subject_describe',
            '.mark_name',
            '.questionContent',
            '.title',
            'div[class*="title"]',
            '.subject_stem',
            '.q-body',
            '.question-content',
            '.stem-content',
            '.stem_txt'
        ];


        let typeText = '';
        for (let selector of possibleTypeSelectors) {
            const element = questionElement.querySelector(selector);
            if (element) {
                typeText = element.textContent.trim();
                break;
            }
        }

        let type = '';
        if (typeText.includes('单选题')) type = 'single';
        else if (typeText.includes('多选题')) type = 'multiple';
        else if (typeText.includes('判断题')) type = 'judge';
        else if (typeText.includes('填空题')) type = 'blank';
        else if (typeText.includes('简答题')) type = 'short';
        else if (typeText.includes('名词解释')) type = 'term';
        else if (typeText.includes('论述题')) type = 'essay';
        else if (typeText.includes('计算题')) type = 'calculation';
        else if (typeText.includes('完形填空')) type = 'cloze';
        else if (typeText.includes('写作题')) type = 'writing';
        else if (typeText.includes('连线题')) type = 'matching';
        else if (typeText.includes('分录题')) type = 'accounting';


        let questionText = '';
        for (let selector of possibleQuestionSelectors) {
            const element = questionElement.querySelector(selector);
            if (element) {
                questionText = readCxTextWithImagePlaceholders(element).trim();
                break;
            }
        }
        if (!questionText) questionText = readCxTextWithImagePlaceholders(questionElement).trim();
        const images = collectCxQuestionImages(questionElement);


        const optionSelectors = [
            '.stem_answer > div',
            '.stem_answer div[class*="option"]',
            'div.stem_answer > div',
            '.answer_p',
            '.subject_node',
            '.answer_options',
            '.options div'
        ];
        if (questionId) {
            const escapedId = (window.CSS && typeof window.CSS.escape === 'function')
                ? window.CSS.escape(questionId)
                : questionId.replace(/(["'\\.#:[\],>+~*^$(){}| ])/g, '\\$1');
            optionSelectors.splice(3, 0, `#${escapedId} > div.stem_answer > div`);
        }

        let options = [];
        let foundSelector = '';
        for (let selector of optionSelectors) {
            let elements = [];
            try {
                elements = questionElement.querySelectorAll(selector);
            } catch (e) {

                continue;
            }
            if (elements.length > 0) {
                options = Array.from(elements).map((option, index) => {
                    const text = option.textContent.trim();
                    const letter = String.fromCharCode(65 + index);

                    return text;
                });
                foundSelector = selector;
                break;
            }
        }


        if (options.length === 0 && questionId) {
            const escapedId = (window.CSS && typeof window.CSS.escape === 'function')
                ? window.CSS.escape(questionId)
                : questionId.replace(/(["'\\.#:[\],>+~*^$(){}| ])/g, '\\$1');
            for (let i = 1; i <= 6; i++) {
                const specificSelector = `#${escapedId} > div.stem_answer > div:nth-child(${i})`;
                const element = document.querySelector(specificSelector);
                if (element) {
                    options.push(element.textContent.trim());
                }
            }
        }

        if (!questionText) {
            addLog('无法解析题目内容', 'error');
        }
        if (!type) {
            if (questionElement.querySelector('[id^="answerEditor"], iframe[id^="ueditor_"]')) {
                type = 'short';
            } else if (questionElement.querySelector('input[type="checkbox"]')) {
                type = 'multiple';
            } else if (questionElement.querySelector('input[type="radio"], ul.Zy_ulTop, .stem_answer > div')) {
                type = 'single';
            } else {
                type = 'short';
            }
        }

        return {
            type,
            question: questionText,
            options,
            foundSelector,
            questionId,
            images
        };
    } catch (error) {
        addLog(`解析题目失败: ${error.message}`, 'error');
        return null;
    }
}


function getModelParams(questionType) {
    const preciseTypes = ['single', 'multiple', 'blank', 'cloze', 'judge'];

    if (preciseTypes.includes(questionType)) {
        return {
            temperature: 0.3,
            max_tokens: 2048,
            top_p: 0.9,
            frequency_penalty: 0,
            presence_penalty: 0,
            disableThinking: true
        };
    } else {
        return {
            temperature: 0.5,
            max_tokens: 2048,
            top_p: 0.9,
            frequency_penalty: 0,
            presence_penalty: 0,
            disableThinking: true
        };
    }
}


const AI_ANSWER_MAX_LEN = 300;
const CODE_PLACEHOLDER = '【在此处插入代码】';

function isSubjectiveQuestionType(type) {
    return ['short', 'term', 'essay', 'writing', 'calculation', 'matching', 'accounting'].includes(type);
}

function isProgrammingQuestion(text) {
    if (!text) return false;
    return /编程|程序设计|写程序|编写程序|编写代码|代码实现|程序实现|写出程序|写一段程序|写一个函数|写一个方法|算法实现|补全程序|完善程序|程序填空|代码填空|写代码|coding|programming|implement.*function|write.*program/i.test(String(text));
}

function looksLikeCodeAnswer(text) {
    if (!text) return false;
    const s = String(text);
    if (/```[\s\S]*?```/.test(s)) return true;
    if (/(?:^|\n)\s*(?:def |function\s+\w|class\s+\w|import\s+\w|#include|public\s+static|int\s+main|console\.log|System\.out|printf\s*\(|<?php\b|using\s+System)/m.test(s)) return true;
    const codeLines = s.split('\n').filter((line) => /[{};]|=>|\(\)\s*\{/.test(line)).length;
    return codeLines >= 3;
}

function normalizeSubjectiveAnswer(answer, questionInfo) {
    if (!answer || !isSubjectiveQuestionType(questionInfo.type)) return answer;

    let text = String(answer).trim();
    const needsCode = isProgrammingQuestion(questionInfo.question);

    if (needsCode || looksLikeCodeAnswer(text)) {
        text = text.replace(/```[\w]*[\s\S]*?```/g, CODE_PLACEHOLDER);
        if (looksLikeCodeAnswer(text)) {
            const summary = text
                .split('\n')
                .map((line) => line.trim())
                .filter((line) => line && line !== CODE_PLACEHOLDER && !looksLikeCodeAnswer(line))
                .join('\n')
                .trim();
            text = summary
                ? (summary.includes(CODE_PLACEHOLDER) ? summary : summary + '\n' + CODE_PLACEHOLDER)
                : CODE_PLACEHOLDER;
        }
    }

    if (text.length > AI_ANSWER_MAX_LEN) {
        text = text.slice(0, AI_ANSWER_MAX_LEN);
    }
    return text.trim();
}


function generatePrompt(questionInfo) {
    let prompt = `直接给出答案不要解释\n题目：${questionInfo.question}\n`;

    if (questionInfo.type === 'single' || questionInfo.type === 'multiple' || questionInfo.type === 'judge') {
        if (questionInfo.options && questionInfo.options.length > 0) {
            prompt += '选项：\n';
            questionInfo.options.forEach((option, index) => {
                const letter = String.fromCharCode(65 + index);

                const cleanOption = option.replace(/^[A-Z][\s.、．。]+|^\d+[\s.、．。]+/, '').trim();
                prompt += `${letter}. ${cleanOption}\n`;
            });


            if (questionInfo.type === 'single') {
                prompt += '\n请直接回答选项字母（A/B/C/D/...）';
            } else if (questionInfo.type === 'multiple') {
                prompt += '\n这是多选题，请列出所有正确选项的字母，用逗号分隔（如：A,B,D）';
            } else if (questionInfo.type === 'judge') {
                prompt += '\n这是判断题，请回答A表示正确，B表示错误';
            }
        }
    } else if (questionInfo.type === 'blank') {

        prompt += '\n这是填空题，请按顺序给出每个空的答案，用逗号分隔';
    } else if (isSubjectiveQuestionType(questionInfo.type)) {
        prompt += '\n\n作答要求：';
        prompt += '\n1. 用简短摘要作答，总字数不超过300字，不要展开论述或长篇解释';
        prompt += '\n2. 若题目要求编写程序或输出代码，禁止输出具体代码，只回答：' + CODE_PLACEHOLDER;
        if (isProgrammingQuestion(questionInfo.question)) {
            prompt += '\n3. 本题为编程/代码类题目，请勿输出代码，直接回答：' + CODE_PLACEHOLDER;
        }
    }

    if (questionInfo.images && questionInfo.images.length) {
        prompt += '\n题目包含配图或公式图，请结合随后附上的图片作答；公式符号以图片为准。';
    }

    return prompt;
}

async function getAnswer(questionInfo, retryCount = 0, progressCtx) {
    try {
        await ensureAccessAllowed();
    } catch (e) {
        addLog(String(e && e.message ? e.message : e), 'error');
        return null;
    }
    const prompt = generatePrompt(questionInfo);
    const apiInfo = getActiveAiDisplayInfo();

    try {
        const modelParams = getModelParams(questionInfo.type);
        if (retryCount === 1) {
            modelParams.temperature = 0.7;
            modelParams.top_p = 0.95;
        } else if (retryCount > 1) {
            modelParams.temperature = 0.9;
            modelParams.top_p = 1.0;
        }

        resetStreamDisplay();
        const qPreview = questionInfo.question.substring(0, 24);
        addLog('[' + (progressCtx && progressCtx.index ? progressCtx.index + '/' + progressCtx.total + ' ' : '') + apiInfo.tag + '] 请求 AI: ' + qPreview + '...', 'info');

        let lastStreamLogAt = 0;
        const onChunk = (delta, full) => {
            appendStreamDisplay(delta, full);
            const now = Date.now();
            if (now - lastStreamLogAt > 400 && full.length > 0) {
                lastStreamLogAt = now;
                addLog('AI 流式片段: ' + full.slice(-60).replace(/\s+/g, ' '), 'debug');
            }
        };

        let userContent = prompt;
        const images = Array.isArray(questionInfo.images) ? questionInfo.images : [];
        if (images.length) {
            try {
                addLog('本题已附带 ' + images.length + ' 张题图，正在读取图片…', 'info');
                const imageParts = await prepareCxQuestionImages(images);
                userContent = [{ type: 'text', text: prompt }, ...imageParts];
                addLog('题图已随请求发给模型', 'info');
            } catch (imageError) {
                addLog('题图读取失败，本次仅发送文字题干: ' + (imageError && imageError.message || imageError), 'warn');
            }
        }

        const data = images.length && Array.isArray(userContent)
            ? { choices: [{ message: { content: await aiChatOnceWithFailover([{ role: 'user', content: userContent }], modelParams).then(result => result.content || '') } }] }
            : await aiChatWithFailover([
                { role: "user", content: userContent }
            ], modelParams, onChunk);

        if (!data.choices || !data.choices[0] || !data.choices[0].message) {
            throw new Error('API响应格式异常');
        }

        let answer = data.choices[0].message.content || '';
        answer = answer.trim();

        if (!answer && retryCount < 3) {
            addLog(`AI返回空答案，正在进行第 ${retryCount + 1} 次重试...`, 'warn');
            await new Promise(r => setTimeout(r, 1500));
            return await getAnswer(questionInfo, retryCount + 1, progressCtx);
        }

        if (answer.length < 1 && retryCount >= 3) {
            addLog(`题目：${questionInfo.question.slice(0, 20)}... AI最终未能给出有效答案`, 'error');
            return null;
        }

        answer = normalizeSubjectiveAnswer(answer, questionInfo);

        addLog('AI 完成: ' + answer.slice(0, 80) + (answer.length > 80 ? '...' : ''), 'success');
        return answer;
    } catch (error) {
        if (retryCount < 3) {
            addLog(`API调用失败: ${error.message}，正在尝试重试...`, 'warn');
            await new Promise(r => setTimeout(r, 2000));
            return await getAnswer(questionInfo, retryCount + 1, progressCtx);
        }
        addLog(`API调用最终失败: ${error.message}`, 'error');
        return null;
    }
}




function dispatchKeyboardEvent(el, type, key, keyCode) {
    if (!el) return;
    const doc = el.ownerDocument || document;
    const win = doc.defaultView || window;
    const opts = {
        key: key || 'Enter',
        code: (key === 'Enter' || !key) ? 'Enter' : key,
        keyCode: keyCode || 13,
        which: keyCode || 13,
        bubbles: true,
        cancelable: true,
        composed: true,
        view: win
    };
    try {
        el.dispatchEvent(new KeyboardEvent(type, opts));
        return;
    } catch {}
    try {
        const ev = doc.createEvent('KeyboardEvent');
        if (typeof ev.initKeyboardEvent === 'function') {
            ev.initKeyboardEvent(type, true, true, win, opts.key, opts.keyCode, '', false, '');
        }
        el.dispatchEvent(ev);
    } catch {}
}

function simulateEnterKey(el) {
    if (!el) return;
    dispatchKeyboardEvent(el, 'keydown', 'Enter', 13);
    dispatchKeyboardEvent(el, 'keypress', 'Enter', 13);
    dispatchKeyboardEvent(el, 'keyup', 'Enter', 13);
}

function setNativeInputValue(el, value) {
    if (!el) return;
    const tag = (el.tagName || '').toLowerCase();
    const strVal = String(value == null ? '' : value);
    try {
        if (tag === 'textarea') {
            const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
            if (setter) setter.call(el, strVal);
            else el.value = strVal;
            return;
        }
        if (tag === 'input') {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
            if (setter) setter.call(el, strVal);
            else el.value = strVal;
            return;
        }
    } catch {
        try { el.value = strVal; } catch {}
    }
    if (el.getAttribute && el.getAttribute('contenteditable') === 'true') {
        try {
            el.textContent = strVal;
            el.innerHTML = strVal;
        } catch {}
    }
}

function isUeTextarea(el) {
    return !!(el && el.id && /^answerEditor/i.test(String(el.id)));
}

function isUeIframeBody(el) {
    if (!el || (el.tagName || '').toLowerCase() !== 'body') return false;
    try {
        const frame = el.ownerDocument?.defaultView?.frameElement;
        return !!(frame && /^ueditor_/i.test(String(frame.id || '')));
    } catch { return false; }
}

function isUeRelatedElement(el) {
    return isUeTextarea(el) || isUeIframeBody(el);
}

function typeLabelToType(typeLabel) {
    const t = String(typeLabel || '');
    if (/单选/.test(t)) return 'single';
    if (/多选/.test(t)) return 'multiple';
    if (/判断/.test(t)) return 'judge';
    if (/填空|完形/.test(t)) return 'blank';
    if (/名词解释/.test(t)) return 'term';
    if (/论述/.test(t)) return 'essay';
    if (/简答|问答|主观|计算|分录|写作|连线/.test(t)) return 'short';
    return '';
}

function inferQuestionType(questionElement, info, entry) {
    let type = (info && info.type) || '';
    if (entry && entry.typeLabel) {
        const fromLabel = typeLabelToType(entry.typeLabel);
        if (fromLabel) type = fromLabel;
    }
    if (!questionElement) return type || 'short';
    const hasUe = !!questionElement.querySelector('[id^="answerEditor"], iframe[id^="ueditor_"]');
    const hasChoice = !!questionElement.querySelector('ul.Zy_ulTop, .stem_answer > div, input[type="radio"], input[type="checkbox"]');
    if (hasUe && !hasChoice) {
        if (!type || type === 'single' || type === 'multiple' || type === 'unknown') type = 'short';
    } else if (hasChoice && (!type || type === 'unknown')) {
        type = questionElement.querySelector('input[type="checkbox"]') ? 'multiple' : 'single';
    }
    if (!type || type === 'unknown') type = hasUe ? 'short' : 'single';
    return type;
}

function resolveQuestionInfo(entry) {
    const el = entry && entry.element;
    let info = null;
    try { info = el ? getQuestionInfo(el) : null; } catch {}
    if (!info) {
        info = {
            type: 'short',
            question: el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120) : '',
            options: [],
            questionId: el ? (el.id || '') : '',
            images: el ? collectCxQuestionImages(el) : []
        };
    }
    if (!Array.isArray(info.images) && el) info.images = collectCxQuestionImages(el);
    info.type = inferQuestionType(el, info, entry);
    return info;
}

function escapeHtmlText(s) {
    return String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function formatUeHtml(value) {
    const val = String(value == null ? '' : value).trim();
    if (!val) return '';
    if (/[<][a-z][\s\S]*[>]/i.test(val)) return val;
    return val.split(/\n+/).filter(Boolean).map((line) => '<p>' + escapeHtmlText(line) + '</p>').join('') || '<p></p>';
}

function normalizeCompareText(text) {
    return String(text || '').replace(/\s+/g, '').trim();
}

function getUeEditorPlainText(editor) {
    if (!editor) return '';
    try {
        if (typeof editor.getContentTxt === 'function') return String(editor.getContentTxt() || '').trim();
    } catch {}
    try {
        if (editor.body) return String(editor.body.textContent || editor.body.innerText || '').trim();
    } catch {}
    try {
        if (typeof editor.getContent === 'function') {
            return String(editor.getContent() || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        }
    } catch {}
    return '';
}

function findUeIframe(doc, editorId, questionElement) {
    const ta = doc.getElementById(editorId);
    const scopes = [
        ta && ta.parentElement,
        ta && ta.closest('.editor, .subEditor, .eidtDiv, .divText, .textDIV'),
        questionElement
    ].filter(Boolean);
    for (const scope of scopes) {
        const ifr = scope.querySelector('iframe[id^="ueditor_"]');
        if (ifr) return ifr;
    }
    return questionElement ? questionElement.querySelector('iframe[id^="ueditor_"]') : null;
}

function getUeIframePlainText(doc, editorId, questionElement) {
    try {
        const ifr = findUeIframe(doc, editorId, questionElement);
        const body = ifr && (ifr.contentDocument || ifr.contentWindow?.document)?.body;
        return body ? String(body.textContent || body.innerText || '').trim() : '';
    } catch {}
    return '';
}

function isUeContentWritten(doc, editorId, questionElement, value, editor) {
    const expect = normalizeCompareText(value);
    if (!expect) return false;
    const probe = expect.slice(0, Math.min(24, expect.length));
    const chunks = [
        normalizeCompareText(getUeEditorPlainText(editor)),
        normalizeCompareText(getUeIframePlainText(doc, editorId, questionElement))
    ].filter(Boolean);
    return chunks.some((txt) => txt.includes(probe) || (probe.length >= 8 && expect.includes(txt.slice(0, Math.min(24, txt.length)))));
}

async function ensureUeEditorWakeup(doc, editorId, questionElement) {
    const ifr = findUeIframe(doc, editorId, questionElement);
    if (ifr) {
        try { ifr.dispatchEvent(new MouseEvent('click', { bubbles: true })); } catch {}
        try { ifr.contentWindow?.focus?.(); } catch {}
    }
    const ta = doc.getElementById(editorId);
    if (ta) {
        try { ta.dispatchEvent(new MouseEvent('click', { bubbles: true })); } catch {}
    }
}

function getUeEditor(doc, editorId) {
    const d = doc || document;
    try {
        const win = d.defaultView || window;
        if (win.UE && typeof win.UE.getEditor === 'function') return win.UE.getEditor(editorId);
    } catch {}
    try {
        if (typeof UE !== 'undefined' && typeof UE.getEditor === 'function') return UE.getEditor(editorId);
    } catch {}
    return null;
}

function syncHiddenAnswerValue(doc, qid, value) {
    if (!qid) return null;
    const hidden = doc.getElementById(`answer${qid}`);
    if (!hidden) return null;
    const val = String(value == null ? '' : value);
    try {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        if (setter) setter.call(hidden, val);
        else hidden.value = val;
    } catch { hidden.value = val; }
    return hidden;
}

function triggerAnswerSaved(doc, questionElement, value) {
    const rootDoc = doc || document;
    const block = (questionElement && questionElement.closest)
        ? (questionElement.closest('.questionLi, .singleQuesId, .TiMu, .question') || questionElement)
        : questionElement;
    if (!block) return;
    let qid = (block.getAttribute('data') || block.dataset?.qid || '').toString().trim();
    if (!qid) {
        const m = String(block.id || '').match(/(\d{3,})/);
        qid = m ? m[1] : '';
    }
    if (value != null && qid) syncHiddenAnswerValue(rootDoc, qid, value);
    const hidden = qid ? rootDoc.getElementById(`answer${qid}`) : null;
    if (hidden && String(hidden.value || '').trim()) {
        try { hidden.dispatchEvent(new Event('change', { bubbles: true })); } catch {}
        simulateEnterKey(hidden);
    }
    tryMarkAnswerSheetAnswered(rootDoc, block, { skipHidden: true });
}

function restoreUeEditorSelection(editor) {
    if (!editor) return;
    try { editor.focus(true); } catch { try { editor.focus(); } catch {} }
    try {
        if (editor.body && editor.selection && typeof editor.selection.getRange === 'function') {
            const range = editor.selection.getRange();
            if (range && typeof range.selectNodeContents === 'function') {
                range.selectNodeContents(editor.body);
                range.collapse(false);
                if (typeof range.select === 'function') range.select();
            }
        }
    } catch {}
    try { editor.fireEvent('selectionchange'); } catch {}
}

function dispatchUeTextareaSync(el, value) {
    if (!el) return;
    const doc = el.ownerDocument || document;
    const win = doc.defaultView || window;
    const val = String(value == null ? '' : value);
    try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch {}
    try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch {}
    simulateEnterKey(el);
    try {
        ['dealAnswer', 'saveUserAnswer', 'saveWorkAnswer', 'changeCard', 'markAnswer', 'setAnswerCard', 'answerChange'].forEach((name) => {
            if (typeof win[name] === 'function') win[name](el);
        });
    } catch {}
}

function dispatchUeIframeBodySync(body, value) {
    if (!body) return;
    try { body.dispatchEvent(new Event('input', { bubbles: true })); } catch {}
    try { body.dispatchEvent(new Event('change', { bubbles: true })); } catch {}
    const doc = body.ownerDocument || document;
    const win = doc.defaultView || window;
    try {
        ['dealAnswer', 'saveUserAnswer', 'saveWorkAnswer', 'changeCard', 'markAnswer'].forEach((name) => {
            if (typeof win[name] === 'function') win[name](body);
        });
    } catch {}
}

async function writeUeEditorContent(doc, editorId, value, questionElement) {
    const rootDoc = doc || document;
    const val = String(value == null ? '' : value).trim();
    if (!val) return false;
    const htmlVal = formatUeHtml(val);
    const block = (questionElement && questionElement.closest)
        ? (questionElement.closest('.questionLi, .singleQuesId, .TiMu, .question') || questionElement)
        : (rootDoc.getElementById(editorId)?.closest('.questionLi, .singleQuesId, .TiMu, .question') || questionElement);
    const ta = rootDoc.getElementById(editorId);
    let done = false;

    await ensureUeEditorWakeup(rootDoc, editorId, block);

    try {
        const editor = await waitForQuizEditorInstance(rootDoc, editorId, 6000);
        if (editor) {
            const ready = await waitForUeEditorReady(editor, 5000);
            if (ready) {
                editor.setContent(htmlVal);
                try { editor.fireEvent('contentChange'); } catch {}
                try { editor.fireEvent('selectionchange'); } catch {}
                if (ta) dispatchUeTextareaSync(ta, val);
                done = isUeContentWritten(rootDoc, editorId, block, val, editor);
            } else {
                addLog('编辑器未 ready，尝试备用回填：' + editorId, 'warning');
            }
        } else {
            addLog('未找到 UEditor 实例，尝试备用回填：' + editorId, 'warning');
        }
    } catch (e) {
        addLog('UE 写入失败，尝试备用回填：' + e.message, 'warning');
    }

    if (ta) {
        try {
            const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
            if (setter) setter.call(ta, val);
            else ta.value = val;
            dispatchUeTextareaSync(ta, val);
            done = done || isUeContentWritten(rootDoc, editorId, block, val, null);
        } catch (e) {
            addLog('textarea 回填失败：' + e.message, 'warning');
        }
    }

    try {
        const ifr = findUeIframe(rootDoc, editorId, block)
            || ta?.parentElement?.querySelector('iframe[id^="ueditor_"]')
            || ta?.closest('.subEditor, .eidtDiv, .divText, .textDIV, .editor')?.querySelector('iframe[id^="ueditor_"]')
            || (block && block.querySelector('iframe[id^="ueditor_"]'));
        const iframeDoc = ifr && (ifr.contentDocument || ifr.contentWindow?.document);
        const body = iframeDoc && iframeDoc.body;
        if (body && !isUeContentWritten(rootDoc, editorId, block, val, null)) {
            body.innerHTML = htmlVal;
            dispatchUeIframeBodySync(body, val);
            done = isUeContentWritten(rootDoc, editorId, block, val, null) || done;
        }
    } catch (e) {
        addLog('iframe 编辑区回填失败：' + e.message, 'warning');
    }

    if (!done && !isUeContentWritten(rootDoc, editorId, block, val, null)) {
        addLog('编辑器可见区域未写入成功：' + editorId, 'error');
        return false;
    }

    triggerAnswerSaved(rootDoc, block, val);
    return true;
}

function dispatchFieldEvents(el, opts) {
    if (!el) return;
    opts = opts || {};
    if (isUeRelatedElement(el)) {
        try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch {}
        return;
    }
    const doc = el.ownerDocument || document;
    const win = doc.defaultView || window;
    if (opts.skipFocus !== true) {
        try { el.focus({ preventScroll: true }); } catch { try { el.focus(); } catch {} }
    }
    try {
        if (typeof InputEvent !== 'undefined') {
            el.dispatchEvent(new InputEvent('input', {
                bubbles: true,
                cancelable: true,
                inputType: opts.inputType || 'insertFromPaste',
                data: opts.data != null ? String(opts.data) : null
            }));
        } else {
            el.dispatchEvent(new Event('input', { bubbles: true }));
        }
    } catch {
        try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch {}
    }
    try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch {}
    if (opts.simulateEnter !== false) simulateEnterKey(el);
    if (opts.skipBlur !== true) {
        try { el.dispatchEvent(new FocusEvent('blur', { bubbles: true })); } catch {
            try { el.dispatchEvent(new Event('blur', { bubbles: true })); } catch {}
        }
    }
    try {
        ['dealAnswer', 'saveUserAnswer', 'saveWorkAnswer', 'changeCard', 'markAnswer', 'setAnswerCard', 'answerChange'].forEach((name) => {
            if (typeof win[name] === 'function') win[name](el);
        });
    } catch {}
}

function setInputValueAndTrigger(el, value) {
    if (!el || isUeTextarea(el)) return;
    setNativeInputValue(el, value);
    dispatchFieldEvents(el, { data: String(value == null ? '' : value) });
}

function tryMarkAnswerSheetAnswered(doc, questionElement, opts) {
    opts = opts || {};
    try {
        const rootDoc = doc || questionElement?.ownerDocument || document;
        const block = questionElement.closest('.questionLi, .singleQuesId, .TiMu, .question') || questionElement;
        let qid = (block.getAttribute('data') || block.dataset?.qid || '').toString().trim();
        if (!qid) {
            const m = String(block.id || '').match(/(\d{3,})/);
            qid = m ? m[1] : '';
        }
        if (!qid) return;

        const cardSelectors = [
            `#cardList .card${qid}`,
            `#cardList #card${qid}`,
            `#cardList span[data="${qid}"]`,
            `#cardList li[data="${qid}"]`,
            `.cardList span[data="${qid}"]`,
            `.numberCard[data="${qid}"]`,
            `#numberCard${qid}`,
            `.questionNumber[data="${qid}"]`,
            `.sheet-item[data="${qid}"]`
        ];
        for (const sel of cardSelectors) {
            const node = rootDoc.querySelector(sel);
            if (!node) continue;
            node.classList.add('hasAnswer', 'finished', 'finish', 'active', 'answer', 'answerFinish');
            try {
                if (!node.style.backgroundColor) node.style.backgroundColor = '#0099ff';
                if (!node.style.color) node.style.color = '#ffffff';
            } catch {}
            break;
        }

        if (!opts.skipHidden) {
            const hidden = rootDoc.getElementById(`answer${qid}`);
            if (hidden && String(hidden.value || '').trim()) {
                try { hidden.dispatchEvent(new Event('change', { bubbles: true })); } catch {}
                simulateEnterKey(hidden);
            }
        }

        const win = rootDoc.defaultView || window;
        ['dealAnswer', 'saveUserAnswer', 'saveWorkAnswer', 'changeCard', 'markAnswer'].forEach((name) => {
            try {
                if (typeof win[name] === 'function') win[name](qid, rootDoc.getElementById(`answer${qid}`));
            } catch {}
        });
    } catch {}
}

async function fillAnswer(answer, questionElement, type) {
    try {
        let filled = false;

        const questionId = questionElement.id;

        switch (type) {
            case 'blank':
            case 'cloze': {

                const answers = answer.split(/[,，;；、]\s*/).map(a => a.trim()).filter(a => a);

                const editorElements = questionElement.querySelectorAll('[id^="answerEditor"]');
                if (editorElements.length > 0) {

                    for (let index = 0; index < editorElements.length; index++) {
                        const editorElement = editorElements[index];
                        const editorId = editorElement.id;

                        if (index < answers.length) {
                            const currentAnswer = answers[index];
                            try {
                                const ok = await writeUeEditorContent(
                                    questionElement.ownerDocument || document,
                                    editorId,
                                    currentAnswer,
                                    questionElement
                                );
                                if (ok) filled = true;
                            } catch (e) {
                                addLog(`处理第${index + 1}个空时出错: ${e.message}`, 'error');
                            }
                        } else {
                            addLog(`警告：第${index + 1}个空没有对应的答案`, 'error');
                        }
                    }
                }


                if (!filled) {
                    const blankInputs = [
                        ...questionElement.querySelectorAll('input[type="text"]'),
                        ...questionElement.querySelectorAll('.blank'),
                        ...questionElement.querySelectorAll('.fill-blank'),
                        ...questionElement.querySelectorAll('[class*="blank"]'),
                        ...questionElement.querySelectorAll('[class*="fill"]'),
                        ...questionElement.querySelectorAll('textarea:not([id^="answerEditor"])')
                    ];

                    if (blankInputs.length > 0) {
                        blankInputs.forEach((input, index) => {
                            if (index < answers.length) {
                                try {
                                    setInputValueAndTrigger(input, answers[index]);
                                    filled = true;
                                } catch (e) {
                                    addLog(`填写第${index + 1}个空失败: ${e.message}`, 'error');
                                }
                            } else {
                                addLog(`警告：第${index + 1}个输入框没有对应的答案`, 'error');
                            }
                        });
                    }
                }
                break;
            }
            case 'short':
            case 'term':
            case 'essay':
            case 'writing':
            case 'calculation':
            case 'matching':
            case 'accounting': {
                const rootDoc = questionElement.ownerDocument || document;
                const ueAreas = questionElement.querySelectorAll('[id^="answerEditor"]');
                if (ueAreas.length > 0) {
                    for (const ta of ueAreas) {
                        const ok = await writeUeEditorContent(rootDoc, ta.id, answer, questionElement);
                        if (ok) filled = true;
                    }
                }

                if (!filled) {
                    const editorIframes = questionElement.querySelectorAll('iframe[id^="ueditor_"]');
                    editorIframes.forEach((ifr) => {
                        try {
                            const iframeDoc = ifr.contentDocument || ifr.contentWindow?.document;
                            const editorBody = iframeDoc && iframeDoc.body;
                            if (editorBody) {
                                editorBody.innerHTML = formatUeHtml(answer);
                                dispatchUeIframeBodySync(editorBody, answer);
                                filled = true;
                            }
                        } catch (e) {
                            addLog('iframe 备用回填失败: ' + e.message, 'warning');
                        }
                    });
                }

                if (!filled) {
                    const textInputs = [
                        ...questionElement.querySelectorAll('textarea:not([id^="answerEditor"])'),
                        ...questionElement.querySelectorAll('input[type="text"]'),
                        ...questionElement.querySelectorAll('.answer-area'),
                        ...questionElement.querySelectorAll('.writing-area'),
                        ...questionElement.querySelectorAll('div[contenteditable="true"]')
                    ].filter((el) => !isUeTextarea(el) && !el.closest('[id^="ueditor_"]'));

                    if (textInputs.length > 0) {
                        textInputs.forEach(input => {
                            try {
                                const tag = (input.tagName || '').toLowerCase();
                                if (tag === 'textarea' || tag === 'input') {
                                    setInputValueAndTrigger(input, answer);
                                } else if (input.getAttribute('contenteditable') === 'true') {
                                    input.innerHTML = answer;
                                    dispatchFieldEvents(input, { data: answer, skipFocus: true });
                                }
                                filled = true;
                            } catch (e) {
                                addLog(`填写答案失败: ${e.message}`, 'error');
                            }
                        });
                    }
                }
                break;
            }
            case 'single':
            case 'multiple':
            case 'judge': {
                let answerLetters;
                if (type === 'multiple') {
                    answerLetters = answer.toUpperCase().split(/[,，、\s]+/).map(l => l.trim());
                } else {
                    answerLetters = [answer.toUpperCase().trim()];
                }



                const qid = (questionElement.getAttribute('data') || questionElement.dataset?.qid || '').toString().trim();
                const optionBlocks = Array.from(questionElement.querySelectorAll('.stem_answer > div, .stem_answer .answerBg, ul.Zy_ulTop li, li[onclick][qid]'));

                for (const letter of answerLetters) {
                    if (!/^[A-Z]$/.test(letter)) {
                        addLog(`跳过无效的选项字母: ${letter}`, 'error');
                        continue;
                    }

                    let optionElement = null;

                    if (qid) {
                        const marker = questionElement.querySelector(`.choice${qid}[data="${letter}"], .choice${qid}.num_option[data="${letter}"], .choice${qid}.num_option_dx[data="${letter}"]`);
                        if (marker) optionElement = marker.closest('li, div.answerBg, div');
                    }

                    if (!optionElement) {
                        optionElement = optionBlocks.find(el => {
                            const aria = (el.getAttribute('aria-label') || '').trim();
                            const txt = (el.textContent || '').trim();
                            return new RegExp(`^${letter}[、\\.\\s]`).test(txt) || aria.startsWith(`${letter} `) || aria.startsWith(`${letter}、`);
                        }) || null;
                    }

                    if (!optionElement) {
                        const index = letter.charCodeAt(0) - 65;
                        if (index >= 0 && index < optionBlocks.length) optionElement = optionBlocks[index];
                    }

                    if (optionElement) {
                        try {
                            optionElement.click();

                            const input = optionElement.querySelector('input');
                            if (input) {
                                input.click();
                                input.checked = true;
                                input.dispatchEvent(new Event('change', { bubbles: true }));
                            }

                            const label = optionElement.querySelector('label');
                            if (label) {
                                label.click();
                            }

                            filled = true;
                        } catch (e) {
                            addLog(`点击选项 ${letter} 失败: ${e.message}`, 'error');
                        }
                    } else {
                        addLog(`未找到选项元素: ${letter}`, 'error');
                    }
                }
                break;
            }
            default:
                break;
        }

        if (filled) {
            addLog(`答案填写成功`, 'success');
            if (!questionElement.querySelector('[id^="answerEditor"]')) {
                tryMarkAnswerSheetAnswered(questionElement.ownerDocument || document, questionElement);
            }
        } else {
            addLog(`答案未能写入页面，请检查编辑器是否加载完成`, 'error');
        }


        try {
            const submitButtons = [
                ...questionElement.querySelectorAll('button[type="submit"]'),
                ...questionElement.querySelectorAll('input[type="submit"]'),
                ...questionElement.querySelectorAll('.submit-btn'),
                ...questionElement.querySelectorAll('.save-btn'),
                ...questionElement.querySelectorAll('[class*="submit"]'),
                ...questionElement.querySelectorAll('[class*="save"]')
            ];

            if (submitButtons.length > 0) {
                submitButtons[0].click();
            }
        } catch (e) {

        }

        return filled;
    } catch (error) {
        addLog(`答案填写失败: ${error.message}`, 'error');
        return false;
    }
}


function debugPageStructure() {


    const possibleContainers = QUESTION_CONTAINER_SELECTOR.split(',').map(s => s.trim());

    for (let selector of possibleContainers) {
        const elements = document.querySelectorAll(selector);
        if (elements.length > 0) {
        }
    }


    const allElements = document.querySelectorAll('*');
    const relevantElements = Array.from(allElements).filter(el => {
        const className = el.className || '';
        const id = el.id || '';
        return (className + id).toLowerCase().includes('question') ||
               (className + id).toLowerCase().includes('answer') ||
               (className + id).toLowerCase().includes('option') ||
               (className + id).toLowerCase().includes('subject');
    });

    relevantElements.forEach(el => {
    });


    const inputs = document.querySelectorAll('input[type="radio"], input[type="checkbox"], textarea');
    inputs.forEach(input => {
    });
}

function updateStatus(running) {
    const startButton = document.getElementById('start-answer');
    const pauseButton = document.getElementById('pause-answer');

    if (running) {
        startButton.style.display = 'none';
        pauseButton.style.display = 'flex';
    } else {
        startButton.style.display = 'flex';
        pauseButton.style.display = 'none';
    }
}


function hasQuestions() {
    if (getQuestionContainers(document).length > 0) return true;
    let found = false;
    forEachAllSameOriginDocs((doc) => {
        if (found) return;
        if (getQuestionContainers(doc).length > 0) found = true;
    });
    return found;
}


function showNoTaskToast() {
    const toast = document.createElement('div');
    toast.id = 'no-task-toast';
    toast.textContent = '该页面无任务';
    document.body.appendChild(toast);


    setTimeout(() => {
        if (toast && toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    }, 3000);
}


function isQuestionAnswered(q) {
    try {

        if (q.querySelector('.newAnswerBx .myAnswer, .answerCon, .myAllAnswerBx, .answerScore, .CorrectOrNot')) {
            return true;
        }


        const choiceInputs = q.querySelectorAll('input[type="radio"], input[type="checkbox"]');
        if (choiceInputs.length > 0) {
            return Array.from(choiceInputs).some(i => i.checked);
        }

        const textInputs = q.querySelectorAll('input[type="text"], textarea');
        if (textInputs.length > 0) {
            if (Array.from(textInputs).some(t => (t.value || '').trim().length > 0)) return true;
        }
        const editableDivs = q.querySelectorAll('[contenteditable="true"]');
        if (editableDivs.length > 0) {
            if (Array.from(editableDivs).some(d => (d.innerText || d.textContent || '').trim().length > 0)) return true;
        }

        const ueTextareas = q.querySelectorAll('[id^="answerEditor"]');
        for (const ta of ueTextareas) {
            const id = ta.id;
            try {
                if (typeof UE !== 'undefined' && UE.getEditor) {
                    const ed = UE.getEditor(id);
                    if (ed && ed.getContentTxt && ed.getContentTxt().trim().length > 0) return true;
                }
            } catch {}
            if ((ta.value || '').trim().length > 0) return true;
        }
        const ifr = q.querySelector('iframe[id^="ueditor_"]');
        if (ifr) {
            try {
                const doc = ifr.contentDocument || ifr.contentWindow.document;
                const txt = (doc && doc.body && (doc.body.innerText || doc.body.textContent)) || '';
                if (txt.trim().length > 0) return true;
            } catch {}
        }
    } catch {}
    return false;
}


function isSectionDone(contextDoc) {
    const doc = contextDoc || document;
    try {

        const videos = doc.querySelectorAll('video, .video-js video');
        for (const v of videos) {
            try {
                const d = v.duration || 0;
                const t = v.currentTime || 0;
                if (!(v.ended || (d > 0 && t / d >= 0.985))) {
                    return false;
                }
            } catch { return false; }
        }


        const questions = getQuestionContainers(doc);
        for (const q of questions) {
            if (!isQuestionAnswered(q)) {
                return false;
            }
        }


        return true;
    } catch { return false; }
}

async function ensureSectionCompletedAndAdvance(contextDoc) {
    if (!isStudyingChapters) return;
    try {
        const doc = contextDoc || document;
        await autoAnswerInDocument(doc);
        addLog('检测到当前小节已完成，准备跳转下一小节', 'success');
        scheduleSkipChapter(1000);
    } catch (e) {
        addLog(`完成度检测出错: ${e.message}`, 'error');
    }
}


async function autoAnswer() {
    if (isAnswering) {
        return;
    }

    const selectedEntries = getSelectedQuestionEntries();
    if (selectedEntries.length === 0) {
        addLog('请至少勾选一道题目后再开始答题', 'warn');
        return;
    }

    isAnswering = true;
    updateStatus(true);
    showAnswerProgress(true);

    const total = selectedEntries.length;
    let done = 0;
    setAnswerProgress(0, total, '准备答题 0/' + total);

    try {
        addLog('共选中 ' + total + ' 道题目', 'info');
        addLog('正在初始化，使用 ' + getActiveAiDisplayInfo().tag + ' · ' + getActiveAiDisplayInfo().model, 'info');

        const docsToWarm = new Set();
        selectedEntries.forEach((entry) => {
            try {
                const d = entry.doc || entry.element?.ownerDocument;
                if (d) docsToWarm.add(d);
            } catch {}
        });
        for (const d of docsToWarm) {
            addLog('正在预热编辑器...', 'info');
            await prewarmQuizEditors(d);
        }

        for (const entry of selectedEntries) {
            if (!isAnswering) {
                break;
            }

            const question = entry.element;
            if (!question || !question.isConnected) {
                addLog('题目元素已失效，跳过', 'warn');
                done++;
                setAnswerProgress(done, total, '已完成 ' + done + '/' + total);
                continue;
            }

            const questionInfo = resolveQuestionInfo(entry);
            if (!questionInfo || !questionInfo.question) {
                addLog('题目信息获取失败，跳过当前题目', 'error');
                done++;
                setAnswerProgress(done, total, '已完成 ' + done + '/' + total);
                continue;
            }

            setAnswerProgress(done, total, '正在答题 ' + (done + 1) + '/' + total);
            addLog(`正在处理题目(${questionInfo.type}): ${questionInfo.question.substring(0, 30)}...`);

            const answer = applyAnswerByAccuracy(questionInfo, await getAnswer(questionInfo, 0, { index: done + 1, total }));
            if (answer) {
                const filled = await fillAnswer(answer, question, questionInfo.type);
                if (filled) {
                    addLog('已填入答案: ' + answer.slice(0, 40) + (answer.length > 40 ? '...' : ''), 'success');
                } else {
                    addLog('AI 已生成答案，但未能写入编辑器，请手动粘贴', 'error');
                }
            }

            done++;
            setAnswerProgress(done, total, '已完成 ' + done + '/' + total);

            if (isAnswering) {
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
        }
    } catch (error) {
        addLog(`自动答题过程出错: ${error.message}`, 'error');
    } finally {
        isAnswering = false;
        updateStatus(false);
        showAnswerProgress(false);
        resetStreamDisplay();
        addLog('答题过程结束', 'success');
    }
}


function init(forceOpen) {
    if (!isMooc1PanelContext()) {
        try { console.warn('[路南云研习助手] 跳过：非面板上下文', location.href); } catch {}
        return;
    }
    if (!shouldMountPanelInThisFrame(!!forceOpen)) {
        destroyPanelAndStop();
        try { console.warn('[路南云研习助手] 跳过：子 iframe 由顶层统一挂载面板', location.href); } catch {}
        return;
    }
    try { console.info('[路南云研习助手] 开始初始化', location.href); } catch {}
    if (!claimOwnership(!!forceOpen)) {
        if (!forceOpen) {
            try { console.warn('[路南云研习助手] 跳过：未获得面板占用权'); } catch {}
            return;
        }
        forceClaimPanelOwnership(true);
    }
    beginPluginLoadSequence();
}

function hasDetectableTaskDeep() {
    return hasQuestions() || isLikelyTaskPage() || hasStudyContentDeep();
}

function mountPanelIfOwner() {
    if (!shouldMountPanelInThisFrame()) {
        destroyPanelAndStop();
        return false;
    }
    const existing = document.getElementById('answer-helper-panel');
    if (existing) {
        createdPanelEl = existing;
        return true;
    }
    if (createdPanelEl) return true;
    if (!claimOwnership()) return false;
    if (document.getElementById('answer-helper-panel')) {
        createdPanelEl = document.getElementById('answer-helper-panel');
        return true;
    }
    createdPanelEl = createPanel();
    enforceSinglePanelInDocument();
    bindPanelEvents();
    startHeartbeat();
    if (cxForceOpenSidebar) {
        cxForceOpenSidebar = false;
        toggleCxSidebar(true);
    }
    return true;
}

function retryWorkPagePanel() {
    if (!shouldMountPanelInThisFrame()) return;
    if (!isMooc1WorkPage(location.href)) return;
    try {
        claimOwnership();
        mountPanelIfOwner();
        if (createdPanelEl) runQuestionLoadSequence();
    } catch {}
}

function bootPanel() {
    if (IS_ZHS_PLATFORM) {
        const start = () => {
            if (!document.getElementById('answer-helper-panel')) {
                createdPanelEl = createPanel();
                bindPanelEvents();
                initApiSettingsPanel();
                exposeLunanHelper();
                toggleCxSidebar(true);
                addLog('智慧树页面已就绪。答题使用「设置 → AI 接口」中的模型。', 'info');
            } else {
                exposeLunanHelper();
            }
        };
        if (document.body) start();
        else document.addEventListener('DOMContentLoaded', start, { once: true });
        return;
    }
    try { localStorage.removeItem(PANEL_REG_KEY); } catch {}
    const forceReopen = consumePanelReopenFlag();
    if (forceReopen) cxForceOpenSidebar = true;
    const start = () => {
        init(forceReopen);
        if (isMooc1WorkPage(location.href) && shouldMountPanelInThisFrame(forceReopen)) {
            [500, 1500, 3000].forEach((ms) => setTimeout(retryWorkPagePanel, ms));
        }
        if (forceReopen) {
            [300, 800, 1500, 2500].forEach((ms) => setTimeout(() => {
                if (!shouldMountPanelInThisFrame(true)) return;
                if (document.getElementById('answer-helper-panel')) return;
                forceClaimPanelOwnership(true);
                mountPanelIfOwner();
                toggleCxSidebar(true);
                runQuestionLoadSequence();
            }, ms));
        }
    };
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start, { once: true });
    window.addEventListener('load', () => {
        if (isMooc1WorkPage(location.href) && shouldMountPanelInThisFrame()) {
            setTimeout(retryWorkPagePanel, 800);
        }
    }, { once: true });

    if (isMooc1WorkPage(location.href) && isTopWindow()) {
        [1200, 2500, 5000, 8000].forEach((ms) => setTimeout(() => {
            if (!shouldMountPanelInThisFrame()) return;
            if (document.getElementById('answer-helper-panel') || pluginLoadRunning) return;
            try { console.info('[路南云研习助手] dowork 补偿启动'); } catch {}
            forceClaimPanelOwnership(true);
            beginPluginLoadSequence();
        }, ms));
    }

    if (isNestedInFrame()) {
        setInterval(() => {
            if (!shouldMountPanelInThisFrame() && document.getElementById('answer-helper-panel')) {
                destroyPanelAndStop();
            }
            enforceSinglePanelInDocument();
        }, 1500);
    } else {
        setInterval(() => enforceSinglePanelInDocument(), 2000);
    }
}
bootPanel();


function isQuizPageDoc(doc) {
    try {
        if (doc.getElementById('form1') && doc.querySelector('#RightCon .newTestTitle')) return true;
        if (doc.querySelector('.newTestCon form#form1') && doc.querySelector('.ans-cc')) return true;
        if (doc.querySelector('#form1 input[id^="answertype"]')) return true;
        if (doc.querySelector('.TiMu, .singleQuesId, .Zy_TItle, ul.Zy_ulTop')) return true;
    } catch {}
    return false;
}


function collectQuizQuestions(doc) {
    const questions = [];
    try {

        const typeInputs = doc.querySelectorAll('input[id^="answertype"]');
        typeInputs.forEach((inp) => {
            try {
                const id = inp.id.replace('answertype', '');
                const qid = id.trim();
                const block = doc.querySelector(`.singleQuesId[data="${qid}"]`) || inp.closest('.TiMu') || doc;
                const typeVal = (inp.value || '').trim();
                let type = '';
                if (typeVal === '0') type = 'single';
                else if (typeVal === '1') type = 'multiple';
                else if (typeVal === '3') type = 'judge';
                else if (typeVal === '2') type = 'blank';
                else if (typeVal === '4') type = 'short';
                else {
                    const hasTextInput = block.querySelector('input[type="text"], textarea, [contenteditable="true"], [id^="answerEditor"], iframe[id^="ueditor_"]');
                    type = hasTextInput ? 'short' : 'text';
                }

                const opts = [];
                const lis = block.querySelectorAll(`ul.Zy_ulTop li[onclick][qid="${qid}"]`);
                lis.forEach((li, idx) => {
                    const span = li.querySelector('.num_option, .num_option_dx');
                    const letter = span?.getAttribute('data') || String.fromCharCode(65 + idx);
                    const txt = readCxTextWithImagePlaceholders(li.querySelector('a.after') || li).trim();
                    opts.push(`${letter}. ${txt}`);
                });

                let qtext = '';
                const label = block.querySelector('.Zy_TItle .fontLabel') || block.querySelector('.Zy_TItle');
                if (label) qtext = readCxTextWithImagePlaceholders(label).replace(/\s+/g, ' ').trim();
                questions.push({ qid, type, question: qtext, options: opts, images: collectCxQuestionImages(block) });
            } catch {}
        });
    } catch {}
    return questions;
}


function getQuizDocUE(doc) {
    try {
        const win = (doc && doc.defaultView) || window;
        if (win && win.UE) return win.UE;
    } catch {}
    try {
        if (typeof UE !== 'undefined') return UE;
    } catch {}
    return null;
}

async function waitForQuizEditorInstance(doc, editorId, timeoutMs = 5000) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
        try {
            const UERef = getQuizDocUE(doc);
            if (UERef && typeof UERef.getEditor === 'function') {
                const editor = UERef.getEditor(editorId);
                if (editor) return editor;
            }
        } catch {}
        await new Promise(r => setTimeout(r, 120));
    }
    return null;
}

async function waitForUeEditorReady(editor, timeoutMs = 4000) {
    if (!editor) return false;
    try {
        if (editor.isReady) return true;
    } catch {}
    return await new Promise((resolve) => {
        let done = false;
        const finish = (ok) => {
            if (done) return;
            done = true;
            resolve(!!ok);
        };
        try {
            if (typeof editor.ready === 'function') {
                editor.ready(() => finish(true));
            }
        } catch {}
        setTimeout(() => {
            try {
                finish(!!editor.isReady);
            } catch {
                finish(false);
            }
        }, timeoutMs);
    });
}

async function prewarmQuizEditors(doc) {
    try {
        const areas = Array.from(doc.querySelectorAll('[id^="answerEditor"]'));
        if (!areas.length) return;
        for (let i = 0; i < areas.length; i++) {
            const area = areas[i];
            const editor = await waitForQuizEditorInstance(doc, area.id, 5000);
            if (!editor) {
                addLog(`编辑器未就绪：${area.id}`, 'warning');
                continue;
            }
            const ready = await waitForUeEditorReady(editor, 5000);
            if (!ready) {
                addLog(`编辑器初始化超时：${area.id}`, 'warning');
                continue;
            }
            if (i === 0) await new Promise(r => setTimeout(r, 150));
        }
        const body = doc.body;
        if (body && body.dataset.cxQuizEditorWarmDelayDone !== '1') {
            await new Promise(r => setTimeout(r, 3000));
            body.dataset.cxQuizEditorWarmDelayDone = '1';
        }
    } catch (e) {
        addLog(`预热章节测验编辑器失败: ${e.message}`, 'warning');
    }
}

async function setQuizEditorValue(doc, textareaEl, value) {
    const val = String(value || '').trim();
    if (!textareaEl || !val) return false;
    return writeUeEditorContent(doc, textareaEl.id, val, textareaEl.closest('.singleQuesId, .questionLi, .TiMu, .question'));
}

async function fillQuizAnswer(doc, qid, type, answer) {
    try {
        const block = doc.querySelector(`.singleQuesId[data="${qid}"]`) || doc;
        if (!block) return false;
        if (type === 'single' || type === 'multiple' || type === 'judge') {
            let letters = [];
            if (type === 'multiple') {
                letters = (answer || '').toUpperCase().split(/[,，、\s]+/).filter(Boolean);
            } else if (type === 'judge') {
                const val = String(answer || '').trim().toLowerCase();

                if (/^a$|对|true|正确/.test(val)) letters = ['A'];
                else if (/^b$|错|false|错误/.test(val)) letters = ['B'];
                else if (/^t$/.test(val)) letters = ['A'];
                else if (/^f$/.test(val)) letters = ['B'];
                else letters = [(val.match(/[ab]/i) || ['A'])[0].toUpperCase()];
            } else {
                const m = String(answer || '').toUpperCase().match(/[A-Z]/g);
                letters = m ? m : [];
            }

            const ul = block.querySelector('ul.Zy_ulTop');
            if (!ul) return false;


            letters.forEach((L) => {
                let target = null;
                if (type === 'judge') {

                    const dataVal = (L === 'A') ? 'true' : 'false';
                    target = ul.querySelector(`li .num_option[data='${dataVal}'], li .num_option_dx[data='${dataVal}']`)
                          || ul.querySelector(`li .num_option[data='${L}'], li .num_option_dx[data='${L}']`);
                } else {
                    target = ul.querySelector(`li .num_option[data='${L}'], li .num_option_dx[data='${L}']`);
                }
                if (target) {
                    const li = target.closest('li');
                    safeClick(li);
                }
            });


            const hidden = doc.getElementById(`answer${qid}`);
            if (hidden) {
                const want = (type === 'judge')
                    ? (letters[0] === 'A' ? 'true' : 'false')
                    : letters.join('');

                if (!hidden.value || (type !== 'multiple' && hidden.value.toLowerCase() !== want)) {
                    hidden.value = want;

                    const spans = ul.querySelectorAll(`.choice${qid}`);
                    spans.forEach(s => s.classList.remove('check_answer', 'check_answer_dx'));
                    letters.forEach((L) => {
                        let sel = null;
                        if (type === 'judge') {
                            const dv = (L === 'A') ? 'true' : 'false';
                            sel = ul.querySelector(`.choice${qid}[data='${dv}']`) || ul.querySelector(`.choice${qid}[data='${L}']`);
                        } else {
                            sel = ul.querySelector(`.choice${qid}[data='${L}']`);
                        }
                        if (sel) {
                            const isMulti = !!ul.querySelector('.num_option_dx');
                            sel.classList.add(isMulti ? 'check_answer_dx' : 'check_answer');
                            const li = sel.closest('li');
                            if (li) {
                                li.setAttribute('aria-checked', 'true');
                                li.setAttribute('aria-pressed', 'true');
                            }
                        }
                    });
                }
            }
            tryMarkAnswerSheetAnswered(doc, block);
            return true;
        }
        else if (type === 'blank') {

            const answers = String(answer || '').split(/[,，;；、]\s*/).map(s => s.trim()).filter(Boolean);

            const ueAreas = Array.from(block.querySelectorAll('[id^="answerEditor"]'));
            for (let i = 0; i < ueAreas.length; i++) {
                const ta = ueAreas[i];
                const val = answers[i] || '';
                if (!val) continue;
                await setQuizEditorValue(doc, ta, val);
                if (i === 0) await new Promise(r => setTimeout(r, 120));
            }

            const inputs = [
                ...block.querySelectorAll('input[type="text"]'),
                ...block.querySelectorAll('textarea:not([id^="answerEditor"])')
            ];
            inputs.forEach((el, i) => {
                const val = answers[i] || '';
                if (!val) return;
                try {
                    const tag = (el.tagName || '').toLowerCase();
                    if (tag === 'input' || tag === 'textarea') {
                        setInputValueAndTrigger(el, val);
                    }
                } catch {}
            });

            if (!ueAreas.length) {
                const hidden = doc.getElementById(`answer${qid}`);
                if (hidden) {
                    hidden.value = answers.join(' ');
                    try { hidden.dispatchEvent(new Event('change', { bubbles: true })); } catch {}
                    simulateEnterKey(hidden);
                }
                tryMarkAnswerSheetAnswered(doc, block, { skipHidden: true });
            }
            return true;
        }
        else if (type === 'text' || type === 'short' || type === 'essay' || type === 'writing') {

            const val = String(answer || '').trim();
            if (!val) return false;

            const ueAreas = Array.from(block.querySelectorAll('[id^="answerEditor"]'));
            for (let i = 0; i < ueAreas.length; i++) {
                const ta = ueAreas[i];
                await setQuizEditorValue(doc, ta, val);
                if (i === 0) await new Promise(r => setTimeout(r, 120));
            }

            if (!ueAreas.length) {
                const inputs = [
                    ...block.querySelectorAll('textarea:not([id^="answerEditor"])'),
                    ...block.querySelectorAll('input[type="text"]')
                ];
                inputs.forEach((el) => {
                    try {
                        const tag = (el.tagName || '').toLowerCase();
                        if (tag === 'input' || tag === 'textarea') {
                            setInputValueAndTrigger(el, val);
                        }
                    } catch {}
                });

                const hidden = doc.getElementById(`answer${qid}`);
                if (hidden) {
                    hidden.value = val;
                    try { hidden.dispatchEvent(new Event('change', { bubbles: true })); } catch {}
                    simulateEnterKey(hidden);
                }
                tryMarkAnswerSheetAnswered(doc, block, { skipHidden: true });
            }
            return true;
        }
        return false;
    } catch { return false; }
}


function findAndClickQuizSubmitButton(doc) {
    try {
        const targetWindow = doc.defaultView || window;


        const chaoxingSubmitMethods = [

            () => {
                if (typeof targetWindow.btnBlueSubmit === 'function') {
                    targetWindow.btnBlueSubmit();
                    return true;
                }
                return false;
            },

            () => {
                if (typeof targetWindow.submitCheckTimes === 'function') {
                    targetWindow.submitCheckTimes();
                    return true;
                }
                return false;
            },

            () => {
                if (typeof targetWindow.submitWork === 'function') {
                    targetWindow.submitWork();
                    return true;
                }
                return false;
            },

            () => {
                const forms = doc.querySelectorAll('form');
                for (const form of forms) {
                    const formAction = form.action || '';
                    if (formAction.includes('work') || formAction.includes('quiz') || formAction.includes('submit')) {
                        try {
                            form.submit();
                            return true;
                        } catch (e) {
                            addLog(`提交失败: ${e.message}`, 'error');
                        }
                    }
                }
                return false;
            }
        ];


        for (const method of chaoxingSubmitMethods) {
            try {
                if (method()) return true;
            } catch (e) {
                addLog(`提交失败: ${e.message}`, 'error');
            }
        }


        const submitSelectors = [
            'input[type="submit"][value*="提交"]',
            'button[type="submit"]',
            'input[value="提交答案"]',
            'input[value="提交"]',
            'button[onclick*="submit"]',
            'button[onclick*="btnBlueSubmit"]',
            'button[onclick*="submitCheckTimes"]',
            '.submit-btn',
            '.btn-submit',
            '#submit',
            '.submit',
            'input[id*="submit"]',
            'button[id*="submit"]',
            'a[onclick*="submit"]',
            'input[onclick*="tijiao"]',
            'button[onclick*="tijiao"]'
        ];

        for (const selector of submitSelectors) {
            const submitBtn = doc.querySelector(selector);
            if (submitBtn && !submitBtn.disabled && !submitBtn.classList.contains('disabled')) {
                try {

                    const onclick = submitBtn.getAttribute('onclick');
                    if (onclick) {
                        try {

                            const func = new targetWindow.Function(onclick);
                            func.call(submitBtn);
                            return true;
                        } catch (e) {
                            addLog(`提交失败: ${e.message}`, 'error');
                        }
                    }


                    if (safeClick(submitBtn)) {
                        return true;
                    }
                } catch (e) {
                    addLog(`提交失败: ${e.message}`, 'error');
                }
            }
        }


        const clickableElements = Array.from(doc.querySelectorAll('input, button, a, span, div'));
        for (const el of clickableElements) {
            const text = (el.textContent || el.value || '').trim();
            if (/^(提交|提交答案|完成|确认提交)$/.test(text)) {
                try {
                    const onclick = el.getAttribute('onclick');
                    if (onclick) {
                        try {
                            const func = new targetWindow.Function(onclick);
                            func.call(el);
                            return true;
                        } catch (e) {
                            addLog(`提交失败: ${e.message}`, 'error');
                        }
                    }

                    if (safeClick(el)) {
                        return true;
                    }
                } catch (e) {
                    addLog(`提交失败: ${e.message}`, 'error');
                }
            }
        }

        addLog('未找到章节测验提交按钮', 'error');
        return false;
    } catch (e) {
        addLog(`查找提交按钮失败: ${e.message}`, 'error');
        return false;
    }
}


function validateAndFixSubmitParams(doc) {
    try {
        const targetWindow = doc.defaultView || window;


        if (typeof targetWindow.workRelationId === 'undefined') {

            const workIdInputs = doc.querySelectorAll('input[name*="workRelationId"], input[id*="workRelationId"]');
            if (workIdInputs.length > 0) {
                targetWindow.workRelationId = workIdInputs[0].value;
            }
        }


        if (typeof targetWindow.courseId === 'undefined') {
            const courseIdInputs = doc.querySelectorAll('input[name*="courseId"], input[id*="courseId"]');
            if (courseIdInputs.length > 0) {
                targetWindow.courseId = courseIdInputs[0].value;
            }
        }


        if (typeof targetWindow.classId === 'undefined') {
            const classIdInputs = doc.querySelectorAll('input[name*="classId"], input[id*="classId"]');
            if (classIdInputs.length > 0) {
                targetWindow.classId = classIdInputs[0].value;
            }
        }


        const questions = doc.querySelectorAll('[class*="TiMu"], [class*="timu"]');
        questions.forEach((q, index) => {
            const qid = q.getAttribute('id') || `question_${index}`;
            let answerInput = doc.querySelector(`input[name="answer${qid}"], input[id="answer${qid}"]`);

            if (!answerInput) {

                answerInput = doc.createElement('input');
                answerInput.type = 'hidden';
                answerInput.name = `answer${qid}`;
                answerInput.id = `answer${qid}`;
                q.appendChild(answerInput);
            }
        });

        addLog('提交参数验证完成', 'info');
        return true;
    } catch (e) { addLog(`提交参数检查失败: ${e.message}`, 'error'); return false; }
}


async function handleSubmitConfirmDialog(doc, timeoutMs = 3000) {
    const startTime = Date.now();

    while (Date.now() - startTime < timeoutMs) {
        try {

            const confirmDialogSelectors = [
                '.popDiv', '.modal', '.dialog', '.alert',
                '.layui-layer', '.confirm-dialog', '.submit-confirm',
                '[class*="confirm"]', '[class*="dialog"]', '[class*="modal"]'
            ];

            for (const selector of confirmDialogSelectors) {
                const dialog = doc.querySelector(selector);
                if (dialog && dialog.style.display !== 'none' &&
                    (dialog.textContent.includes('确认提交') ||
                     dialog.textContent.includes('提交') ||
                     dialog.textContent.includes('确定'))) {

                    const confirmButtonSelectors = [
                        'button[onclick*="submit"]', 'button[value*="提交"]',
                        'button[value*="确定"]', 'button[value*="确认"]',
                        'input[type="button"][value*="提交"]',
                        'input[type="button"][value*="确定"]',
                        'input[type="button"][value*="确认"]',
                        '.confirm-btn', '.submit-btn', '.ok-btn',
                        'button:contains("提交")', 'button:contains("确定")',
                        'button:contains("确认")', 'a[onclick*="submit"]'
                    ];


                    for (const btnSelector of confirmButtonSelectors) {
                        const confirmBtn = dialog.querySelector(btnSelector) ||
                                         doc.querySelector(`${selector} ${btnSelector}`);

                        if (confirmBtn && !confirmBtn.disabled) {
                            try {

                                const onclick = confirmBtn.getAttribute('onclick');
                                if (onclick) {
                                    const targetWindow = doc.defaultView || window;
                                    const func = new targetWindow.Function(onclick);
                                    func.call(confirmBtn);
                                    return true;
                                }


                                if (safeClick(confirmBtn)) {
                                    return true;
                                }
                            } catch (e) {
                                addLog(`确认提交失败: ${e.message}`, 'error');
                            }
                        }
                    }


                    const allButtons = dialog.querySelectorAll('button, input[type="button"], a');
                    for (const btn of allButtons) {
                        const text = (btn.textContent || btn.value || '').trim();
                        if (/^(提交|确定|确认|OK)$/.test(text)) {
                            try {
                                if (safeClick(btn)) {
                                    return true;
                                }
                            } catch (e) {
                                addLog(`确认提交失败: ${e.message}`, 'error');
                            }
                        }
                    }
                }
            }
        } catch (e) {

        }

        await new Promise(r => setTimeout(r, 200));
    }

    return false;
}


async function waitForQuizSubmitCompletion(doc, timeoutMs = 5000) {
    const startTime = Date.now();
    const originalUrl = doc.location.href;

    while (Date.now() - startTime < timeoutMs) {
        try {

            const successIndicators = [
                '.success', '.alert-success', '.msg-success',
                '[class*="success"]', '[class*="complete"]',
                '*[text()*="提交成功"]', '*[text()*="完成"]'
            ];

            for (const selector of successIndicators) {
                const indicator = doc.querySelector(selector);
                if (indicator && indicator.textContent.includes('成功')) {
                    return true;
                }
            }


            if (doc.location.href !== originalUrl) {
                return true;
            }


            const nextStepSelectors = [
                'button[onclick*="next"]', 'a[onclick*="next"]',
                'input[value*="下一"]', 'button[value*="下一"]',
                '.next-btn', '.btn-next', '#next'
            ];

            for (const selector of nextStepSelectors) {
                if (doc.querySelector(selector)) {
                    return true;
                }
            }

        } catch (e) {

        }

        await new Promise(r => setTimeout(r, 200));
    }

    addLog('章节测验提交等待超时', 'error');
    return false;
}


async function autoAnswerQuizInDocument(doc) {
    try {
        if (!isStudyingChapters) return false;
        if (!isQuizPageDoc(doc)) return false;
        if (isQuizEffectivelyCompletedDoc(doc)) {
            markChapterQuizHandledForCurrentSection();
            return true;
        }

        await injectConsoleDecryptCode(doc);
        await prewarmQuizEditors(doc);
        const qs = collectQuizQuestions(doc);
        if (!qs || qs.length === 0) {
            if (isQuizEffectivelyCompletedDoc(doc)) {
                markChapterQuizHandledForCurrentSection();
                return true;
            }
            return false;
        }
        addLog('正在自动完成章节测验...', 'info');


        for (const q of qs) {
            if (!isStudyingChapters) return false;
            const promptInfo = { type: q.type, question: q.question || `题目 ${q.qid}`, options: q.options || [], images: q.images || [] };
            const ans = applyAnswerByAccuracy(promptInfo, await getAnswer(promptInfo));
            if (ans) {
                await fillQuizAnswer(doc, q.qid, q.type, ans);
            }
            await new Promise(r => setTimeout(r, 500));
        }

        addLog('章节测验答题完成，正在提交...', 'success');


        await new Promise(r => setTimeout(r, 1000));


        validateAndFixSubmitParams(doc);


        let submitSuccess = false;
        const targetWindow = doc.defaultView || window;


        try {

            const originalAlert = targetWindow.alert;
            targetWindow.alert = function(msg) {
                if (msg && msg.includes('code-1')) {
                    return;
                }
                return originalAlert.call(this, msg);
            };


            if (typeof targetWindow.btnBlueSubmit === 'function') {
                targetWindow.btnBlueSubmit();
                await new Promise(r => setTimeout(r, 1000));


                if (typeof targetWindow.submitCheckTimes === 'function') {
                    targetWindow.submitCheckTimes();
                }


                if (typeof targetWindow.noSubmit === 'function') {}

                submitSuccess = true;
            } else if (typeof targetWindow.submitWork === 'function') {
                targetWindow.submitWork();
                submitSuccess = true;
            } else {

                submitSuccess = findAndClickQuizSubmitButton(doc);
            }


        } catch (e) {
            addLog(`提交流程执行失败: ${e.message}`, 'error');

            submitSuccess = findAndClickQuizSubmitButton(doc);
        }

        if (submitSuccess) {
            await new Promise(r => setTimeout(r, 500));


            const confirmHandled = await handleSubmitConfirmDialog(doc, 3000);
            if (confirmHandled) {}

            const submitCompleted = await waitForQuizSubmitCompletion(doc, 8000);
            if (submitCompleted) {
                addLog('章节测验提交完成，准备跳转下一节...', 'success');
                markChapterQuizHandledForCurrentSection();


                await new Promise(r => setTimeout(r, 2000));


                if (isStudyingChapters) {
                    addLog('章节测验提交完成，准备跳转下一节', 'success');
                    scheduleSkipChapter(2000);
                }
            } else {
                markChapterQuizHandledForCurrentSection();

                await new Promise(r => setTimeout(r, 1500));
                if (isStudyingChapters) {
                    addLog('章节测验已提交，准备跳转', 'info');
                    scheduleSkipChapter(1500);
                }
            }
        } else {
            markChapterQuizHandledForCurrentSection();

            await new Promise(r => setTimeout(r, 1000));
            if (isStudyingChapters) {
                addLog('章节测验处理完成，准备跳转', 'info');
                scheduleSkipChapter(1500);
            }
        }

        return true;
    } catch (e) {

        return false;
    }
}
})();

// ==================== 路南云 API 专刷 — 独立刷课页 + 课程弹窗 ====================
(function CXApiBrushPageModule() {
'use strict';
const BRUSH_PAGE_URL = 'https://i.chaoxing.com/base/settings';
const href = location.href;
let host = '';
try { host = new URL(href).hostname; } catch { return; }

const isBrushHost = host === 'i.chaoxing.com' || host === 'mooc2-ans.chaoxing.com';
if (!isBrushHost) return;

const isBrushPage = href.includes('base/settings');
const isCourseStu = host === 'mooc2-ans.chaoxing.com' && href.includes('/mycourse/stu?');
const isIHome = host === 'i.chaoxing.com' && !isBrushPage;

if (!isBrushPage && !isCourseStu && !isIHome) return;

unsafeWindow.__cxOpenBrushPage = function (url) {
    window.open(url || BRUSH_PAGE_URL, '_blank');
};

if (isIHome) {
    initHomeBrushPopup();
    return;
}

let $ = null;

function getBrush$() {
    return (typeof unsafeWindow !== 'undefined' && unsafeWindow.$) ? unsafeWindow.$
        : (typeof unsafeWindow !== 'undefined' && unsafeWindow.jQuery) ? unsafeWindow.jQuery
        : (typeof jQuery !== 'undefined' ? jQuery : null);
}

function loadExternalScript(url) {
    return new Promise((resolve, reject) => {
        if (document.querySelector('script[data-cx-brush-src="' + url + '"]')) { resolve(); return; }
        const s = document.createElement('script');
        s.src = url;
        s.dataset.cxBrushSrc = url;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error('脚本加载失败: ' + url));
        (document.head || document.documentElement).appendChild(s);
    });
}

function hasBrushMd5() {
    return (typeof unsafeWindow !== 'undefined' && typeof unsafeWindow.md5 === 'function')
        || (typeof md5 === 'function');
}

async function ensureBrushDeps() {
    if (!getBrush$()) {
        await loadExternalScript('https://lib.baomitu.com/jquery/3.6.0/jquery.min.js');
    }
    if (!hasBrushMd5()) {
        await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/blueimp-md5/2.19.0/js/md5.min.js');
    }
    $ = getBrush$();
    return $ && hasBrushMd5();
}

async function startBrushModuleWhenReady() {
    try {
        if (!(await ensureBrushDeps())) return;
        if (isBrushPage) initBrushPage();
        else if (isCourseStu) initCoursePopup();
    } catch (e) {
        try { console.warn('[路南云研习助手] 刷课模块依赖加载失败', e); } catch {}
    }
}

startBrushModuleWhenReady();

let courseList = [];
let uid = '';
let apiRunning = false;
let layui, layer, form;
const ua_str = (() => {
    const chars = 'qwertyuioplkjhgfdsazxcvbnm1234567890';
    let s = '';
    for (let i = 0; i < 32; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return s;
})();

function getEl(id) { return document.getElementById(id); }
function getPattern() { return getEl('cx-brush-pattern')?.value || '1'; }
function getBeisu() { return parseInt(getEl('cx-brush-beisu')?.value || '1', 10) || 1; }

function pageLog(text, type) {
    const log = getEl('cx-brush-log');
    if (!log) return;
    while (log.children.length > 14) log.removeChild(log.firstChild);
    const line = document.createElement('div');
    line.textContent = new Date().toLocaleString() + '  ' + text;
    if (type === 'err' || type === 'error') line.style.color = '#dc2626';
    log.appendChild(line);
    log.scrollTop = log.scrollHeight;
}

function setProgress(pct) {
    const wrap = getEl('cx-brush-progress-wrap');
    const bar = getEl('cx-brush-progress-bar');
    const txt = getEl('cx-brush-progress-text');
    if (wrap) wrap.style.display = 'block';
    const p = Math.max(0, Math.min(100, ~~pct));
    if (bar) bar.style.width = p + '%';
    if (txt) txt.textContent = p + '%';
}

function requests(url, data, type) {
    type = type || 'get';
    return new Promise((resolve) => {
        GM_xmlhttpRequest({
            method: type,
            url: url,
            data: data || '',
            headers: {
                'User-Agent': 'User-Agent: Dalvik/2.1.0 (Linux; U; Android 11) com.chaoxing.mobile/ChaoXingStudy_3_5.1.4_android_phone_614_74 (@Kalimdor)_' + ua_str,
                'X-Requested-With': 'XMLHttpRequest',
                'Sec-Fetch-Site': 'same-origin',
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                host: 'mooc1-1.chaoxing.com'
            },
            onload(xhr) {
                try {
                    const obj = $.parseJSON(xhr.responseText) || {};
                    if (obj.error && layer) {
                        layer.msg('请使用电脑浏览器完成验证码');
                        layer.open({
                            type: 0,
                            title: '验证码',
                            area: ['420px', '240px'],
                            content: '<img src="' + obj.verify_png_path + '"/><br/><input type="text" class="cx-code-input" placeholder="4位验证码"/><button type="button" id="cx-brush-code-btn">验证</button>'
                        });
                        $('#cx-brush-code-btn').on('click', function () {
                            const code = $('.cx-code-input').val();
                            if (code && code.length === 4) window.open(obj.verify_path + '&ucode=' + code);
                        });
                    }
                    resolve(obj);
                } catch (e) {
                    resolve(xhr.responseText);
                }
            },
            onerror() { resolve({}); }
        });
    });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function cxMd5(str) {
    if (typeof unsafeWindow !== 'undefined' && typeof unsafeWindow.md5 === 'function') return unsafeWindow.md5(str);
    if (typeof md5 === 'function') return md5(str);
    throw new Error('md5 未加载');
}

function get_enc(clazzid, jobid, objectId, playingTime, duration) {
    const str = '[' + clazzid + '][' + uid + '][' + jobid + '][' + objectId + '][' + (playingTime * 1000) + '][d_yHJ!$pdA~5][' + (duration * 1000) + '][0_' + duration + ']';
    return cxMd5(str);
}

async function video_p(clazzid, jobid, objectId, playingTime, duration, cpi, dtoken, otherInfo, rt, module) {
    const enc = get_enc(clazzid, jobid, objectId, playingTime, duration);
    const dtype = (module || '').includes('audio') ? 'Audio' : 'Video';
    const url = 'https://mooc1-api.chaoxing.com/multimedia/log/a/' + cpi + '/' + dtoken +
        '?otherInfo=' + otherInfo + '&playingTime=' + playingTime + '&duration=' + duration +
        '&akid=null&jobid=' + jobid + '&clipTime=0_' + duration + '&clazzId=' + clazzid +
        '&objectId=' + objectId + '&userid=' + uid + '&isdrag=4&enc=' + enc + '&rt=' + (rt || '0.9') +
        '&dtype=' + dtype + '&view=json';
    const obj = await requests(url);
    if (obj.isPassed === undefined) pageLog('视频进度保存失败', 'err');
    return obj.isPassed;
}

async function video_s(objectId, cpi, clazzid, jobid, otherInfo, rt, module) {
    const obj = await requests('https://mooc1-1.chaoxing.com/ananas/status/' + objectId + '?k=&flag=normal&');
    const duration = obj.duration;
    const dtoken = obj.dtoken;
    if (!duration) { pageLog('无法获取视频时长', 'err'); return; }

    let num = 0;
    for (let playingTime = 0; playingTime <= duration; playingTime += getBeisu()) {
        setProgress((playingTime / duration) * 100);
        pageLog('刷视频中 ' + playingTime + ' / ' + duration + ' 秒');
        await sleep(1000);
        const beisu = getBeisu();
        if (num % ~~(60 / beisu) === 0) {
            pageLog('提交进度…');
            const passed = await video_p(clazzid, jobid, objectId, playingTime, duration, cpi, dtoken, otherInfo, rt, module);
            if (passed && getPattern() !== '2') break;
        }
        num++;
    }
    let passed = await video_p(clazzid, jobid, objectId, duration, duration, cpi, dtoken, otherInfo, rt, module);
    while (!passed && getPattern() !== '2') {
        await sleep(1000);
        passed = await video_p(clazzid, jobid, objectId, duration, duration, cpi, dtoken, otherInfo, rt, module);
    }
    if (passed) pageLog('当前视频已完成', 'succ');
    const pw = getEl('cx-brush-progress-wrap');
    if (pw) pw.style.display = 'none';
}

async function document_s(jobid, knowledgeId, courseid, clazzid, jtoken) {
    const url = 'https://mooc1-2.chaoxing.com/ananas/job/document?jobid=' + jobid + '&knowledgeid=' + knowledgeId +
        '&courseid=' + courseid + '&clazzid=' + clazzid + '&jtoken=' + jtoken + '&_dc=' + Date.now();
    const obj = await requests(url);
    pageLog('文档: ' + (obj.msg || ''), obj.status ? 'succ' : 'err');
}

async function log_s(courseid, clazzid, cpi) {
    let obj = await requests('https://mooc1-2.chaoxing.com/visit/stucoursemiddle?courseid=' + courseid + '&clazzid=' + clazzid + '&vc=1&cpi=' + cpi);
    if (typeof obj === 'string' && obj.includes('/log/setlog')) {
        obj = await requests('https://fystat-ans.chaoxing.com/log/setlog' + obj.split('/log/setlog')[1].split('">')[0]);
        if (obj === "'success'") pageLog('已记录学习次数', 'succ');
    }
}

async function know_start(courseStartData) {
    for (const courseData of courseStartData) {
        pageLog('正在获取【' + courseData[0] + '】任务点');
        const gasUrl = 'https://mooc1-api.chaoxing.com/gas/clazz?id=' + courseData[2] + '&personid=' + courseData[3] +
            '&fields=id,bbsid,classscore,isstart,allowdownload,chatid,name,state,isthirdaq,isfiled,information,discuss,visiblescore,begindate,coursesetting.fields(id,courseid,hiddencoursecover,hiddenwrongset,coursefacecheck),course.fields(id,name,infocontent,objectid,app,bulletformat,mappingcourseid,imageurl,teacherfactor,jobcount,expandreadstate,knowledge.fields(id,name,indexOrder,parentnodeid,status,layer,label,jobcount,begintime,endtime,attachment.fields(id,type,objectid,extension).type(video)))&view=json';
        let obj = await requests(gasUrl);
        const courseKnowData = {};
        const knowlist = obj.data[0].course.data[0].knowledge.data.filter(function (value) {
            if (value.parentnodeid === 0) courseKnowData[value.id] = [];
            else {
                if (!courseKnowData[value.parentnodeid]) courseKnowData[value.parentnodeid] = [];
                courseKnowData[value.parentnodeid].push(value);
            }
            return true;
        });
        const knowlistId = [];
        for (const keys in courseKnowData) {
            for (const ids in courseKnowData[keys]) knowlistId.push(courseKnowData[keys][ids].id);
        }
        const data = 'courseid=' + courseData[1] + '&clazzid=' + courseData[2] + '&cpi=' + courseData[3] +
            '&nodes=' + knowlistId.join(',') + '&time=' + Date.now() + '&userid=' + uid + '&view=json';
        pageLog(getPattern() === '2' ? '补时长模式' : '筛选未完成任务点…');
        obj = await requests('https://mooc1-api.chaoxing.com/job/myjobsnodesmap', data, 'post');
        const unfinishlists = knowlist.filter(v =>
            (v.jobcount !== 0 && obj[v.id] && obj[v.id].unfinishcount !== 0) || getPattern() === '2'
        ).map(v => v.id);

        for (const val of knowlistId) {
            if (!unfinishlists.includes(val)) continue;
            const kUrl = 'https://mooc1-api.chaoxing.com/gas/knowledge?id=' + val + '&courseid=' + courseData[1] +
                '&fields=id,parentnodeid,indexorder,label,layer,name,begintime,createtime,lastmodifytime,status,jobUnfinishedCount,clickcount,openlock,card.fields(id,knowledgeid,title,knowledgeTitile,description,cardorder).contentcard(all)&view=json';
            obj = await requests(kUrl);
            await sleep(1000);
            const cardData = obj.data[0].card.data.map(value => {
                try {
                    return [value.cardorder, value.knowledgeid, $(value.description).find('iframe').attr('module')];
                } catch (e) { return []; }
            });
            await log_s(courseData[1], courseData[2], courseData[3]);
            for (const cardData1 of cardData) {
                const text = await requests('https://mooc1-api.chaoxing.com/knowledge/cards?clazzid=' + courseData[2] + '&courseid=' + courseData[1] +
                    '&knowledgeid=' + cardData1[1] + '&num=' + cardData1[0] + '&isPhone=0&control=true&cpi=' + courseData[3]);
                await sleep(1000);
                let result_json;
                try {
                    result_json = $.parseJSON('{' + text.split('mArg = {')[1].split('};')[0] + '}').attachments;
                } catch (e) {
                    pageLog('章节未开放', 'err');
                    break;
                }
                for (const val1 of result_json) {
                    if (val1.type === 'video') {
                        pageLog('视频: ' + val1.property.name);
                        await video_s(val1.objectId, courseData[3], courseData[2], val1.jobid, val1.otherInfo, val1.property.rt || '0.9', val1.property.module);
                    } else if (val1.type === 'document') {
                        pageLog('文档: ' + val1.property.name);
                        await document_s(val1.jobid || val1.property._jobid, cardData1[1], courseData[1], courseData[2], val1.jtoken);
                    } else if (val1.type === 'workid') {
                        pageLog('章节测验请在学习页用助手完成', 'err');
                    }
                }
            }
        }
    }
    pageLog('全部任务处理完成', 'succ');
    apiRunning = false;
    const btn = getEl('cx-brush-start');
    if (btn) { btn.disabled = false; btn.textContent = '开始刷课'; }
}

async function loadCourses() {
    const sel = getEl('cx-brush-course');
    if (!sel) return;
    try { uid = (document.cookie.match(/UID=([^;]+)/) || [])[1]; } catch (e) {}
    if (!uid) { pageLog('请先登录学习通', 'err'); return; }
    const obj = await requests('https://mooc1-api.chaoxing.com/mycourse/backclazzdata?view=json&mcode=');
    sel.innerHTML = '<option value="0">全部课程</option>';
    courseList = (obj.channelList || []).map(value => {
        if (value.content && value.content.course) {
            const c = value.content.course.data[0];
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.textContent = c.name;
            sel.appendChild(opt);
            return [c.name, c.id, value.key, value.cpi];
        }
        return [0, 0, 0, 0];
    });
    if (form) form.render('select');
    pageLog('已加载 ' + courseList.filter(c => c[0]).length + ' 门课程', 'succ');
}

async function startBrush() {
    if (apiRunning) return;
    if (!courseList.length) await loadCourses();
    const val = getEl('cx-brush-course')?.value || '0';
    const data = courseList.filter(v => v[0] && (v[1].toString() === val || val === '0'));
    if (!data.length) { pageLog('没有可刷课程', 'err'); return; }
    apiRunning = true;
    const btn = getEl('cx-brush-start');
    if (btn) { btn.disabled = true; btn.textContent = '刷课中…'; }
    try { await know_start(data); } catch (e) {
        pageLog('刷课出错: ' + (e.message || e), 'err');
        apiRunning = false;
        if (btn) { btn.disabled = false; btn.textContent = '开始刷课'; }
    }
}

function buildBrushPage() {
    document.body.innerHTML = `
<div class="cx-brush-page">
<div class="cx-brush-card">
<h1>路南云 · API 专刷视频</h1>
<p class="cx-brush-desc">批量刷视频/文档。章节测验请返回 mooc1 学习页使用研习助手。</p>
<form class="layui-form" id="cx-brush-form">
  <div class="layui-form-item"><label class="layui-form-label">模式</label><div class="layui-input-block"><select id="cx-brush-pattern"><option value="1">正常模式</option><option value="2">补时长</option></select></div></div>
  <div class="layui-form-item"><label class="layui-form-label">倍速</label><div class="layui-input-block"><select id="cx-brush-beisu"><option value="1">1倍速</option><option value="2">2倍速</option><option value="4">4倍速</option></select></div></div>
  <div class="layui-form-item"><label class="layui-form-label">课程</label><div class="layui-input-block"><select id="cx-brush-course"><option value="0">全部课程</option></select></div></div>
  <div class="layui-form-item"><div class="layui-input-block"><button type="button" id="cx-brush-start" class="layui-btn layui-btn-danger">开始刷课</button></div></div>
</form>
<div id="cx-brush-progress-wrap" style="display:none;margin:14px 0;"><div style="height:4px;background:#e8e8ea;border-radius:2px;overflow:hidden;"><div id="cx-brush-progress-bar" style="height:100%;width:0;background:#18181b;border-radius:2px;transition:width 240ms ease;"></div></div><span id="cx-brush-progress-text" style="display:block;margin-top:6px;font-size:11px;color:#9a9aa2;">0%</span></div>
<div id="cx-brush-log" class="cx-brush-log"></div>
</div>
</div>`;
    if (!document.getElementById('cx-brush-style')) {
        const st = document.createElement('style');
        st.id = 'cx-brush-style';
        st.textContent = [
            '.cx-brush-page{min-height:100vh;margin:0;padding:56px 16px;box-sizing:border-box;background:#fafafa;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Microsoft YaHei","Segoe UI",Roboto,Arial,sans-serif;color:#18181b;-webkit-font-smoothing:antialiased}',
            '.cx-brush-card{max-width:520px;margin:0 auto;padding:28px;background:#fff;border:1px solid #e4e4e7;border-radius:12px}',
            '.cx-brush-card h1{margin:0 0 6px;font-size:17px;font-weight:600;letter-spacing:.2px;color:#18181b}',
            '.cx-brush-desc{margin:0 0 22px;font-size:12px;line-height:1.6;color:#71717a}',
            '.cx-brush-card .layui-form-label{width:56px;padding:8px 0;font-size:12px;color:#71717a;text-align:left}',
            '.cx-brush-card .layui-input-block{margin-left:64px}',
            '.cx-brush-card .layui-form-item{margin-bottom:14px}',
            '.cx-brush-card .layui-btn{height:34px;line-height:34px;padding:0 18px;border-radius:8px;background:#18181b;color:#fff;font-size:12px;font-weight:500;border:none;transition:background 160ms ease}',
            '.cx-brush-card .layui-btn:hover{background:#27272a;color:#fff}',
            '.cx-brush-card .layui-btn-danger{background:#18181b}',
            '.cx-brush-card .layui-input,.cx-brush-card .layui-select{height:34px;border:1px solid #e4e4e7;border-radius:8px;background:#fff;font-size:12px;color:#18181b;transition:border-color 160ms ease}',
            '.cx-brush-card .layui-input:focus,.cx-brush-card .layui-select:focus{border-color:#18181b}',
            '.cx-brush-card .layui-form-select dl{border:1px solid #e4e4e7;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.08);font-size:12px}',
            '.cx-brush-card .layui-form-select dl dd.layui-this{background:#f4f4f5;color:#18181b}',
            '.cx-brush-log{max-height:220px;overflow-y:auto;margin-top:16px;padding:10px 12px;background:#fafafa;border:1px solid #ececee;border-radius:8px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:1.7;color:#52525b}',
            '.cx-brush-log div{word-break:break-word}',
            '.cx-brush-log::-webkit-scrollbar{width:6px}',
            '.cx-brush-log::-webkit-scrollbar-thumb{background:#d4d4d8;border-radius:3px}'
        ].join('');
        document.head.appendChild(st);
    }
}

function initBrushPage() {
    buildBrushPage();
    $('head').append('<link href="https://lib.baomitu.com/layui/2.6.8/css/layui.css" rel="stylesheet"/>');
    $.getScript('https://lib.baomitu.com/layui/2.6.8/layui.js', function () {
        layui = unsafeWindow.layui;
        layer = unsafeWindow.layer;
        form = layui.form;
        form.render();
        getEl('cx-brush-start')?.addEventListener('click', startBrush);
        pageLog('路南云刷课页已就绪');
        loadCourses();
    });
}

function initCoursePopup() {
    const $w = unsafeWindow;
    const params = Object.fromEntries(new URLSearchParams($w.location.search));
    const entrance = () => {
        const q = 'classid=' + encodeURIComponent(params.clazzid || params.classid || '') +
            '&courseid=' + encodeURIComponent(params.courseid || params.courseId || '') +
            '&cpi=' + encodeURIComponent(params.cpi || '');
        $w.open(BRUSH_PAGE_URL + '?' + q, '_blank');
    };
    setTimeout(() => {
        const $ = $w.jQuery || $w.$;
        if (!$ || !$('.coursenoticepop').length) return;
        const html = `<div class="popDiv course-pop"><div class="popHead"><a class="popClose fr" href="javascript:;"><img src="/mooc2-ans/images/popClose.png" class="closecoursepop" style="display:none;"></a><p class="fl fs18 colorDeep">路南云 · API 专刷视频</p></div><div class="het60"></div><div class="course-content-dialog"><ul class="course-details"><li><div class="right-box"><div class="text-box"><p class="text1">可在新页面批量刷视频/文档，章节测验请用研习助手。</p></div></div></li></ul><div style="height:70px;"></div><div class="bottom-div"><div class="start-study" id="cx-brush-popup-go">打开刷课页</div>&ensp;&ensp;&ensp;<div class="start-study" id="cx-brush-popup-cancel">取消</div></div></div></div>`;
        $('.coursenoticepop').empty().html(html);
        $('#cx-brush-popup-go').on('click', entrance);
        $('#cx-brush-popup-cancel').on('click', () => { $('.closecoursepop').hide(); $('.coursenoticepop').hide(); });
        $('.closecoursepop').show();
        $('.coursenoticepop').show();
    }, 1000);
}

function initHomeBrushPopup() {
    if (document.getElementById('cx-brush-home-popup')) return;
    try {
        if (sessionStorage.getItem('cx_brush_home_popup_dismissed')) return;
    } catch {}
    const mask = document.createElement('div');
    mask.id = 'cx-brush-home-popup';
    mask.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.32);z-index:999998;display:flex;align-items:center;justify-content:center;-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);';
    mask.innerHTML =
        '<div style="background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:26px 24px;max-width:400px;width:90%;box-shadow:0 8px 32px rgba(0,0,0,.10);text-align:center;font-family:-apple-system,BlinkMacSystemFont,\'SF Pro Text\',\'PingFang SC\',\'Microsoft YaHei\',\'Segoe UI\',Arial,sans-serif;">' +
            '<h3 style="margin:0 0 10px;font-size:15px;font-weight:600;letter-spacing:.2px;color:#18181b;">路南云 · API 专刷视频</h3>' +
            '<p style="margin:0 0 20px;font-size:12px;color:#5f5f68;line-height:1.7;">批量刷视频/文档请打开专刷页面；章节测验请进入 mooc1 学习页使用答题功能。</p>' +
            '<button id="cx-brush-home-go" type="button" style="padding:8px 18px;border:1px solid #18181b;border-radius:8px;background:#18181b;color:#fff;font-size:12px;font-weight:500;cursor:pointer;margin-right:10px;transition:background 160ms ease;">打开刷课页</button>' +
            '<button id="cx-brush-home-close" type="button" style="padding:8px 18px;border:1px solid #e4e4e7;border-radius:8px;background:#fff;color:#5f5f68;font-size:12px;cursor:pointer;transition:background 160ms ease,border-color 160ms ease;" onmouseover="this.style.background=\'#fafafa\';this.style.borderColor=\'#d4d4d8\'" onmouseout="this.style.background=\'#fff\';this.style.borderColor=\'#e4e4e7\'">关闭</button>' +
        '</div>';
    document.body.appendChild(mask);
    mask.querySelector('#cx-brush-home-go')?.addEventListener('click', () => {
        window.open(BRUSH_PAGE_URL, '_blank');
        try { sessionStorage.setItem('cx_brush_home_popup_dismissed', '1'); } catch {}
        mask.remove();
    });
    mask.querySelector('#cx-brush-home-close')?.addEventListener('click', () => {
        try { sessionStorage.setItem('cx_brush_home_popup_dismissed', '1'); } catch {}
        mask.remove();
    });
}
})();

})();

// ============================================================================
// 模块二：智慧树刷课助手（原作者：叶屿，GPL-3.0）—— 仅在智慧树 / Polymas 运行
// 来源：https://scriptcat.org/scripts/code/6016/
// ============================================================================


(function () {
    'use strict';
    // 融合后仅在智慧树 / Polymas 域名运行，避免影响学习通页面
    if (!/(^|\.)zhihuishu\.com$/i.test(location.hostname) && !/(^|\.)polymas\.com$/i.test(location.hostname)) return;
    // 模块一的同名常量位于独立 IIFE，这里必须自行声明，否则智慧树页会 ReferenceError。
    const IS_ZHS_PLATFORM = true;

    const readReceivedExamStem = watchRenderedExamData();

    // 仅观察当前作答页正常收到的试卷响应，用题目身份和可见选项确认当前题。
    function watchRenderedExamData() {
        const currentRoute = () => {
            if (location.hostname !== 'onlineexamh5new.zhihuishu.com' || location.pathname !== '/stuExamWeb.html') return '';
            return /^#\/webExamList\/(?:dohomework|doexamination)(?:\/|\?|$)/.test(location.hash) ? location.href : '';
        };
        if (location.hostname !== 'onlineexamh5new.zhihuishu.com' || location.pathname !== '/stuExamWeb.html' ||
            typeof unsafeWindow === 'undefined') return () => '';

        const xhrPrototype = unsafeWindow.XMLHttpRequest?.prototype;
        const send = xhrPrototype?.send;
        if (typeof send !== 'function') return () => '';

        let received = null;
        let requestSequence = 0;
        let routeGeneration = 0;
        const questionLocations = {
            dohomework: 'https://studentexam-api.zhihuishu.com/studentExam/gateway/t/v1/student/doHomework',
            doexamination: 'https://taurusexam-api.zhihuishu.com/taurusExam/gateway/t/v1/student/doExam',
        };
        const plainText = (value, limit) => {
            if (typeof value !== 'string' || value.length > limit || /<(?:img|svg|canvas|video|audio|math|iframe|object|embed)\b/i.test(value)) return '';
            // template 内容不挂载，题库格式中的标签只用于取纯文本。
            const template = document.createElement('template');
            template.innerHTML = value;
            template.content.querySelectorAll('script, style, template, [hidden], [aria-hidden="true"]').forEach(node => node.remove());
            return (template.content.textContent || '').replace(/\s+/g, ' ').trim();
        };
        const optionKey = text => text.normalize('NFKC').trim().replace(/^[A-Z][.、\s]+/i, '')
            .replace(/\s+/g, '').replace(/[,.。?:!;]$/, '');
        const receive = (xhr, route, sequence, generation) => {
            if (generation !== routeGeneration) return;
            if (route !== currentRoute() || xhr.status !== 200 || received?.route === route && sequence < received.sequence) return;
            const kind = new URL(route).hash.split('/')[2];
            const endpoint = new URL(xhr.responseURL);
            if (endpoint.origin + endpoint.pathname !== questionLocations[kind]) return;
            const body = xhr.response;
            if (typeof body === 'string' && (body.length > 4000000 || !body.includes('"workExamParts"'))) return;
            const parts = (typeof body === 'string' ? JSON.parse(body) : body)?.rt?.examBase?.workExamParts;
            if (!Array.isArray(parts) || !parts.length) return;
            const rows = [];
            const seenIds = new Set();
            const duplicateIds = new Set();
            for (const part of parts) {
                if (!Array.isArray(part?.questionDtos) || rows.length + part.questionDtos.length > 500) return;
                for (const item of part.questionDtos) {
                    // 官网用 eid 去掉符号后的值生成页面的 anchor_ 元素 ID。
                    const id = typeof item?.eid === 'string' ? item.eid.replace(/[\\/?*"'<>\{\}\[\]:^$!~`=+]/g, '') : item?.strId;
                    const validId = typeof id === 'string' && id.length > 0 && id.length <= 256 && !/\s/.test(id);
                    if (validId) {
                        if (seenIds.has(id)) duplicateIds.add(id);
                        seenIds.add(id);
                    }
                    const typeName = item?.questionType?.name;
                    const type = typeof typeName !== 'string' ? -1 :
                        /多项选择|多选|不定项/.test(typeName) ? 1 :
                        /单项选择|单选/.test(typeName) ? 0 :
                        /判断|是非|对错/.test(typeName) ? 3 : -1;
                    const text = (type === 0 || type === 1 || type === 3) && !item?.questionChildrens?.length
                        ? plainText(item.name, 16000) : '';
                    const optionNodes = item?.questionOptions;
                    const options = text && Array.isArray(optionNodes) && optionNodes.length >= 2 && optionNodes.length <= 26 &&
                        (type !== 3 || optionNodes.length === 2)
                        ? optionNodes.map(option => optionKey(plainText(option?.content, 4000))) : [];
                    rows.push(validId && options.length && options.every(Boolean) && new Set(options).size === options.length
                        ? { id, type, text, signature: JSON.stringify(options.sort()) } : null);
                }
            }
            received = { route, sequence, rows, duplicateIds };
        };
        function observeSend(...args) {
            const route = currentRoute();
            if (route) {
                const xhr = this;
                const sequence = ++requestSequence;
                const generation = routeGeneration;
                xhr.addEventListener('load', () => {
                    try { receive(xhr, route, sequence, generation); } catch (_) {}
                }, { once: true });
            }
            return Reflect.apply(send, this, args);
        }
        try { xhrPrototype.send = typeof exportFunction === 'function' ? exportFunction(observeSend, unsafeWindow) : observeSend; }
        catch (_) { return () => ''; }
        window.addEventListener('hashchange', () => {
            routeGeneration++;
            if (received?.route !== currentRoute()) received = null;
        });
        window.addEventListener('pagehide', event => {
            routeGeneration++;
            if (!event.persisted) received = null;
        });

        return (number, questionId, type, pageOptions) => {
            if (!received || received.route !== currentRoute() || !questionId || received.duplicateIds.has(questionId) ||
                !Number.isSafeInteger(number) || number < 1) return '';
            const candidate = received.rows[number - 1];
            if (candidate?.id !== questionId || candidate.type !== type) return '';
            const options = pageOptions.map(optionKey);
            if (options.some(text => !text) || new Set(options).size !== options.length) return '';
            return candidate.signature === JSON.stringify(options.sort()) ? candidate.text : '';
        };
    }

    function runAssistant() {
    if (!IS_ZHS_PLATFORM) return;
    if (isPolymasPreviewPage()) {
        startPolymasPreviewBridge();
        return;
    }

    // v1.7.5 (2026-12-01)：正式版本区分新版更新入口，面板可打开脚本猫或篡改猴的安装确认页。
    // v1.7.4 (2026-11-27)：整理面板与模型设置，补读题号、题目 ID、题型及可见选项一致的判断题题干。
    // v1.7.3 (2026-11-27)：修复窄屏面板布局，AI 答题使用用户配置的接口与模型。
    // v1.7.2 (2026-11-27)：智慧树新版题页在可见题号与选项一致时，从页面已接收的渲染数据补读取文字题干。
    // v1.7.1 (2026-11-27)：修复作业列表面板缩窄与 API Key 粘贴，移除手动搜题，排除选项装饰图并改进可读题干识别。
    // v1.6.8 (2026-11-21)：修复沙箱点击事件、课时进度变更导致的切换误判与待播请求卡住；补齐 AI 助教弹窗边界、题图范围及答后续播，明确配置保存失败。
    // v1.6.7 (2026-11-16)：接入新版 Polymas 课程跨域播放器通信与目录切换，新增 exam-hub 自定义作业的题干读取和富文本填入。
    // v1.6.6 (2026-11-16)：补充实测的 Polymas 新版课程入口；面板可在课程主页、学习目录与资源详情加载，跨域资源暂保持待命并明确提示。
    // v1.6.5 (2026-11-16)：读取已开放的题干/选项及题图；区分作业列表与题页，补充空题干诊断。
    // v1.6.4 (2026-11-15)：接入已同步版本检查、面板手动检查与脚本猫安装确认；保留原平台更新渠道。

    // v1.6.0 (2026-11-14)：点击开始后自动搜题、填入并继续下一题；新页面不沿用上次运行开关。
    // 修复答案格式、手动选项对应、单题重查与完成状态；停止时释放请求，AI Key 仅存脚本私有配置。
    // v1.5.7 (2026-10-24)：新增智慧慕课 wisdom-mooc 域、混合层级目录与 AI 学伴内嵌陪练适配；
    // 修复 AI 填空/自定义选项页识别、跨知识点同 UID 播放绑定、音频与文档、停止重试和来源/暂停进度保留。
    // v1.5.6 (2026-10-23)：修复助教弹题内部选中状态、答后关闭与续播，适配 EP 多题陪练，聊天侧栏不误当题目；
    // 修复知识点/资源顺序导航、主播放器与文档完成判定、切课成功后的播放设置误报；停止/换题/换模型时丢弃旧答案。
    // v1.5.5 (2026-10-18)：恢复旧版卡片式搜题结果布局，封闭题干不再自动展开手动输入区。
    // v1.5.4 (2026-10-18)：恢复旧版一键搜题/一键填入流程；封闭题干优先尝试剪贴板并保留手动填入兜底。
    // v1.5.3 (2026-10-18)：恢复封闭题干场景的手动搜题、读取剪贴板和填入当前题；自动流程仍在无法读取正文时安全暂停。
    // v1.5.2 (2026-10-18)：适配智慧树普通作业封闭题干组件；无法读取题干时明确诊断并停止查询，防止把题号误当题干。
    // v1.5.1 (2026-10-18)：空占位不再阻断题目识别，新增有界题干/题型结构回退，隐藏旧选项按点击边界过滤；
    // 支持无自身尺寸的题根与选项，作答区域就绪后才查询，首次与翻题加载最长等待30秒，等待期间显示平台总题数。
    // v1.5.0 (2026-10-18)：修复普通作业选中状态位于外层标签/选项行时误判未填入，异步回写等待确认后自动下一题；
    // 排除整卷 questionContent 包装器和嵌套正文碎片，避免整页公式图被当成一道题；补齐普通题号和分页控件识别。
    // v1.4.12 (2026-10-18)：修复题根直接正文、内层同名容器和短题干导致的题干/公式选项丢失，排除隐藏旧题；
    // 图片能力、下载、接口配置及网络错误展示具体原因，只有真正无答案才计入未找到；失败卡片改为红色。
    // v1.4.11 (2026-10-18)：答题改为明确的开始/暂停/继续按钮，保留已填答案、计数与查询结果；
    // 翻题和提交等待中暂停后继续仅等待原操作，不重复点击；跳过答题改为略过目录中的作业/测试章节；
    // 修复普通作业题干误取选项、公式配图丢失和题目总数识别，随堂弹题保持独立设置。
    // v1.4.10 (2026-10-18)：学习与自动答题合并为单面板，支持标签切换、悬浮球收起与位置记忆；
    // 新增跳过答题，立即停止旧请求的后续作答，只使用平台明确允许的跳过入口；
    // 取消跳过需重新开启答题，模型设置按标签同步且保留未保存草稿，优化窄屏与键盘操作。
    // v1.4.9 (2026-10-18)：独立题页改为勾选自动答题与答完自动提交，移除手动搜题/填入按钮；
    // 自动查询、验证填入、切换下一题并确认交卷，支持同页/分页及 hash 分页；
    // 修正多选错选、已选答案和多空完整性，停止/换题/换来源后忽略旧响应，避免重复查询或提交。
    // v1.4.8 (2026-10-18)：保留平台容器与主题按钮，题干按纯文本展示；
    // 正常课时链接保留原生路由兜底，避免切课后停在空壳；
    // 安全提示仅检查可见内容，不以隐藏模板或正文引用误停任务。
    // v1.4.7 (2026-10-18)：普通/AI 目录统一检查祖先首页及退出链接，识别非根路径 hash 首页；
    // 新版共享课按具体课时切换，取消额外鼠标事件和默认表单提交，保留正常 Vue 路由；
    // 保留时长/完成提醒，首页进入待命，切换未确认时暂停重试并记录目标课时。
    // v1.4.6 (2026-10-18)：学习/考试面板新增模型列表获取、名称与 ID 搜索、完整名称展示；
    // 支持题干及选项配图和图片能力检测，按来源、Key、接口与模型隔离能力状态；
    // 修复自动切集误触目录中的首页链接，优化模型选项对比度和窄屏布局。
    // v1.4.4 (2026-10-17)：适配无标准弹窗类名的 AI 随堂练习及自定义选项；
    // 题后仅使用明确的继续学习操作，防止通用关闭图标/表单默认提交导致退出；
    // 当前视频未结束不按历史 100% 切课，安全提示出现后停止任务，停用合成鼠标事件。
    // v1.4.3 (2026-10-15)：助教随堂题统一使用用户配置的 AI 接口；
    // 请求期间持续校验取消状态，同题重绘复用查询结果，换题/停止取消旧流程。
    // v1.4.2 (2026-10-15)：保留平台根节点和异步弹层，避免白屏及误触退出；
    // AI 课程按实际播放结束切课，防旧视频状态串课；助教题接入 AI 并确认提交。
    // 新增学习页 AI 配置入口，修复异步换题、SPA 切页和停止/重启生命周期。

    /*
     * ==========================================
     * 免责声明 / Disclaimer
     * ==========================================
     *
     * 本脚本仅供个人学习和技术研究使用，请勿用于任何违反
     * 学校规章制度、考试纪律或法律法规的行为。
     *
     * 使用本脚本即表示您同意以下条款：
     * 1. 本脚本不鼓励、不支持任何形式的考试作弊行为
     * 2. 使用者应自行承担使用本脚本产生的一切后果
     * 3. 作者不对因使用本脚本而导致的任何直接或间接
     *    损失（包括但不限于学业处分、账号封禁等）承担责任
     * 4. 本脚本不保证题库答案的准确性和完整性
     * 5. 请遵守《中华人民共和国教育法》及相关法律法规
     * 6. 请遵守所在学校的学术诚信规范
     *
     * 如您不同意以上条款，请立即停止使用并删除本脚本。
     *
     * This script is for personal learning and technical
     * research purposes only. The author assumes no
     * responsibility for any consequences.
     * ==========================================
     */

    // ===================== 配置区 =====================
    const DEFAULT_CONFIG = {
        playbackSpeed: 1.5,   // 播放倍速 (0.5 ~ 1.8)
        soundOff: true,       // 是否静音
        autoNext: true,       // 自动切换下一集
        autoAnswer: true,     // 自动处理随堂弹题（AI 助教使用用户配置）
        autoPlay: true,       // 自动播放 & 暂停检测
        autoExam: false,      // 点击开始/继续后自动查询、填入、下一题
        examAutoSubmit: true, // 全部题目确认完成后自动提交
        skipAnswer: false,   // 自动切课时跳过作业/测试等答题资源
        showPanel: true,      // 显示悬浮面板
        masteryThreshold: 95, // 知识点掌握度目标（80 ~ 100）
    };

    function clampMasteryThreshold(value) {
        const n = Number(value);
        if (!Number.isFinite(n)) return DEFAULT_CONFIG.masteryThreshold;
        return Math.max(80, Math.min(100, Math.round(n)));
    }

    // 从存储读取或使用默认配置
    function loadConfig() {
        const saved = GM_getValue('autovisor_config', null);
        if (saved) {
            const loaded = Object.assign({}, DEFAULT_CONFIG, saved);
            // 自动运行只由本次页面内的“开始答题”授权，不恢复上次保存的运行开关。
            loaded.autoExam = false;
            loaded.masteryThreshold = clampMasteryThreshold(loaded.masteryThreshold);
            return loaded;
        }
        return Object.assign({}, DEFAULT_CONFIG);
    }

    function saveConfig(cfg) {
        GM_setValue('autovisor_config', cfg);
    }

    let config = loadConfig();

    // ===================== 日志系统 =====================
    const LOG_PREFIX = '[智慧树助手]';
    const log = {
        info: (msg) => console.log(`%c${LOG_PREFIX} ${msg}`, 'color:#409EFF;font-weight:bold;'),
        warn: (msg) => console.warn(`%c${LOG_PREFIX} ${msg}`, 'color:#E6A23C;font-weight:bold;'),
        error: (msg) => console.error(`%c${LOG_PREFIX} ${msg}`, 'color:#F56C6C;font-weight:bold;'),
        success: (msg) => console.log(`%c${LOG_PREFIX} ${msg}`, 'color:#67C23A;font-weight:bold;'),
    };

    // ===================== 工具函数 =====================
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function $(selector) {
        if (selector === '#autovisor-panel') {
            return document.querySelector('#answer-helper-panel') || document.querySelector(selector);
        }
        return document.querySelector(selector);
    }

    function $$(selector) {
        return document.querySelectorAll(selector);
    }

    function safeClick(selector) {
        const el = typeof selector === 'string' ? $(selector) : selector;
        if (el) {
            el.click();
            return true;
        }
        return false;
    }

    // hash 路由可以挂在 /stuStudy 等非根路径，不能只检查 pathname。
    function isRootNavigationHref(href) {
        if (!href) return false;
        try {
            const target = new URL(href, location.href);
            if (target.origin !== location.origin) return false;
            const path = (target.pathname || '/').replace(/\/+$/, '') || '/';
            const hashPath = target.hash.replace(/^#/, '').split('?')[0].replace(/\/+$/, '') || '/';
            if (target.hash) return /^(?:\/|\/?home|\/?index|\/?index\.html)$/i.test(hashPath);
            return /^(?:\/|\/index(?:\.html)?|\/home)$/i.test(path);
        } catch (e) {
            return false;
        }
    }

    function hasUnsafeStudyLink(control) {
        // 检查实际事件传播路径上的链接，不能漏掉目录项外层的 <a>；
        // 卡片内部的无关链接不在传播路径上，不影响点击卡片本身。
        for (let node = control; node; node = node.parentElement) {
            if (!node.matches?.('a[href]')) continue;
            const href = String(node.getAttribute('href') || '').trim();
            if (!href || href === '#' || /^javascript:\s*(?:void\s*\(\s*0\s*\)\s*;?|;?)$/i.test(href)) continue;
            try {
                const target = new URL(href, location.href);
                const route = `${target.pathname}/${target.hash.replace(/^#\/?/, '')}`;
                if (!/^https?:$/.test(target.protocol) || target.origin !== location.origin ||
                    isRootNavigationHref(target.href) || /\/(?:login|logout|passport)(?:\/|[?#]|$)/i.test(route)) return true;
            } catch (_) { return true; }
        }
        return false;
    }

    function dispatchStudyClick(control) {
        if (!control?.isConnected || control.closest?.('[disabled], [aria-disabled="true"]') || hasUnsafeStudyLink(control)) return false;
        // 只发一次 click。额外的按下/抬起/悬浮事件会触发另一组平台回调；
        // 有效课时链接交给 Vue/React 路由监听器或浏览器原生跳转；
        // 过早 preventDefault 会被 RouterLink 当成已处理而拒绝切课。
        // ScriptCat 的脚本窗口可能是沙箱代理。事件使用目标所属文档的真实
        // Window，避免构造 MouseEvent 时 view 类型不匹配而整个切课失败。
        const view = control.ownerDocument?.defaultView;
        const ClickEvent = view?.MouseEvent || MouseEvent;
        const click = new ClickEvent('click', { bubbles: true, cancelable: true, ...(view ? { view } : {}) });
        const anchor = control.closest('a[href]');
        const href = String(anchor?.getAttribute('href') || '').trim();
        const placeholder = !!anchor && (!href || href === '#' || /^javascript:/i.test(href));
        // 有效课时链接保留原生跳转作为兜底；RouterLink 处理时会自行取消。
        // 无条件阻断会让依赖 href/hash 的页面停在已卸载内容的空壳上。
        const guard = event => { if (event === click && (!anchor || placeholder)) event.preventDefault(); };
        // 占位链接没有有效课时路由，需提前取消，覆盖平台 stopPropagation。
        if (placeholder) control.addEventListener('click', guard, true);
        window.addEventListener('click', guard);
        const form = control.closest('button, input')?.form || control.closest('form');
        const blockSubmit = event => { event.preventDefault(); event.stopImmediatePropagation(); };
        // 即使 click 被平台中途停止冒泡，默认提交也不能运行表单退出回调。
        form?.addEventListener('submit', blockSubmit, true);
        try {
            control.dispatchEvent(click);
            return true;
        } catch (_) { return false; }
        finally {
            control.removeEventListener('click', guard, true);
            window.removeEventListener('click', guard);
            form?.removeEventListener('submit', blockSubmit, true);
        }
    }

    function triggerLessonClick(item) {
        if (!item || !item.isConnected) return false;
        // 保持课时节点为 event.target，不提升到外层的路由链接/提交按钮。
        if (hasUnsafeStudyLink(item)) {
            log.warn('切换已取消：目录入口关联首页、退出或外站链接');
            return false;
        }
        try {
            item.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' });
        } catch (_) {}
        return dispatchStudyClick(item);
    }

    // 判断页面类型
    function isFusionClass() {
        return location.href.includes('fusioncourseh5.zhihuishu.com') ||
               location.href.includes('fusioncourseh5') ||
               !!document.querySelector('.chapter-item');
    }

    function isNewVersion() {
        return isFusionClass();
    }

    function isHikeClass() {
        return location.href.includes('hike.zhihuishu.com');
    }

    // 新慕课使用章节目录；与 point/resource 卡片式 AI 课程分开识别。
    function isWisdomMoocClass() {
        if (!/^wisdom-mooc\.zhihuishu\.com$/i.test(location.hostname)) return false;
        const path = (/^#!?\//.test(location.hash) ? location.hash.replace(/^#!/, '').replace(/^#/, '').split('?')[0] : location.pathname) || '/';
        return /^\/study\/index\/?$/i.test(path);
    }

    // 新版 Polymas 的媒体在跨域预览 iframe 内；与旧版 AI 目录独立运行。
    function isPolymasCourseShell() {
        return location.hostname === 'hike-teaching-center.polymas.com' &&
            /^\/agent-course-full\/[^/]+(?:\/|$)/i.test(location.pathname);
    }

    function isPolymasPreviewPage() {
        return location.origin === 'https://polymas.com' && /^\/resource\/online\/preview\/?$/.test(location.pathname);
    }

    function startPolymasPreviewBridge() {
        if (window.parent === window) return;
        const parentOrigin = 'https://hike-teaching-center.polymas.com';
        const channel = 'autovisor-polymas-media-v1';
        const params = new URL(location.href).searchParams;
        if (params.getAll('fileId').length !== 1 || params.getAll('courseId').length !== 1) return;
        const fileId = params.get('fileId'), courseId = params.get('courseId');
        if (!fileId || !courseId || fileId.length > 200 || courseId.length > 200) return;
        let disposed = false, session = '', configSequence = -1, heartbeatAt = 0, media = null;
        let settings = null, mediaEpoch = 0, mediaSource = '', sequence = 0, playToken = 0;
        let pendingPlay = null, lastPlayAt = 0, playBlocked = false, playError = '', speedApplied = '';
        let removeMediaListeners = () => {};
        const stoppedSessions = new Set();
        const post = (reason = 'state') => {
            if (disposed || !session || Date.now() - heartbeatAt > 5000) return;
            const duration = Number(media?.duration), currentTime = Number(media?.currentTime);
            window.parent.postMessage({ channel, type: 'state', session, courseId, fileId,
                sequence: ++sequence, epoch: mediaEpoch, present: Boolean(media?.isConnected),
                currentTime: Number.isFinite(currentTime) && currentTime >= 0 ? currentTime : 0,
                duration: Number.isFinite(duration) && duration > 0 ? duration : null,
                readyState: media ? media.readyState : 0, paused: !media || media.paused,
                ended: Boolean(media?.ended), errorCode: Number(media?.error?.code) || 0,
                playError, reason }, parentOrigin);
        };
        const rememberStopped = value => {
            if (!value) return;
            stoppedSessions.add(value);
            if (stoppedSessions.size > 64) stoppedSessions.delete(stoppedSessions.values().next().value);
        };
        const suspend = pause => {
            playToken++;
            pendingPlay = null;
            if (pause && media && !media.paused) { try { media.pause(); } catch (_) {} }
        };
        const syncMedia = () => {
            const candidates = Array.from(document.querySelectorAll('video.media-preview__video'))
                .filter(node => node.isConnected && !node.hidden && getComputedStyle(node).display !== 'none');
            const next = candidates.length === 1 ? candidates[0] : null;
            const source = next ? String(next.currentSrc || next.getAttribute('src') || next.querySelector('source[src]')?.getAttribute('src') || '') : '';
            if (next === media && source === mediaSource) return;
            removeMediaListeners();
            suspend(false);
            media = next; mediaSource = source; mediaEpoch++;
            speedApplied = ''; playBlocked = false; playError = ''; lastPlayAt = 0;
            if (!media) { removeMediaListeners = () => {}; return; }
            const ownedMedia = media;
            const onMedia = event => {
                if (media !== ownedMedia || disposed) return;
                syncMedia();
                if (event.type === 'playing') { playBlocked = false; playError = ''; }
                if (event.type === 'canplay' || event.type === 'loadedmetadata') applySettings();
                post(event.type);
            };
            const events = ['loadedmetadata', 'loadeddata', 'canplay', 'playing', 'pause', 'timeupdate', 'ended', 'emptied', 'error', 'ratechange', 'volumechange'];
            events.forEach(type => ownedMedia.addEventListener(type, onMedia));
            removeMediaListeners = () => events.forEach(type => ownedMedia.removeEventListener(type, onMedia));
        };
        function applySettings() {
            if (disposed || !session || !settings || Date.now() - heartbeatAt > 5000 || !media) return;
            if (!settings.enabled) { suspend(settings.pause); return; }
            media.muted = settings.soundOff;
            const speedKey = `${mediaEpoch}:${settings.playbackSpeed}`;
            if (speedApplied !== speedKey) {
                speedApplied = speedKey;
                try { media.playbackRate = settings.playbackSpeed; } catch (_) { playError = 'PlaybackRateError'; }
            }
            if (!settings.autoPlay || media.ended || media.error || media.readyState < 1 || !media.paused || pendingPlay || playBlocked || Date.now() - lastPlayAt < 5000) return;
            const ownedMedia = media, ownedEpoch = mediaEpoch, ownedSession = session, token = ++playToken;
            lastPlayAt = Date.now();
            pendingPlay = { token };
            try {
                Promise.resolve(ownedMedia.play()).then(() => {
                    if (disposed || session !== ownedSession || media !== ownedMedia || mediaEpoch !== ownedEpoch || token !== playToken ||
                        !settings?.enabled || !settings?.autoPlay) {
                        if (disposed || !session || !settings?.enabled || !settings?.autoPlay) {
                            try { ownedMedia.pause(); } catch (_) {}
                        }
                        return;
                    }
                    playError = '';
                    post('play-result');
                }, error => {
                    if (disposed || session !== ownedSession || token !== playToken) return;
                    playError = String(error?.name || 'PlaybackError').slice(0, 60);
                    playBlocked = playError === 'NotAllowedError';
                    post('play-error');
                }).finally(() => { if (pendingPlay?.token === token) pendingPlay = null; });
            } catch (error) {
                pendingPlay = null;
                playError = String(error?.name || 'PlaybackError').slice(0, 60);
                playBlocked = playError === 'NotAllowedError';
                post('play-error');
            }
        }
        const onMessage = event => {
            const data = event.data;
            if (disposed || event.origin !== parentOrigin || event.source !== window.parent || !data || typeof data !== 'object' ||
                data.channel !== channel || data.fileId !== fileId || data.courseId !== courseId ||
                typeof data.session !== 'string' || !/^[a-zA-Z0-9-]{12,128}$/.test(data.session)) return;
            if (data.type === 'stop') {
                if (data.session !== session) return;
                rememberStopped(session); suspend(true); session = ''; settings = null; heartbeatAt = 0;
                return;
            }
            if (data.type !== 'configure' || stoppedSessions.has(data.session) || !Number.isSafeInteger(data.sequence) || data.sequence < 0) return;
            const incoming = data.config;
            if (!incoming || typeof incoming.enabled !== 'boolean' || typeof incoming.autoPlay !== 'boolean' ||
                typeof incoming.soundOff !== 'boolean' || typeof incoming.pause !== 'boolean' ||
                !Number.isFinite(incoming.playbackSpeed) || incoming.playbackSpeed < 0.5 || incoming.playbackSpeed > 1.8) return;
            if (session === data.session && data.sequence <= configSequence) return;
            if (session !== data.session) {
                rememberStopped(session); suspend(false); session = data.session; configSequence = -1;
                sequence = 0; playBlocked = false; speedApplied = ''; lastPlayAt = 0;
            }
            if (settings?.autoPlay !== incoming.autoPlay) { playBlocked = false; lastPlayAt = 0; playToken++; pendingPlay = null; }
            settings = { enabled: incoming.enabled, autoPlay: incoming.autoPlay, soundOff: incoming.soundOff,
                playbackSpeed: incoming.playbackSpeed, pause: incoming.pause };
            heartbeatAt = Date.now(); configSequence = data.sequence;
            syncMedia(); applySettings(); post('configured');
        };
        window.addEventListener('message', onMessage);
        const observer = new MutationObserver(() => { syncMedia(); applySettings(); });
        observer.observe(document.documentElement, { childList: true, subtree: true });
        const timer = setInterval(() => {
            if (disposed) return;
            if (session && Date.now() - heartbeatAt > 5000) {
                rememberStopped(session); suspend(true); session = ''; settings = null;
            }
            syncMedia(); applySettings(); post();
        }, 1000);
        window.addEventListener('pagehide', event => {
            rememberStopped(session); suspend(true); session = ''; settings = null;
            if (event.persisted) return;
            disposed = true; clearInterval(timer); observer.disconnect(); removeMediaListeners();
            window.removeEventListener('message', onMessage);
        });
        syncMedia();
    }

    let polymasRuntime = null;

    function getPolymasResourceContext() {
        const match = location.pathname.match(/^\/agent-course-full\/([^/]+)\/([^/]+)\/([^/]+)\/([^/]+)\/stu\/study\/resource-detail\/?$/i);
        if (!isPolymasCourseShell() || !match) return null;
        try {
            const [, courseId, groupId, fileId, resourceId] = match.map(part => decodeURIComponent(part));
            return { courseId, groupId, fileId, resourceId, key: JSON.stringify([courseId, groupId, fileId, resourceId]) };
        } catch (_) { return null; }
    }

    function getPolymasDirectoryEntries() {
        return Array.from(document.querySelectorAll('.el-tree-node[role="treeitem"][data-key]')).flatMap(node => {
            const content = Array.from(node.children).find(child => child.classList.contains('el-tree-node__content'));
            if (!content?.querySelector('i.el-tree-node__expand-icon.is-leaf')) return [];
            const name = content?.querySelector('.custom-tree-node .file-name');
            if (!name) return [];
            const title = String(name.getAttribute('title') || name.textContent || '').trim();
            return [{ node, content, name, title, fileId: node.getAttribute('data-key') || '',
                video: /\.(?:mp4|m4v|webm|mov|ogv|ogg|m3u8)(?:[?#].*)?$/i.test(title),
                complete: Boolean(content.querySelector('label.el-checkbox.is-checked input[type="checkbox"]')) }];
        });
    }

    function getPolymasPreviewBinding(context) {
        if (!context) return null;
        const frames = Array.from(document.querySelectorAll('iframe#previewIframe')).filter(frame => frame.isConnected);
        if (frames.length !== 1) return null;
        const frame = frames[0];
        try {
            const url = new URL(frame.getAttribute('src') || '', location.href);
            if (url.origin !== 'https://polymas.com' || !/^\/resource\/online\/preview\/?$/.test(url.pathname) ||
                url.username || url.password || url.searchParams.getAll('fileId').length !== 1 || url.searchParams.getAll('courseId').length !== 1 ||
                url.searchParams.get('fileId') !== context.fileId || url.searchParams.get('courseId') !== context.courseId || !frame.contentWindow) return null;
            const current = getPolymasDirectoryEntries().filter(entry => entry.fileId === context.fileId && entry.node.classList.contains('is-current'));
            if (current.length !== 1) return null;
            return { frame, url: url.href, current: current[0] };
        } catch (_) { return null; }
    }

    function syncPolymasRuntimeConfig() {
        polymasRuntime?.sync();
    }

    function startPolymasRuntime(generation) {
        polymasRuntime?.dispose();
        const channel = 'autovisor-polymas-media-v1';
        const runtime = { generation, route: location.href, disposed: false, binding: null, sequence: 0,
            completionSince: 0, attempted: new Set(), navigation: null, timer: null };
        polymasRuntime = runtime;
        const live = () => !runtime.disposed && polymasRuntime === runtime && runtime.generation === taskGeneration && isPolymasCourseShell();
        const post = (binding, type, extra = {}) => {
            if (!binding) return;
            try { binding.frame.contentWindow?.postMessage({ channel, type, session: binding.session,
                courseId: binding.context.courseId, fileId: binding.context.fileId, ...extra }, 'https://polymas.com'); } catch (_) {}
        };
        const dropBinding = () => {
            const binding = runtime.binding;
            if (binding) { post(binding, 'stop'); binding.frame.removeEventListener('load', binding.onLoad); }
            runtime.binding = null; runtime.completionSince = 0;
        };
        const makeSession = () => {
            try { return Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(36)).join('-'); }
            catch (_) { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-media'; }
        };
        const sendConfig = (binding, blocked) => post(binding, 'configure', { sequence: ++runtime.sequence,
            config: { enabled: !blocked, pause: blocked, autoPlay: Boolean(config.autoPlay), soundOff: Boolean(config.soundOff),
                playbackSpeed: Math.max(0.5, Math.min(Number(config.playbackSpeed) || 1, 1.8)) } });
        const advance = async (binding, current) => {
            if (!live() || !config.autoNext || runtime.navigation || runtime.attempted.has(binding.context.key)) return;
            const entries = getPolymasDirectoryEntries();
            const index = entries.findIndex(entry => entry.node === current.node);
            if (index < 0) return;
            const following = entries.slice(index + 1);
            const next = following.find(entry => entry.video && !entry.complete);
            const treeNodes = Array.from(document.querySelectorAll('.el-tree-node[role="treeitem"][data-key]'));
            const currentTreeIndex = treeNodes.indexOf(current.node);
            const nextTreeIndex = next ? treeNodes.indexOf(next.node) : treeNodes.length;
            if (currentTreeIndex < 0 || nextTreeIndex <= currentTreeIndex) return;
            const unloadedChapter = treeNodes.slice(currentTreeIndex + 1, nextTreeIndex).some(node => {
                const content = Array.from(node.children).find(child => child.classList.contains('el-tree-node__content'));
                const expandIcon = content?.querySelector('i.el-tree-node__expand-icon');
                return expandIcon && !expandIcon.classList.contains('is-leaf') && !entries.some(entry => node.contains(entry.node));
            });
            if (unloadedChapter) {
                updatePanelStatus('后续章节尚未装载叶子资源，请手动展开目录后继续');
                return;
            }
            if (!next) {
                updatePanelStatus('当前已展开目录没有后续待播视频，请手动选择其他章节或资源');
                return;
            }
            if (!isElementVisible(next.name)) {
                updatePanelStatus('后续视频所在章节尚未展开，请手动展开目录后继续');
                return;
            }
            runtime.attempted.add(binding.context.key);
            runtime.navigation = { fileId: next.fileId, deadline: Date.now() + 8000 };
            updatePanelStatus('正在切换下一视频：' + next.title);
            try {
                if (!live() || !config.autoNext || checkPlatformDialogs() || !triggerLessonClick(next.name)) return;
                while (live() && Date.now() < runtime.navigation.deadline) {
                    if (!config.autoNext || platformSafetyStopped) return;
                    const context = getPolymasResourceContext();
                    if (context?.courseId === binding.context.courseId && context.fileId === next.fileId && getPolymasPreviewBinding(context)) {
                        updatePanelStatus('已切换视频，等待播放器就绪');
                        return;
                    }
                    await sleep(250);
                }
                if (live()) updatePanelStatus('切换下一视频未确认，请手动检查；不会重复点击');
            } catch (_) {
                if (live()) updatePanelStatus('后续视频入口不可用，请手动检查；不会重复点击');
            } finally { runtime.navigation = null; }
        };
        const onMessage = event => {
            const binding = runtime.binding, data = event.data;
            if (!live() || !binding || location.href !== runtime.route || event.origin !== 'https://polymas.com' ||
                event.source !== binding.frame.contentWindow || !data || typeof data !== 'object' || data.channel !== channel ||
                data.type !== 'state' || data.session !== binding.session || data.courseId !== binding.context.courseId || data.fileId !== binding.context.fileId ||
                !Number.isSafeInteger(data.sequence) || data.sequence <= binding.sequence || !Number.isSafeInteger(data.epoch) || data.epoch < 0 ||
                typeof data.present !== 'boolean' || typeof data.paused !== 'boolean' || typeof data.ended !== 'boolean' ||
                !Number.isFinite(data.currentTime) || data.currentTime < 0 ||
                !(data.duration === null || Number.isFinite(data.duration) && data.duration > 0) ||
                !Number.isInteger(data.readyState) || data.readyState < 0 || data.readyState > 4 ||
                !Number.isInteger(data.errorCode) || data.errorCode < 0 || data.errorCode > 4 ||
                binding.state && data.epoch < binding.state.epoch) return;
            if (binding.state?.epoch !== data.epoch) runtime.completionSince = 0;
            binding.sequence = data.sequence;
            binding.state = { present: data.present, epoch: data.epoch, currentTime: data.currentTime, duration: data.duration,
                paused: data.paused, ended: data.ended, readyState: data.readyState, errorCode: data.errorCode,
                playError: typeof data.playError === 'string' ? data.playError.slice(0, 60) : '' };
            binding.receivedAt = Date.now();
        };
        window.addEventListener('message', onMessage);
        const tick = () => {
            if (!live()) return;
            if (location.href !== runtime.route) { runtime.dispose(); return; }
            if (checkPlatformDialogs() && !live()) return;
            const blocked = platformSafetyStopped || isVerificationVisible() || hasBlockingStudyDialog() || Boolean(exerciseInProgress);
            const context = getPolymasResourceContext();
            if (!context) {
                dropBinding(); updatePanelProgress('--');
                updatePanelStatus('请在课程目录选择视频资源；其他资源按页面提示处理');
                return;
            }
            const candidate = getPolymasPreviewBinding(context);
            if (!candidate) {
                dropBinding(); updatePanelProgress('--');
                updatePanelStatus('等待当前课程目录与预览资源就绪；请确认已选择视频');
                return;
            }
            if (!candidate.current.video) {
                dropBinding(); updatePanelProgress('--');
                updatePanelStatus('当前为非视频资源，请按页面提示手动处理');
                return;
            }
            let binding = runtime.binding;
            if (!binding || binding.frame !== candidate.frame || binding.url !== candidate.url || binding.context.key !== context.key ||
                binding.reloaded || Date.now() - binding.startedAt > 7000 && (!binding.receivedAt || Date.now() - binding.receivedAt > 6000)) {
                dropBinding();
                binding = { ...candidate, context, session: makeSession(), sequence: -1, state: null, receivedAt: 0, startedAt: Date.now(), reloaded: false };
                binding.onLoad = () => { binding.reloaded = true; };
                binding.frame.addEventListener('load', binding.onLoad);
                runtime.binding = binding;
            }
            sendConfig(binding, blocked);
            if (blocked) { runtime.completionSince = 0; updatePanelStatus('已暂停自动播放与切课，请先处理页面提示或验证'); return; }
            const state = binding.state;
            if (!state || Date.now() - binding.receivedAt > 3500) {
                runtime.completionSince = 0; updatePanelProgress('--');
                updatePanelStatus(Date.now() - binding.startedAt > 6000 ? '尚未连接视频预览，请确认脚本已在 polymas.com 预览页启用后刷新' : '正在连接跨域视频预览…');
                return;
            }
            if (state.errorCode) { runtime.completionSince = 0; updatePanelStatus('视频媒体错误 ' + state.errorCode + '，请检查播放器或网络；不会跳过本课'); return; }
            if (!state.present || state.readyState < 1 || !state.duration) {
                runtime.completionSince = 0; updatePanelProgress('--'); updatePanelStatus('等待视频播放器加载…'); return;
            }
            const percent = Math.min(state.ended ? 100 : 99.9, state.currentTime / state.duration * 100);
            updatePanelProgress('播放 ' + percent.toFixed(1) + '%');
            if (state.playError === 'NotAllowedError') { updatePanelStatus('浏览器阻止自动播放，请手动点击视频播放一次'); return; }
            if (runtime.navigation) return;
            if (runtime.attempted.has(context.key)) { updatePanelStatus('本资源已尝试切课，请手动检查后切换；不会重复点击'); return; }
            if (!state.ended || state.currentTime < state.duration - 0.75) {
                runtime.completionSince = 0;
                updatePanelStatus(state.paused ? config.autoPlay ? '视频已暂停，等待播放；可手动点击播放器' : '自动播放已关闭，可手动播放当前视频' : '正在播放：' + candidate.current.title);
                return;
            }
            if (!candidate.current.complete) { runtime.completionSince = 0; updatePanelStatus('视频已播放结束，等待平台目录确认完成'); return; }
            if (!config.autoNext) { runtime.completionSince = 0; updatePanelStatus('当前视频已完成，自动下一集已关闭'); return; }
            if (!runtime.completionSince) runtime.completionSince = Date.now();
            updatePanelStatus('当前视频与平台目录均已完成，准备切换下一视频');
            if (Date.now() - runtime.completionSince >= 2000) void advance(binding, candidate.current);
        };
        runtime.sync = () => { if (live()) tick(); };
        const onPageHide = event => {
            runtime.dispose();
            if (event.persisted) window.addEventListener('pageshow', onPageShow, { once: true });
        };
        const onPageShow = event => {
            if (event.persisted && isPolymasCourseShell() && !platformSafetyStopped && !polymasRuntime) {
                main().catch(error => log.warn('课程页面恢复失败: ' + error.message));
            }
        };
        runtime.dispose = () => {
            if (runtime.disposed) return;
            runtime.disposed = true; dropBinding(); clearInterval(runtime.timer);
            window.removeEventListener('message', onMessage); window.removeEventListener('pagehide', onPageHide);
            if (polymasRuntime === runtime) polymasRuntime = null;
        };
        window.addEventListener('pagehide', onPageHide);
        runtime.timer = setInterval(tick, 1000);
        tick();
    }

    // 智慧树 AI 课程使用独立的 learnPage/singleCourse 路由，目录和资源卡
    // 也不再复用普通共享课的 .child-info/.clearfix.video 结构。这里只做
    // 页面和 DOM 适配，不直接请求课程接口，避免影响平台自身的数据流。
    function isAICourseClass() {
        const host = location.hostname || '';
        const path = (/^#!?\//.test(location.hash) ? location.hash.replace(/^#!/, '').replace(/^#/, '').split('?')[0] : location.pathname) || '/';
        if (host === 'ai-smart-course-student-pro.zhihuishu.com') {
            return /^\/(?:learnPage|singleCourse\/knowledgeStudy)(?:\/|$)/i.test(path);
        }
        const legacyAi = host === 'ai.zhihuishu.com' &&
            (/^\/AIstudent(?:\/|$)/i.test(path) || /^\/AIstudent(?:\/|$)/i.test(location.pathname));
        const polymasAi = host === 'hike-teaching-center.polymas.com' &&
            (/^\/stu-hike\/agent-course-hike\/ai-course-center(?:\/|$)/i.test(path) ||
             /^\/stu-hike\/agent-course-hike\/ai-course-center(?:\/|$)/i.test(location.pathname));
        const onlineAi = host === 'onlineweb.zhihuishu.com';
        if (!legacyAi && !polymasAi && !onlineAi) return false;
        if (/\/(?:learn|study|learnPage|knowledgeStudy)(?:\/|$)/i.test(path)) return true;
        // AI 学堂首页/课程列表与学习页共用应用；列表不启动播放和切课任务。
        // 未知的学习子路由仅在实际学习目录已经挂载时接管。
        if (/\/(?:home|index(?:\.html)?|list|courseList|courses?)(?:\/list)?\/?$/i.test(path)) return false;
        return Array.from(document.querySelectorAll('.resources-list [class*="card-container"], .section-item-collapse-info, .collapse-item-sub'))
            .some(isElementVisible);
    }

    function getAICourseResourceItems() {
        const selectors = [
            '.resources-list .basic-info-video-card-container',
            '.resources-list [class*="basic-info"][class*="card-container"]',
            '.basic-info-video-card-container',
            '[class*="basic-info"][class*="card-container"]',
            '.resources-list [data-resources-uid]',
            '.resources-list [data-resource-uid]',
            '.resource-list .resource-card',
            '.resource-card[data-uid]',
        ];
        const seen = new Set();
        const items = [];
        selectors.forEach(selector => {
            document.querySelectorAll(selector).forEach(item => {
                if (!seen.has(item)) {
                    seen.add(item);
                    items.push(item);
                }
            });
        });
        // 同一张卡片的外层和 data-resource-* 子节点可能同时命中。
        // 保持页面顺序并只保留外层卡片，避免一次切换被当成两课。
        return items.filter(item => {
            for (let parent = item.parentElement; parent; parent = parent.parentElement) {
                if (seen.has(parent)) return false;
            }
            return true;
        })
            .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1);
    }

    function getAICoursePointItems() {
        const selectors = [
            '.section-item-collapse-info',
            '.collapse-item-sub',
            '[data-knowledge-id]',
            '[data-point-id]',
        ];
        const seen = new Set();
        const items = [];
        selectors.forEach(selector => {
            document.querySelectorAll(selector).forEach(item => {
                if (!seen.has(item)) {
                    seen.add(item);
                    items.push(item);
                }
            });
        });
        const parentsWithPoint = new Set();
        items.forEach(item => {
            for (let parent = item.parentElement; parent; parent = parent.parentElement) {
                if (seen.has(parent)) parentsWithPoint.add(parent);
            }
        });
        return items.filter(item => !parentsWithPoint.has(item))
            .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1);
    }

    function getAICourseItems() {
        const resources = getAICourseResourceItems();
        if (resources.length) return resources;
        return getAICoursePointItems();
    }

    function parseAICourseMandatoryProgress(value) {
        const text = String(value || '').replace(/\s+/g, '');
        const match = text.match(/(?:必学)?(\d+)\s*\/\s*(\d+)/);
        if (!match) return null;
        const done = Number(match[1]), total = Number(match[2]);
        if (!Number.isFinite(done) || !Number.isFinite(total) || total <= 0) return null;
        return { done, total };
    }

    function getAICourseMandatoryProgress(scope) {
        const root = scope && typeof scope.querySelectorAll === 'function' ? scope : document;
        const excluded = '#answer-helper-panel, #cx-helper-root, #av-exam-panel';
        const nodes = [];
        if (root !== document && root.matches?.('.collapse-info-progress .progress-text, .progress-text')) nodes.push(root);
        root.querySelectorAll('.section-item-collapse-info .collapse-info-progress .progress-text, .collapse-info-progress .progress-text, .collapse-info-progress, .progress-text')
            .forEach(node => {
                if (node.closest(excluded)) return;
                if (!nodes.includes(node)) nodes.push(node);
            });
        const texts = nodes.map(node => (node.textContent || '').trim()).filter(Boolean);
        const ordered = [...texts.filter(text => /必学/.test(text)), ...texts.filter(text => !/必学/.test(text))];
        for (const text of ordered) {
            const parsed = parseAICourseMandatoryProgress(text);
            if (parsed) return { ...parsed, text };
        }
        return null;
    }

    function isAICourseUnderConstruction(item) {
        if (!item) return false;
        if (item.matches?.('.under-construction, .is-building, .building, .disabled-construction, [class*="under-construction"], [class*="constructing"]')) return true;
        const text = (item.textContent || '').replace(/\s+/g, '');
        return /建设中|暂未开放|尚未开放|敬请期待/.test(text);
    }

    function getAICourseItemProgress(item) {
        if (!item) return 0;
        const excluded = '#answer-helper-panel, #cx-helper-root, #av-exam-panel';
        const finishedIcons = [];
        if (item.matches?.('.finished-icon')) finishedIcons.push(item);
        if (item.querySelectorAll) finishedIcons.push(...item.querySelectorAll('.finished-icon'));
        // 新形态课程：只有 finished-icon 文本包含“已完成”才视为完成，百分比数字不直接等于完成。
        if (finishedIcons.some(node => !node.closest(excluded) && /已完成/.test(node.textContent || ''))) return 100;
        // 新形态课程：知识点“必学 X/Y”进度，X >= Y 才为 100，否则按比例记录。
        if (item.matches?.('.section-item-collapse-info') || item.querySelector?.('.collapse-info-progress .progress-text, .collapse-info-progress')) {
            const mandatory = getAICourseMandatoryProgress(item);
            if (mandatory) return mandatory.done >= mandatory.total ? 100 : Math.min(99, Math.round(mandatory.done / mandatory.total * 100));
        }
        const studyStatus = item.getAttribute('data-study-status');
        const status = studyStatus || item.getAttribute('data-status') || item.getAttribute('data-learn-status');
        if (studyStatus === '1' || /^(done|finished|completed|已学|已完成)$/i.test(String(status || '').trim())) return 100;
        // schedule 可能是已观看秒数，通用 data-status=1 也可能仅代表可用状态。
        const attrNames = ['data-progress', 'data-percent', 'aria-valuenow'];
        for (const name of attrNames) {
            const raw = item.getAttribute(name);
            if (raw !== null && /^\s*\d+(?:\.\d+)?\s*%?\s*$/.test(raw)) return parseProgress(raw);
        }
        const progress = item.querySelector('[aria-valuenow], [data-progress], [class*="progress"]');
        if (progress) {
            const raw = progress.getAttribute('aria-valuenow') || progress.getAttribute('data-progress') || progress.textContent;
            if (/^\s*\d+(?:\.\d+)?\s*%?\s*$/.test(raw)) return parseProgress(raw);
        }
        const statusNodes = [item, ...item.querySelectorAll('[class*="status"], [class*="progress"], .tag, .el-tag')];
        if (statusNodes.some(node => /^(?:已学|已完成|学习完成|完成学习|100%)$/.test((node.textContent || '').trim()))) return 100;
        return 0;
    }

    function isAICourseItemComplete(item) {
        return getAICourseItemProgress(item) >= 100;
    }

    function getActiveAICourseItem() {
        const resources = getAICourseResourceItems();
        if (!resources.length) {
            // 只有知识点目录的页面，ID 可能在内层标题而 active 位于外壳。
            // 复用目录已核对的唯一活动点；资源卡存在时不回退到旧知识点。
            const point = getAICourseDirectoryState().activePoint;
            return point && isElementVisible(point) ? point : null;
        }
        const items = resources.filter(isElementVisible);
        if (!items.length) return null;
        const activeSelectors = [
            '.active', '.current', '.selected', '.is-active', '.current-resource',
            '[aria-current="true"]', '[aria-selected="true"]', '[data-active="true"]',
        ];
        const marked = items.filter(item => activeSelectors.some(selector => item.matches(selector)) ||
            activeSelectors.slice(4).some(selector => item.querySelector(selector)));
        if (marked.length === 1) return marked[0];
        // 多个目录都留有 active 时不能默认采用第一张旧卡片。
        if (marked.length > 1) {
            const visible = marked.filter(isElementVisible);
            return visible.length === 1 ? visible[0] : null;
        }
        const video = Array.from($$('video, audio')).find(media => isElementVisible(media) &&
            !media.closest('.el-dialog, .ep-dialog, .el-message-box, .ep-message-box, [role="dialog"], .training-custom-dialog'));
        if (video) {
            let current = video.closest('.basic-info-video-card-container, [class*="resource"], .resources-list');
            if (current && !items.includes(current)) {
                current = items.find(item => item.contains(video) || item.contains(current));
            }
            if (current) return current;
        }
        return null;
    }

    function isStudyPage() {
        if (isRootNavigationHref(location.href)) return false;
        return /^(?:studyh5|studyvideoh5|fusioncourseh5|hike)\.zhihuishu\.com$/i.test(location.hostname) || isAICourseClass() || isWisdomMoocClass();
    }

    const EXAM_AUXILIARY_CONTEXT = '.chat-dialog, .chat-panel, .chat-container, .ai-chat, [role="log"], [class*="chat-"], [class*="chat_"], .interaction-corner, .interaction-panel, .comment-editor, .publish-editor';

    function isPolymasExamRoute() {
        if (location.hostname !== 'hike-teaching-center.polymas.com') return false;
        return /^\/agent-course-full\/[^/]+(?:\/|$)/i.test(location.pathname) ||
            /^\/exam-hub\/[^/]+\/stu\/homework\/detail\/[^/]+\/?$/i.test(location.pathname);
    }

    function getPolymasHomeworkQuestion() {
        if (location.hostname !== 'hike-teaching-center.polymas.com' ||
            !/^\/exam-hub\/[^/]+\/stu\/homework\/detail\/[^/]+\/?$/i.test(location.pathname)) return null;
        const dialogs = Array.from(document.querySelectorAll('.to-answer-dialog')).filter(node =>
            isExamContentVisible(node) && !node.closest(EXAM_AUXILIARY_CONTEXT));
        if (dialogs.length !== 1) return null;
        const root = dialogs[0];
        const stems = Array.from(root.querySelectorAll('.inner > .homework-content .desc-cont.markdown-latex-container'))
            .filter(node => isExamContentVisible(node) && !node.closest(EXAM_AUXILIARY_CONTEXT));
        const editors = Array.from(root.querySelectorAll('.inner > .answer-content .polymas-editor-component .tiptap.ProseMirror[contenteditable="true"]'))
            .filter(node => isExamAnswerElementReady(node, root) && !node.closest(EXAM_AUXILIARY_CONTEXT));
        if (stems.length !== 1 || editors.length !== 1) return null;
        const text = formatString(replaceQuestionImagesWithPlaceholders(stems[0]));
        if (text.length < 4) return null;
        return { index: 0, el: root, text, type: 4, options: [], optionEls: [],
            images: extractQuestionImages(stems[0]), isChecked: () => false,
            polymasHomework: true, manualReview: true, answerEditor: editors[0] };
    }

    function isExamPage() {
        if (isPolymasExamRoute()) {
            return Boolean(getPolymasHomeworkQuestion()) ||
                hasStandaloneExamQuestion('.questionContent, .examPaper_subject, .questionBox, .ques-detail', true);
        }
        const host = location.hostname;
        const path = (/^#!?\//.test(location.hash) ? location.hash.replace(/^#!/, '').replace(/^#/, '').split('?')[0] : location.pathname) || '/';
        const aiExamHost = /^(?:ai-smart-course-student-pro|studentexamcomh5|ai)\.zhihuishu\.com$/i.test(host);
        const wisdomMoocHost = /^wisdom-mooc\.zhihuishu\.com$/i.test(host);
        const aiExamRoute = /\/(?:studentReviewTestOrExam|examPreview)(?:\/|$)/i.test(path);
        // 只匹配实际做题页面，不匹配作业/考试列表页
        return (/(?:^|\.)zhihuishu\.com$/i.test(host) && /\/webExamList\/(?:dohomework|doexamination)(?:\/|$)/i.test(path)) ||
               (aiExamHost && aiExamRoute) ||
               // 通用: 页面内存在题目容器(延迟检测)
               (/(?:^|\.)zhihuishu\.com$/i.test(host) && hasStandaloneExamQuestion('.examPaper_subject, .questionBox, .ques-detail', wisdomMoocHost)) ||
               // AI 学习路由也会嵌入填空、简答和自定义选项题；要求明确题根、
               // 非空题干与实际作答控件，不扫描聊天输入框或弹窗中的题目。
               (((aiExamHost && isAICourseClass()) || wisdomMoocHost) && hasStandaloneExamQuestion('.questionContent', true));
    }

    function hasStandaloneExamQuestion(selector, requireAnswerArea = false) {
        const excluded = '.el-dialog, .ep-dialog, .el-message-box, .ep-message-box, [role="dialog"], [role="alertdialog"], .dialog-test, .ai-class-exercise-dialog, .training-custom-dialog, .to-answer-dialog, #answer-helper-panel, #cx-helper-root, #av-exam-panel, ' + EXAM_AUXILIARY_CONTEXT;
        let exercise;
        return Array.from(document.querySelectorAll(selector)).some(node => {
            if (!isExamContentVisible(node) || node.closest(excluded)) return false;
            if (exercise === undefined) exercise = getStudyExerciseDialog() || null;
            if (exercise?.contains(node)) return false;
            if (!requireAnswerArea) return true;
            // questionContent 也可能只是整卷包装器；由各个实际题根负责就绪检测。
            if (node.querySelector('.questionContent, .examPaper_subject, .questionBox, .ques-detail')) return false;
            const stem = node.querySelector('.questionTitle, .question-title, .questionName, .subject_describe, .smallStem_describe, .stem');
            if (!stem || !isExamContentVisible(stem) || !replaceQuestionImagesWithPlaceholders(stem).trim()) return false;
            const options = Array.from(node.querySelectorAll('.el-radio-group > label.el-radio, .el-checkbox-group > label.el-checkbox, ul.radio-view > li, ul.checkbox-view > li, .option-list > li, .subject_node .nodeLab, .optionUl label, .radio-view > li, .checkbox-views label'))
                .filter(option => isExamAnswerElementReady(option, node) && !!replaceQuestionImagesWithPlaceholders(option).trim());
            return options.length >= 2 || getExamAnswerFields({ el: node }).length > 0;
        });
    }

    function isAiExamHost() {
        if (isPolymasExamRoute()) return Boolean(getPolymasHomeworkQuestion()) ||
            hasStandaloneExamQuestion('.questionContent, .examPaper_subject, .questionBox, .ques-detail', true);
        // 新慕课的考试路由尚未确认，仅依据已就绪的独立题目接管。
        if (/^wisdom-mooc\.zhihuishu\.com$/i.test(location.hostname)) {
            return hasStandaloneExamQuestion('.questionContent, .examPaper_subject, .questionBox, .ques-detail', true);
        }
        const hostMatched = /^(?:ai-smart-course-student-pro|studentexamcomh5|ai)\.zhihuishu\.com$/i.test(location.hostname);
        if (!hostMatched) return false;
        const path = (/^#!?\//.test(location.hash) ? location.hash.replace(/^#!/, '').replace(/^#/, '').split('?')[0] : location.pathname) || '/';
        if (/\/(?:studentReviewTestOrExam|examPreview)(?:\/|$)/i.test(path)) return true;
        // AI 课程把练习嵌在 singleCourse/knowledgeStudy 路由中，题目通常异步挂载。
        // 只有检测到题目容器时才切到 AI 答题模式，避免普通学习页误显示答题面板。
        return isAICourseClass() && hasStandaloneExamQuestion('.questionContent, .examPaper_subject, .questionBox, .ques-detail', true);
    }

    function isAICoursePointResultPage() {
        return /^ai-smart-course-student-pro\.zhihuishu\.com$/i.test(location.hostname) && /^\/point\//i.test(location.pathname);
    }

    // ===================== 平台提示保护 =====================
    // 平台根节点和弹层都由框架管理，不能根据后代文字删除/隐藏它们。
    // 错误提示的确认/关闭回调也可能导航到首页，因此只暂停自动操作。
    const PLATFORM_SAFETY_PATTERN = /异常脚本|关闭插件|异常行为|安全验证|身份验证/;
    const PLATFORM_SAFETY_MESSAGE_PATTERN = /^(?:[⚠️!！\s]*|(?:温馨)?提示[:：]?)(?:检测到(?:异常脚本|异常行为)|(?:请|先|需要|手动).{0,12}关闭插件|(?:请|需要|进行|完成).{0,12}(?:安全验证|身份验证))/;

    function isPlatformNoticeHidden(node) {
        if (node.hidden || node.getAttribute('aria-hidden') === 'true') return true;
        const style = getComputedStyle(node);
        return style.display === 'none' || /^(?:hidden|collapse)$/.test(style.visibility) ||
            Number.parseFloat(style.opacity || '1') <= 0.05;
    }

    function isPlatformNoticeVisible(node) {
        if (!isElementVisible(node)) return false;
        for (let parent = node; parent; parent = parent.parentElement) {
            if (isPlatformNoticeHidden(parent)) return false;
        }
        return true;
    }

    // 只汇总真正显示的提示文字，隐藏模板不能触发安全停止锁。
    function getPlatformDialogText(dialog, excludeControls = false) {
        const parts = [];
        const visit = node => {
            if (node.nodeType === Node.TEXT_NODE) { parts.push(node.nodeValue || ''); return; }
            if (node.nodeType !== Node.ELEMENT_NODE || node.matches('script, style, template') || isPlatformNoticeHidden(node)) return;
            if (excludeControls && node !== dialog && node.matches('button, .el-dialog__header, .ep-dialog__header, .el-message-box__header, .ep-message-box__header, .el-dialog__footer, .ep-dialog__footer, .el-message-box__btns, .ep-message-box__btns, .el-dialog__headerbtn, .ep-dialog__headerbtn, [aria-label="关闭"], [aria-label="Close"]')) return;
            node.childNodes.forEach(visit);
        };
        visit(dialog);
        return parts.join('').replace(/\s+/g, '').trim();
    }

    function getBlockingPlatformDialog() {
        const dialogs = Array.from(document.querySelectorAll('.el-dialog, .ep-dialog, .el-message-box, .ep-message-box, [role="dialog"], [role="alertdialog"], [role="alert"], .ant-modal'))
            .filter(dialog => !dialog.closest('#answer-helper-panel, #cx-helper-root, #av-exam-panel'));
        let exercise;
        // 自定义提示只检查短文本叶节点；先排除祖先容器，避免读取整页
        // 聚合文本把隐藏警告或正文引用误当成可见安全提示。
        document.querySelectorAll('p, div, span').forEach(node => {
            if (node.children.length) return;
            const text = (node.textContent || '').replace(/\s+/g, '');
            if (text.length >= 200 || !PLATFORM_SAFETY_MESSAGE_PATTERN.test(text)) return;
            if (node.closest('#answer-helper-panel, #cx-helper-root, #av-exam-panel, .questionContent, .examPaper_subject, .questionBox, .ques-detail, .topic-title, .question-title') || !isPlatformNoticeVisible(node)) return;
            if (exercise === undefined) exercise = getStudyExerciseDialog();
            if (!exercise?.contains(node)) dialogs.push(node);
        });
        const blocking = dialogs
            .filter(dialog => isPlatformNoticeVisible(dialog) && !isStudyExerciseDialog(dialog))
            .map(dialog => ({ dialog, text: getPlatformDialogText(dialog), content: getPlatformDialogText(dialog, true) }))
            .filter(({ text, content }) => {
                return !content || /异常脚本|关闭插件|异常行为|登录|重新登录|网络(?:错误|异常)|加载失败|播放失败|操作失败|访问异常|安全验证|身份验证/.test(text) ||
                    /学习时长|学习时间.*(?:提醒|提示)|休息提醒|用户协议|服务协议|隐私政策|授权协议/.test(text);
            });
        // 多层弹窗并存时，安全提示优先于尚在加载的空白提示。
        return (blocking.find(({ text }) => PLATFORM_SAFETY_PATTERN.test(text)) || blocking[0])?.dialog || null;
    }

    function hasBlockingPlatformDialog() {
        return !!getBlockingPlatformDialog();
    }

    let lastPlatformDialog = null;
    let platformSafetyStopped = false;
    function checkPlatformDialogs() {
        const dialog = getBlockingPlatformDialog();
        if (platformSafetyStopped) return true;
        if (!dialog) {
            lastPlatformDialog = null;
            return false;
        }
        completionSince = 0;
        if (PLATFORM_SAFETY_PATTERN.test(getPlatformDialogText(dialog))) {
            platformSafetyStopped = true;
            stopAllTasks();
            pauseForVerification();
            log.warn('平台安全提示已出现，自动任务已停止；请按平台提示处理后手动重启');
            updatePanelStatus('⏹ 平台安全提示，已停止；处理后手动重启');
            return true;
        }
        if (dialog !== lastPlatformDialog) {
            lastPlatformDialog = dialog;
            log.warn('平台提示尚未处理，已暂停自动操作并保留原页面');
            updatePanelStatus('⏸ 请先处理页面提示');
        }
        return true;
    }

    // ===================== 核心功能模块 =====================

    // --- 获取视频元素 ---
    function getVideo() {
        // SPA 换课会保留旧播放器，弹窗内也可能带预览视频。
        // 只接管可见的学习播放器，不能让隐藏旧视频的 ended 串到当前课。
        const videos = Array.from($$('video')).filter(video => isElementVisible(video) &&
            !video.closest('#answer-helper-panel, #cx-helper-root, #av-exam-panel, .el-dialog, .ep-dialog, .el-message-box, .ep-message-box, [role="dialog"], [role="alertdialog"], .ant-modal, .dialog-test, .ai-class-exercise-dialog, .training-custom-dialog'));
        return videos.find(video => video.matches('#vjs_container_html5_api, #vjs_videoContStudy_html5_api, #vjs_video_contStudy_html5_api')) ||
            videos.find(video => video.id === 'vjs_container_html5_api' || video.id === 'vjs_videoContStudy_html5_api' || video.id === 'vjs_video_contStudy_html5_api') ||
            videos.find(video => video.matches('.vjs-tech')) ||
            (videos.length === 1 ? videos[0] : null);
    }

    function isAudioLesson(item) {
        if (!item) return false;
        const type = item.getAttribute('data-resource-type') || item.getAttribute('data-resources-data-type') ||
            item.getAttribute('data-resource-kind') || item.getAttribute('data-type') || '';
        return /^(?:audio|sound|mp3|wav|m4a|ogg)$/i.test(type.trim()) ||
            item.matches('[class*="basic-info-audio-card"], [class*="basic-info-sound-card"]') || !!item.querySelector('audio');
    }

    function getLearningMedia(active = getActiveLesson()) {
        // 文档打开时，上一资源的播放器有时仍留在可见区域；不能继续播放它。
        if (isConfirmedNonVideoLesson(active)) return null;
        if (isAICourseClass() && !active && getAICourseItems().length) return null;
        if (!isAudioLesson(active)) return getVideo();
        const audios = Array.from($$('audio')).filter(audio => isElementVisible(audio) &&
            !audio.closest('.el-dialog, .ep-dialog, .el-message-box, .ep-message-box, [role="dialog"], [role="alertdialog"], .ant-modal, .dialog-test, .ai-class-exercise-dialog, .training-custom-dialog'));
        const local = audios.filter(audio => active.contains(audio));
        return local.length === 1 ? local[0] : audios.length === 1 ? audios[0] : null;
    }

    const STALL_TIMEOUT_MS = 120000;
    const SWITCH_COOLDOWN_MS = 8000;
    let switchInProgress = false;
    let nextSwitchAllowedAt = 0;
    let unconfirmedLessonSwitch = '';
    let verifyBlocking = false;
    let progressHealth = {
        lessonKey: '',
        percent: -1,
        currentTime: -1,
        lastChangedAt: Date.now(),
        recoveryCount: 0,
    };
    let bufferingHealth = null;
    let completionSince = 0;
    let completionLessonKey = '';
    let aiCompletionBaseline = { lessonKey: '', pointKey: '', done: -1, total: -1 };
    let aiCompletionBlockedKey = '';
    const AI_COMPLETION_CONFIRM_TIMEOUT_MS = 45000;
    let studyPlaybackBinding = null;
    const appliedPlaybackSpeeds = new WeakMap();
    const reportedPlaybackErrors = new WeakMap();
    const playbackAttemptStates = new WeakMap();
    const pendingPlaybackAttempts = new Set();

    function cancelPendingPlaybackAttempt(attempt) {
        attempt.cancelled = true;
        clearTimeout(attempt.timer);
        pendingPlaybackAttempts.delete(attempt);
        if (playbackAttemptStates.get(attempt.video) === attempt) playbackAttemptStates.delete(attempt.video);
        // pause 会取消浏览器仍在等待的 play 请求；已换源时不暂停新课。
        if ((attempt.video.currentSrc || attempt.video.src || '') === attempt.source) {
            try { attempt.video.pause(); } catch (_) {}
        }
    }

    function cancelPendingPlaybackAttempts() {
        for (const attempt of pendingPlaybackAttempts) cancelPendingPlaybackAttempt(attempt);
    }

    function isElementVisible(element) {
        if (!element || !element.isConnected) return false;
        for (let node = element; node; node = node.parentElement) {
            const style = getComputedStyle(node);
            if (node.hidden || node.getAttribute('aria-hidden') === 'true' ||
                style.display === 'none' || /^(?:hidden|collapse)$/.test(style.visibility) ||
                Number.parseFloat(style.opacity || '1') <= 0.05) return false;
        }
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    }

    function reportPlaybackError(video) {
        if (!video?.error) return false;
        const code = Number(video.error.code) || 0;
        const kind = video.tagName === 'AUDIO' ? '音频' : '视频';
        const reason = ({ 1: '播放被中止', 2: `${kind}网络加载失败`, 3: `${kind}解码失败`, 4: `${kind}源不可用或格式不支持` })[code] || `${kind}加载失败`;
        const key = `${video.currentSrc || video.src || ''}:${code}:${video.error.message || ''}`;
        if (reportedPlaybackErrors.get(video) !== key) {
            reportedPlaybackErrors.set(video, key);
            log.warn(`${reason}，请检查平台播放器后重试`);
            updatePanelStatus(`⚠️ ${reason}，请手动检查`);
        }
        return true;
    }

    function isVerificationVisible() {
        return isElementVisible($('.yidun_modal__title'));
    }

    function parseProgress(raw) {
        const text = String(raw ?? '').replace(/\s+/g, '');
        const match = text.match(/(\d+(?:\.\d+)?)%?/);
        if (!match) return 0;
        const value = Number(match[1]);
        if (!Number.isFinite(value)) return 0;
        return Math.max(0, Math.min(100, value));
    }

    function formatProgress(raw) {
        const value = parseProgress(raw);
        return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
    }

    function getLessonItems() {
        if (isAICourseClass()) return getAICourseItems();
        if (isWisdomMoocClass() || isFusionClass()) {
            // 每个目录父项单独决定是否展开子课时。混合目录中只要有一项
            // 含子课时，不能因此丢掉其他没有子项的独立课时。
            const items = Array.from($$('.chapter-item'));
            return items.flatMap(item => {
                const children = Array.from(item.querySelectorAll('.chapter-content-second'))
                    .filter(child => child.closest('.chapter-item') === item);
                return children.length ? children : [item];
            });
        }
        if (isHikeClass()) return Array.from($$('.file-item'));
        const wisdomItems = Array.from($$('.child-info.hasvideo'));
        return wisdomItems.length ? wisdomItems : Array.from($$('.clearfix.video'));
    }

    function isLessonQuestionResource(item) {
        if (!item) return false;
        const typeNodes = [item, ...item.querySelectorAll('[data-resource-type], [data-resources-data-type], [data-resource-kind], [data-type]')];
        const types = typeNodes.flatMap(node => ['data-resource-type', 'data-resources-data-type', 'data-resource-kind', 'data-type']
            .map(name => String(node.getAttribute(name) || '').trim().toLowerCase()).filter(Boolean));
        const questionType = /^(?:exam|examination|homework|assignment|quiz|test|question|questions|exercise|practice|作业|考试|测试|测验|练习|习题|答题|章节测试|单元测试|课后作业)$/;
        if (types.some(type => questionType.test(type))) return true;
        // 已知的视频/图文类型不依靠标题猜测，数字类型只采用已有视频/图文约定。
        if (types.some(type => /^(?:video|11|22|document|article|text|link|12|21)$/.test(type))) return false;
        if (item.matches('[class*="basic-info-exam-card"], [class*="basic-info-homework-card"], [class*="basic-info-question-card"], [class*="basic-info-questions-card"], [class*="basic-info-quiz-card"], [class*="basic-info-test-card"], [class*="basic-info-exercise-card"], [class*="basic-info-practice-card"], .exam-resource, .homework-resource, .quiz-resource, .exercise-resource')) return true;
        const badges = item.querySelectorAll('.resource-type, .resource-type-name, .type-name, .resource-kind, [data-resource-type-label]');
        if (Array.from(badges).some(node => questionType.test((node.textContent || '').replace(/\s+/g, '').toLowerCase()))) return true;
        const links = item.matches('a[href]') ? [item] : Array.from(item.querySelectorAll('a[href]'));
        return links.some(link => {
            try {
                const target = new URL(link.getAttribute('href'), location.href);
                if (!/^(?:https?):$/.test(target.protocol)) return false;
                return /\/(?:examPreview|studentReviewTestOrExam|point|dohomework|doexamination|homework|assignment|quiz|examination|exercise)(?:\/|[?#]|$)/i.test(target.pathname + '/' + target.hash.replace(/^#\/?/, ''));
            } catch (_) { return false; }
        });
    }

    function getExplicitActiveResource(items) {
        const marked = items.filter(item => isElementVisible(item) &&
            (item.matches('.active, .current, .current_play, .selected, .is-active, .current-resource, [aria-current="true"], [aria-selected="true"], [data-active="true"]') ||
            !!item.querySelector('.current-resource, [aria-current="true"], [data-active="true"]')));
        if (marked.length === 1) return marked[0];
        const visible = marked.filter(isElementVisible);
        return visible.length === 1 ? visible[0] : null;
    }

    async function skipCurrentQuestionResource() {
        if (!config.skipAnswer || platformSafetyStopped || verifyBlocking || isVerificationVisible() || checkPlatformDialogs() ||
            switchInProgress || Date.now() < nextSwitchAllowedAt) return;
        if (isAICourseClass()) {
            await advanceAICourseDirectory(true);
            return;
        }
        const aiResources = getAICourseResourceItems();
        const items = aiResources.length ? aiResources : getLessonItems();
        const active = getExplicitActiveResource(items);
        if (!active || !isLessonQuestionResource(active)) {
            if (isExamPage()) updatePanelStatus('已跳过答题；未定位到课程目录，请手动返回课程继续学习');
            return;
        }
        const oldKey = getLessonKey(active);
        if (unconfirmedLessonSwitch === oldKey) return;
        const following = items.slice(items.indexOf(active) + 1);
        const next = following.find(item => item.isConnected && !item.closest('[disabled], [aria-disabled="true"]') &&
            !hasUnsafeStudyLink(item) && !isLessonQuestionResource(item) && !isLessonComplete(item));
        if (!next) {
            updatePanelStatus('后续没有可继续的学习资源；剩余答题章节已按设置跳过');
            return;
        }
        const nextKey = getLessonKey(next);
        if (getStudyExerciseDialog()) return;
        switchInProgress = true;
        nextSwitchAllowedAt = Date.now() + SWITCH_COOLDOWN_MS;
        const generation = taskGeneration, beforeUrl = location.href;
        try {
            updatePanelStatus('正在跳过答题章节，继续后面的学习资源…');
            if (!triggerLessonClick(next)) throw new Error('目录入口不可用');
            const deadline = Date.now() + 8000;
            while (Date.now() < deadline) {
                if (!config.skipAnswer || generation !== taskGeneration || platformSafetyStopped || checkPlatformDialogs()) return;
                if (beforeUrl !== location.href && isRootNavigationHref(location.href)) {
                    stopAllTasks(); updatePanelStatus('已离开课程，请手动返回学习页面'); return;
                }
                const currentResources = getAICourseResourceItems();
                const current = getExplicitActiveResource(currentResources.length ? currentResources : getLessonItems());
                if (current && current !== active && getLessonKey(current) === nextKey) {
                    if (!isExamPage()) afterLessonSwitch();
                    return;
                }
                await sleep(250);
            }
            unconfirmedLessonSwitch = oldKey;
            updatePanelStatus('跳过后的资源切换尚未确认，请手动检查；不会重复跳转');
        } catch (_) {
            unconfirmedLessonSwitch = oldKey;
            updatePanelStatus('后续学习资源入口不可用，请手动切换');
        } finally { switchInProgress = false; }
    }

    function getActiveLesson() {
        if (isAICourseClass()) return getActiveAICourseItem();
        let marked;
        if (isWisdomMoocClass() || isFusionClass()) {
            const lessons = getLessonItems();
            marked = lessons.filter(item => item.matches('.current, [aria-current="true"]') ||
                !item.matches('.chapter-content-second') && !!item.querySelector('.chapter-content-second.current'));
        } else if (isHikeClass()) marked = Array.from($$('.file-item.active'));
        else if ($('.child-info.hasvideo')) marked = Array.from($$('.child-info.hasvideo.current'));
        else marked = Array.from($$('.clearfix.video.current_play'));
        if (marked.length === 1) return marked[0];
        const visible = marked.filter(isElementVisible);
        return visible.length === 1 ? visible[0] : null;
    }

    function getLessonKey(item = getActiveLesson()) {
        if (!item) return '';
        const explicit = item.getAttribute('data-id') || item.getAttribute('data-lesson-id') ||
            item.getAttribute('data-resources-uid') || item.getAttribute('data-resource-uid') ||
            item.getAttribute('data-knowledge-id') || item.getAttribute('data-point-id') ||
            (isAICourseClass() ? item.getAttribute('data-uid') : '');
        if (explicit) return explicit;
        if (isAICourseClass()) {
            const nestedId = item.querySelector('[data-resources-uid], [data-resource-uid], [data-knowledge-id], [data-point-id], [data-uid]');
            if (nestedId) {
                const key = ['data-resources-uid', 'data-resource-uid', 'data-knowledge-id', 'data-point-id', 'data-uid']
                    .map(name => nestedId.getAttribute(name)).find(Boolean);
                if (key) return key;
            }
            // 百分比、已学时长会动态改变，不能并入课时身份导致播放器失去绑定。
            const heading = item.querySelector('.title-text, [title], [class*="title"], [class*="name"]');
            const title = heading?.getAttribute('title') || heading?.textContent;
            if (title?.trim()) return title.replace(/\s+/g, ' ').trim().slice(0, 120);
        }
        const title = item.getAttribute('title') || item.querySelector('[title]')?.getAttribute('title');
        const heading = item.querySelector('.catalogue_title, .item-name, .title');
        const label = (title || heading?.textContent || item.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120);
        // 没有资源 ID 的普通目录以课时顺序定位。同一行的播放标记、百分比、
        // 学习时长和 title 提示会随切课更新，不能把这些文字并入课时身份。
        // 顺序同时区分不同章的同名课时，重绘后的同位置节点仍可确认切换。
        const order = item.querySelector('.hour, .item-num')?.textContent?.replace(/\s+/g, '').trim();
        const index = getLessonItems().indexOf(item);
        if (index >= 0) return `lesson-${index}`;
        return `${order || ''}:${label}`;
    }

    function isLessonComplete(item) {
        if (!item) return false;
        if (isAICourseClass()) return isAICourseItemComplete(item);
        if (item.querySelector('.finish-icon, .icon-finish, .time_icofinish, .child-check')) {
            return true;
        }
        const progress = item.querySelector(
            '.el-progress[aria-valuenow], .progress-num, .rate, [role="progressbar"][aria-valuenow]'
        );
        if (!progress) return false;
        const value = progress.getAttribute('aria-valuenow') ?? progress.textContent;
        return parseProgress(value) >= 100;
    }

    function getStudyLessonIdentity(active = getActiveLesson()) {
        const resource = getLessonKey(active);
        if (!resource || !isAICourseClass()) return resource;
        // 资源 UID 可以跨知识点重复；播放器与异步答案必须绑定到当前点。
        // 导航函数仍使用资源自身 key，避免将路由切换混入目标卡片匹配。
        const point = getAICourseDirectoryState().activePoint;
        return JSON.stringify([location.href, getAICoursePointKey(point), resource]);
    }

    function resetProgressHealth() {
        bufferingHealth = null;
        progressHealth = {
            lessonKey: getStudyLessonIdentity(),
            percent: parseProgress(getCourseProgress()),
            currentTime: Number(getLearningMedia()?.currentTime) || 0,
            lastChangedAt: Date.now(),
            recoveryCount: 0,
        };
    }

    function monitorProgressHealth(progress) {
        const now = Date.now();
        if (verifyBlocking || isVerificationVisible()) {
            bufferingHealth = null;
            progressHealth.lastChangedAt = now;
            return;
        }
        const video = getLearningMedia();
        if (!video || video.paused || video.ended) {
            bufferingHealth = null;
            progressHealth.lastChangedAt = now;
            return;
        }
        const lessonKey = getStudyLessonIdentity();
        const source = video.currentSrc || video.src || '';
        if (video.readyState < 2) {
            if (!bufferingHealth || bufferingHealth.video !== video || bufferingHealth.source !== source ||
                bufferingHealth.lessonKey !== lessonKey) {
                bufferingHealth = { video, source, lessonKey, since: now };
            }
            // 缓冲有独立期限，不能每轮刷新播放停滞时钟而无限等待。
            progressHealth.lastChangedAt = now;
            if (now - bufferingHealth.since >= STALL_TIMEOUT_MS) {
                log.error('媒体连续缓冲 120 秒，已停止自动任务');
                updatePanelStatus('⏹ 缓冲超时，请检查网络或手动重试播放器');
                bufferingHealth = null;
                stopAllTasks();
            }
            return;
        }
        bufferingHealth = null;
        const currentTime = Number(video.currentTime);
        const moved = Number.isFinite(currentTime) &&
            Number.isFinite(progressHealth.currentTime) &&
            currentTime > progressHealth.currentTime + 0.25;
        if (lessonKey !== progressHealth.lessonKey ||
            progress !== progressHealth.percent || moved) {
            progressHealth.lessonKey = lessonKey;
            progressHealth.percent = progress;
            progressHealth.currentTime = Number.isFinite(currentTime) ? currentTime : progressHealth.currentTime;
            progressHealth.lastChangedAt = Date.now();
            progressHealth.recoveryCount = 0;
            return;
        }
        if (Date.now() - progressHealth.lastChangedAt < STALL_TIMEOUT_MS) return;
        if (progressHealth.recoveryCount === 0) {
            progressHealth.recoveryCount = 1;
            progressHealth.lastChangedAt = Date.now();
            log.warn('视频和平台进度连续 120 秒未推进，正在尝试恢复播放');
            updatePanelStatus('⚠️ 进度停滞，正在恢复...');
            video.play().catch(() => {});
            return;
        }
        log.error('视频和平台进度连续 120 秒未推进，已停止自动任务');
        updatePanelStatus('⏹ 进度停滞，请手动检查页面');
        stopAllTasks();
    }

    // --- 页面提示检查：保留平台节点和主题状态 ---
    async function optimizePage(canContinue = () => true) {
        const deadline = Date.now() + 2000;
        while (canContinue() && Date.now() < deadline && !isExamPage() && !getLearningMedia() &&
            !isConfirmedNonVideoLesson(getActiveLesson()) && !hasBlockingPlatformDialog()) {
            await sleep(100);
        }
        if (!canContinue()) return;
        // 与定时清理共用规则，不能把随堂弹题的关闭图标当成普通提示。
        closePopups();

        // 平台容器类名可能复用在应用外壳上，不能按类名删除节点；
        // 主题按钮也可能提交表单或触发平台回调，交给用户自行操作。
        log.info('页面提示检查完成，已保留平台页面结构');
    }

    // --- 保存原始 pause，交给播放保活任务决定是否恢复 ---
    function overridePause() {
        const video = getLearningMedia();
        if (video && !video._pauseOverridden) {
            video._autovisorOriginalPause = video.pause.bind(video);
            video._pauseOverridden = true;
            log.info('已保存视频 pause 方法，由播放保活任务负责恢复');
        }
    }

    function pauseForVerification() {
        cancelPendingPlaybackAttempts();
        bufferingHealth = null;
        progressHealth.lastChangedAt = Date.now();
        const video = getLearningMedia();
        if (video && !video.paused) {
            video.pause();
        }
    }

    // --- 静音控制（静音与恢复声音双向同步） ---
    let volumeBeforeMute = null;
    function setMute() {
        if (platformSafetyStopped) return;
        const video = getLearningMedia();
        if (!video) return;
        const volumeBox = $('.volumeBox');
        if (config.soundOff) {
            if (video.volume !== 0) {
                if (video.volume > 0) volumeBeforeMute = video.volume;
                video.volume = 0;
                if (volumeBox) volumeBox.classList.add('volumeNone');
                log.info('已静音');
            }
            return;
        }
        const restored = Number.isFinite(volumeBeforeMute) && volumeBeforeMute > 0 ? volumeBeforeMute : 1;
        if (video.muted) video.muted = false;
        if (video.volume === 0) video.volume = restored;
        if (volumeBox) volumeBox.classList.remove('volumeNone');
        volumeBeforeMute = null;
    }

    // --- 倍速控制 ---
    function setSpeed() {
        const video = getLearningMedia();
        if (!video || platformSafetyStopped || hasBlockingStudyDialog()) return;
        const speed = Math.max(0.5, Math.min(config.playbackSpeed, 1.8));
        const source = video.currentSrc || video.src || '';
        const applied = appliedPlaybackSpeeds.get(video);
        // 同一视频/同一配置仅尝试一次。平台若主动恢复倍速，尊重播放器状态，
        // 不再每五秒与平台反复争抢 playbackRate。
        if (applied?.speed === speed && applied.source === source) return;
        appliedPlaybackSpeeds.set(video, { speed, source });
        if (video.playbackRate !== speed) {
            video.playbackRate = speed;
            const speedLabel = $('.speedBox span');
            if (speedLabel) speedLabel.innerText = `X ${speed}`;
            log.info(`已设置倍速: ${speed}x`);
        }
    }

    // --- 检测暂停并续播 ---
    async function checkAndPlay() {
        if (!config.autoPlay || platformSafetyStopped) { cancelPendingPlaybackAttempts(); return; }
        if (isVerificationVisible()) {
            verifyBlocking = true;
            pauseForVerification();
            return;
        }
        verifyBlocking = false;
        // 弹题仍待处理时平台会主动暂停；不要和弹题处理流程争抢播放。
        if (exerciseInProgress || hasBlockingStudyDialog()) { cancelPendingPlaybackAttempts(); return; }
        const video = getLearningMedia();
        const source = video?.currentSrc || video?.src || '';
        for (const pending of pendingPlaybackAttempts) {
            if (pending.video !== video || pending.source !== source || pending.generation !== taskGeneration) cancelPendingPlaybackAttempt(pending);
        }
        if (video && reportPlaybackError(video)) return;
        if (video && (!video.paused || video.ended)) {
            const previous = playbackAttemptStates.get(video);
            if (!previous?.pending) playbackAttemptStates.delete(video);
        }
        // 对 ended 的视频调用 play() 会从头重播，让下一集检测错过结束状态。
        if (video && video.paused && !video.ended) {
            const generation = taskGeneration;
            const previous = playbackAttemptStates.get(video);
            const currentAttempt = previous?.source === source && previous.generation === generation ? previous : null;
            if (currentAttempt && (currentAttempt.pending || currentAttempt.blocked || Date.now() < currentAttempt.retryAt)) return;
            const attempt = { video, source, generation, pending: true, cancelled: false, timer: null };
            playbackAttemptStates.set(video, attempt);
            pendingPlaybackAttempts.add(attempt);
            const current = () => !attempt.cancelled && playbackAttemptStates.get(video) === attempt &&
                generation === taskGeneration && config.autoPlay && !platformSafetyStopped && getLearningMedia() === video &&
                (video.currentSrc || video.src || '') === source;
            const finish = () => {
                attempt.pending = false;
                clearTimeout(attempt.timer);
                pendingPlaybackAttempts.delete(attempt);
            };
            const failed = e => {
                if (!attempt.pending) return;
                const live = current();
                finish();
                if (!live) return;
                if (reportPlaybackError(video)) { playbackAttemptStates.delete(video); return; }
                const kind = e?.name || 'Error';
                const blocked = kind === 'NotAllowedError' || kind === 'NotSupportedError';
                playbackAttemptStates.set(video, { source, generation, kind, blocked,
                    retryAt: Date.now() + (kind === 'AbortError' ? 3000 : 15000) });
                if (currentAttempt?.kind === kind) return;
                if (kind === 'NotAllowedError') {
                    log.warn('浏览器未允许自动播放，请手动点击播放器；自动重试已暂停');
                    updatePanelStatus('⏸ 请手动点击播放器以允许播放');
                } else if (kind === 'NotSupportedError') {
                    log.warn('当前媒体源不可播放，请检查平台播放器后重启脚本');
                    updatePanelStatus('⏸ 媒体格式或来源不可用，请手动检查');
                } else if (kind === 'TimeoutError') {
                    updatePanelStatus('⏳ 播放请求等待超时，稍后重试；请检查播放器或网络');
                } else if (kind !== 'AbortError') log.warn(`恢复播放失败（${kind}），稍后再试`);
            };
            const played = () => {
                if (!attempt.pending) return;
                const live = current();
                finish();
                if (!live) return;
                if (exerciseInProgress || hasBlockingStudyDialog() || isVerificationVisible()) {
                    playbackAttemptStates.delete(video);
                    try { video.pause(); } catch (_) {}
                    return;
                }
                if (!reportPlaybackError(video) && !video.paused && !video.ended) {
                    reportedPlaybackErrors.delete(video);
                    playbackAttemptStates.delete(video);
                    log.info('检测到视频暂停，已恢复播放');
                } else {
                    playbackAttemptStates.set(video, { source, generation, retryAt: Date.now() + 15000 });
                }
            };
            // 不占住定时任务的 running 锁。旧播放请求未结束时，下一课仍可正常检测。
            // 同一播放器/来源只保留一次请求，等待过久则取消后按间隔重试。
            attempt.timer = setTimeout(() => {
                if (!attempt.pending) return;
                if (current() && !video.paused && !video.ended) { played(); return; }
                if (current()) { try { video.pause(); } catch (_) {} }
                failed({ name: 'TimeoutError' });
            }, 15000);
            try {
                Promise.resolve(video.play()).then(played, failed);
            } catch (e) { failed(e); }
        }
    }

    // --- 随堂弹题 ---
    let exerciseInProgress = null;
    let exerciseGeneration = 0;
    let aiExerciseAttempts = new WeakMap();
    let aiExerciseTransitions = new WeakMap();
    let studyExerciseAnswerCache = new WeakMap();
    // 聊天消息会跨课保留；归属不随停止/重试清除，避免重新接管旧课未答题。
    const inlineStudyExerciseOwners = new WeakMap();

    function getStudyAnswerMode() {
        return 'ai';
    }

    function invalidateStudyExerciseAnswer() {
        cancelGmRequests('study');
        exerciseGeneration++;
        // 释放当前代次的锁，停止后继续无需等待旧网络请求结束。
        // 旧任务的 finally 只能释放自己的锁，不能干扰新一轮答题。
        exerciseInProgress = null;
        // 一窗多题的请求与缓存挂在各题卡上；停止/换来源后全部失效，
        // 包括暂时隐藏的弹层，继续时不能被上轮尝试锁挡住。
        aiExerciseAttempts = new WeakMap();
        aiExerciseTransitions = new WeakMap();
        studyExerciseAnswerCache = new WeakMap();
    }

    function setSkipAnswer(enabled) {
        const skip = Boolean(enabled);
        config.skipAnswer = skip;
        if (skip) {
            config.autoExam = false;
            stopExamAutomation('已开启跳过答题章节，将继续后面的学习资源。');
        }
        clearMasteryFlowPending();
        saveConfig(config);
        if (typeof refreshSkipAnswerUI === 'function') refreshSkipAnswerUI();
        updatePanelStatus(skip ? '自动切课将跳过作业/测试章节，随堂弹题仍按原设置处理' : '已关闭跳过答题章节');
        if (skip) skipCurrentQuestionResource();
        return skip;
    }


    function setStudyAnswerMode(mode) {
        GM_setValue('av_study_answer_mode', 'ai');
        return true;
    }

    function isInlineStudyExercise(node) {
        if (location.hostname !== 'wisdom-mooc.zhihuishu.com' || !node) return false;
        const root = node.matches('.answer-type-com') ? node : node.closest('.answer-type-com');
        return !!root && root.parentElement?.matches('[id^="answer_"]') &&
            !!root.querySelector('.all-list > .list > .question > .question-container');
    }

    function isCurrentInlineStudyExercise(node) {
        const root = node.matches('.answer-type-com') ? node : node.closest('.answer-type-com');
        const lessonKey = getStudyLessonIdentity();
        // 目录尚未就绪时不猜归属，也不把空身份永久记为当前课。
        if (!root || !lessonKey) return false;
        const messageId = root.parentElement?.id;
        let owner = inlineStudyExerciseOwners.get(root);
        // 框架可以复用组件 DOM，但新的消息 ID 表示本轮收到的新题。
        if (!owner || owner.messageId !== messageId) {
            if (owner) [root, ...root.querySelectorAll('.all-list > .list > .question')].forEach(group => {
                aiExerciseAttempts.delete(group);
                aiExerciseTransitions.delete(group);
                studyExerciseAnswerCache.delete(group);
            });
            owner = { route: location.href, lessonKey, messageId };
            inlineStudyExerciseOwners.set(root, owner);
        }
        return owner.route === location.href && owner.lessonKey === lessonKey;
    }

    function isAiStudyExerciseDialog(dialog) {
        if (!dialog) return false;
        if (isInlineStudyExercise(dialog)) return true;
        const heading = dialog.querySelector('.el-dialog__title, .ep-dialog__title, .training-custom-title .t_center, .dialog-title, .modal-title, h1, h2, h3');
        const title = `${heading?.textContent || ''} ${(dialog.textContent || '').slice(0, 180)}`.replace(/\s+/g, '');
        return dialog.matches('.ai-class-exercise-dialog, .training-custom-dialog') || /AI助教.{0,30}(?:出题|随堂|练习)|AI随堂(?:练习|测试)|AI(?:陪练|伴读)/i.test(title) ||
            (isAICourseClass() && !!dialog.querySelector('.questionContent .el-radio-group, .questionContent .el-checkbox-group'));
    }

    function getStudyExerciseQuestionGroups(dialog) {
        // 新版 AI 陪练在同一弹窗中同时展示多题，共用一个提交按钮。
        // 只采用已确认的题卡边界，出题范围/题型设置不属于答案。
        return Array.from(dialog.querySelectorAll('.all-list > .list > .question'))
            .filter(isElementVisible);
    }

    function isExerciseAnswerUi(node) {
        return !node.closest('.answer-analysis, .analysis, .answer-result, .answer-container, .question-scope, .radio-question-type, .ep-select-dropdown, .ep-tree, [role="listbox"], .ep-slider');
    }

    function isExerciseMetaText(text) {
        const value = formatString(text || '').replace(/\s+/g, '').replace(/^\d+[.、．]?/, '');
        return !value || /AI助教|AI随堂(?:练习|测试)|AI(?:陪练|伴读)|以下所有内容均由AI生成|请注意甄别|学习过程中有问题|随时提问/.test(value) ||
            /^(?:[（(【\[]?(?:单选题?|多选题?|判断题?|不定项选择题?)[）)】\]]?)$/.test(value);
    }

    function getStudyExerciseCandidates() {
        const selectors = [
            '.dialog-test', '.ai-class-exercise-dialog', '.training-custom-dialog', '.el-dialog', '.ep-dialog', '.el-message-box', '.ep-message-box', '[role="dialog"]', '.ant-modal',
            '[id^="answer_"] > .answer-type-com',
            '[class*="exercise"], [class*="practice"], [class*="question-modal"], [class*="dialog"], [class*="modal"], [class*="popup"]',
        ];
        const seen = new Set();
        const result = [];
        selectors.forEach(selector => document.querySelectorAll(selector).forEach(node => {
            if (node.closest('#answer-helper-panel, #cx-helper-root, #av-exam-panel')) return;
            if (node.matches('.el-dialog__body, .el-dialog__header, .el-dialog__footer, .ep-dialog__body, .ep-dialog__header, .ep-dialog__footer, .el-dialog__wrapper, .ep-overlay-dialog')) return;
            if (!seen.has(node)) { seen.add(node); result.push(node); }
        }));
        // 某些版本的弹层没有 role 或固定类名。从准确的标题往上寻找
        // 同时容纳选项及操作按钮的最小容器，不能直接返回应用根节点。
        document.querySelectorAll('h1, h2, h3, h4, p, div, span').forEach(title => {
            if (title.closest('#answer-helper-panel, #cx-helper-root, #av-exam-panel')) return;
            if (title.children.length ||
                !/^(?:AI随堂(?:练习|测试)|AI助教.{0,12}(?:出题|随堂练习)(?:啦)?[!！。]?|AI(?:陪练|伴读))(?:学习过程中有问题[，,]?随时点我[!！。]?)?$/i.test((title.textContent || '').replace(/\s+/g, '')) ||
                !isElementVisible(title)) return;
            let parent = title.parentElement;
            for (let depth = 0; parent && parent !== document.body && depth < 6; depth++, parent = parent.parentElement) {
                if (getAiExerciseChoices(parent).length < 2 || !findExerciseButton(parent, /^(?:提交(?:答案|作答)?|继续学习|继续播放|关闭练习|关闭)$/)) continue;
                if (!seen.has(parent)) { seen.add(parent); result.unshift(parent); }
                break;
            }
        });
        return result;
    }

    function getStudyExerciseRoot(node) {
        if (isInlineStudyExercise(node)) return node.closest('.answer-type-com');
        // 题干和选项的内层 popup/dialog 可能与页脚同级。采用最近的实际弹窗，
        // 避免丢失 AI 标题、题号和提交/关闭控件；不向上扩展到应用外壳。
        const shell = node.closest('.dialog-test, .ai-class-exercise-dialog, .training-custom-dialog, .el-dialog, .ep-dialog, .el-message-box, .ep-message-box, [role="dialog"], .ant-modal');
        if (shell && isStudyExerciseDialog(shell)) return shell;
        for (let parent = node; parent && parent !== document.body; parent = parent.parentElement) {
            const heading = parent.querySelector('.dialog-title, .modal-title, h1, h2, h3');
            if (heading && /^(?:AI助教.{0,12}(?:出题|随堂练习)|AI随堂(?:练习|测试)|AI(?:陪练|伴读))/i.test((heading.textContent || '').replace(/\s+/g, '')) &&
                getAiExerciseChoices(parent).length >= 2 && findExerciseButton(parent, /^(?:提交(?:答案|作答)?|继续学习|继续播放|关闭练习|关闭)$/)) return parent;
            // 未命中明确的标题及题目控件时，只检查少量近邻，不采用整页容器。
            if (parent === node.parentElement?.parentElement?.parentElement) break;
        }
        return node;
    }

    function getAiExerciseChoices(dialog) {
        const selectors = [
            '.topic-item', 'label.el-radio, label.el-checkbox, label.ep-radio, label.ep-checkbox, label.ant-radio-wrapper, label.ant-checkbox-wrapper', '[role="radio"], [role="checkbox"]',
            '.questionContent ul.radio-view > li, .questionContent ul.checkbox-view > li',
            '.option-item, .options-item, .answer-item, .choice-item, .radio-item, .checkbox-item',
            '.topic-list > li, .option-list > li, .options-list > li', '.option',
            'label:has(input[type="radio"]), label:has(input[type="checkbox"])',
        ];
        for (const selector of selectors) {
            const choices = Array.from(dialog.querySelectorAll(selector)).filter(isElementVisible)
                .filter(isExerciseAnswerUi);
            if (choices.length >= 2) return choices.filter(node => !choices.some(other => other !== node && other.contains(node)));
        }
        // 新版随堂练习使用普通 div，A/B 是选项前缀，原生 input 可能被隐藏。
        const inputs = Array.from(dialog.querySelectorAll('input[type="radio"], input[type="checkbox"]')).filter(isExerciseAnswerUi);
        const labelled = inputs.map(input => input.labels?.[0] || input.closest('label') || input.parentElement)
            .filter(node => node && isElementVisible(node) && node.textContent.trim());
        if (labelled.length >= 2 && new Set(labelled).size === labelled.length) return labelled;
        const fallback = Array.from(dialog.querySelectorAll('li, label, div, [role="button"]')).filter(node =>
            isElementVisible(node) && isExerciseAnswerUi(node) &&
            /^[A-H](?:[.．、:：)）\s]+|(?=正确|错误|是|否|对|错))\S/.test((node.textContent || '').trim()));
        const choices = fallback.filter(node => !fallback.some(other => other !== node && node.contains(other)));
        const group = choices[0]?.parentElement;
        return choices.filter(node => node.parentElement === group);
    }

    function readAiExerciseQuestion(dialog) {
        if (getStudyExerciseQuestionGroups(dialog).length > 1) return null;
        const choices = getAiExerciseChoices(dialog);
        const fields = dialog.querySelector('.topic-title, .question-title, .questionTitle, .question-container, .question-stem') ?
            getExamAnswerFields({ el: dialog }).filter(field => isExerciseAnswerUi(field.node)) : [];
        if (choices.length < 2 && !fields.length) return null;
        const cleanOption = value => formatString(value).replace(/^\s*[A-H](?:[.．、:：)）\s]+|(?=正确|错误|是|否|对|错))\s*/i, '').trim();
        const options = choices.map(choice => {
            // 陪练将字母和正文放在相邻 div，textContent 会拼成 B正文。
            // 单独移除已知前缀，保留其余文字与配图，不删正文开头的英文字母。
            const content = choice.cloneNode(true);
            content.querySelectorAll('.prefix, .topic-option-item').forEach(prefix => prefix.remove());
            return cleanOption(replaceQuestionImagesWithPlaceholders(content) || choice.getAttribute('aria-label') ||
                (choice.labels && Array.from(choice.labels).map(label => label.textContent).join(' ')) || choice.value || '') ||
                (choice.querySelector?.('img') ? '[选项配图]' : '');
        });
        if (options.some(option => !option)) return null;
        const candidates = Array.from(dialog.querySelectorAll('.question-container > .title, .topic-title, .question-title, .questionTitle .centent-pre, .questionTitle, .question-stem, .stem, .subject-title, [class*="question"], [class*="subject"]'));
        const usableText = node => {
            if (!isElementVisible(node) || choices.some(choice => choice === node || choice.contains(node) || node.contains(choice))) return '';
            if (node.closest('.el-dialog__header, .ep-dialog__header, .el-dialog__footer, .ep-dialog__footer, .answer, .answer-container, .analysis, .answer-analysis, .answer-result, .question-scope, button, [role="button"]')) return '';
            const clone = node.cloneNode(true);
            clone.querySelectorAll('.topic-title > span > .right, .topic-title > span > .wrong, .answer, .answer-container, .answer-result, .answer-analysis, .question-result').forEach(result => result.remove());
            if (node.matches('.topic-title')) clone.querySelectorAll('.right, .wrong').forEach(result => result.remove());
            const text = formatString(replaceQuestionImagesWithPlaceholders(clone) || clone.textContent || '').trim();
            if (text.length < 4 || isExerciseMetaText(text)) return '';
            return text;
        };
        // 内嵌陪练提交后会移除题型标题内的难度 tag；题目身份只读取正文。
        const inlineStem = isInlineStudyExercise(dialog) ? dialog.querySelector('.question-container > .title > .question-title') : null;
        let stem = inlineStem && usableText(inlineStem) ? inlineStem :
            candidates.map(node => ({ node, text: usableText(node) })).filter(item => item.text)
                .sort((a, b) => b.text.length - a.text.length)[0]?.node;
        if (!stem) {
            const fallback = Array.from(dialog.querySelectorAll('p, div, span'));
            stem = fallback.map(node => ({ node, text: usableText(node) })).filter(item => item.text)
                .sort((a, b) => b.text.length - a.text.length)[0]?.node;
        }
        let question = stem ? usableText(stem) : '';
        const text = (dialog.textContent || '').replace(/\s+/g, '');
        const training = dialog.closest('.training-custom-dialog');
        const trainingType = training?.querySelector('.radio-question-type input:checked')?.value;
        const type = fields.length && choices.length < 2 ? (/简答|问答|论述/.test(text) ? 4 : 2) :
            trainingType === '2' || /多选|多项选择|不定项/.test(text) || choices.some(choice =>
                choice.matches('.el-checkbox, .ep-checkbox, [role="checkbox"], input[type="checkbox"]') || choice.querySelector('input[type="checkbox"]')) ? 1 :
            trainingType === '14' || /判断题|是非题/.test(text) ? 3 : 0;
        const current = dialog.querySelector('.number.active, .number.current, .number.is-active, .number[aria-selected="true"], .number[aria-current="true"]');
        const images = getStudyExerciseImages(dialog, stem, choices);
        // 图片题即使没有文字题干也必须保留一个可追踪占位，后续 AI 会结合 images 作答。
        if (!question && images.length) question = '[题目配图] 请根据题图及选项作答。';
        if (!question) return null;
        const contentKey = JSON.stringify([question, options, type, images]);
        const key = JSON.stringify([current?.textContent || '', contentKey]);
        return { question, options, choices, fields, el: dialog, optionEls: choices, type, images, key, contentKey };
    }

    function getStudyExerciseImages(dialog, stem, choices) {
        // 题图可与文字题干并列，题目外壳也可能同时包含选项。不能只扫描
        // 文字节点，也不能把整个弹窗的助教插画、头像和答案解析送给模型。
        const scopes = new Set([stem, ...choices].filter(Boolean));
        const boundary = '.question-container, .questionContent, .question-content, .question-body, .topic-content, .subject-content';
        [stem, choices[0]].filter(Boolean).forEach(node => {
            const body = node.closest(boundary);
            if (body && (body === dialog || dialog.contains(body))) scopes.add(body);
        });
        // 未使用已知题目类名的旧模板，只扩到题干和全部选项的最小共同体；
        // 标题与题目没有独立容器时保持原题干范围，不扩大为整窗。
        if (stem && choices.length) {
            for (let parent = stem.parentElement; parent && parent !== dialog; parent = parent.parentElement) {
                if (choices.every(choice => parent.contains(choice))) { scopes.add(parent); break; }
            }
        }
        const excluded = '.el-dialog__header, .ep-dialog__header, .dialog-title, .modal-title, .training-custom-title, .el-dialog__footer, .ep-dialog__footer, .dialog-footer, .answer, .answer-container, .answer-result, .question-result, .result-content, .answer-analysis, .analysis, .correct-answer, [role="status"], .question-scope, .radio-question-type';
        const images = [], seenNodes = new Set(), imageKeys = new Set();
        scopes.forEach(scope => examContentQueryAll(scope, 'img').forEach(image => {
            if (seenNodes.has(image)) return;
            seenNodes.add(image);
            if (!isQuestionImage(image) || examComposedClosest(image, excluded)) return;
            const heading = examComposedClosest(image, 'h1, h2, h3, h4');
            if (heading && (!stem || !heading.contains(stem)) && isExerciseMetaText(heading.textContent)) return;
            const optionIndex = choices.findIndex(choice => examComposedContains(choice, image));
            const role = optionIndex >= 0 ? 'option' : 'question';
            const url = getQuestionImageURL(image);
            const key = JSON.stringify([role, optionIndex, url || 'unresolved-' + images.length]);
            if (imageKeys.has(key)) return;
            imageKeys.add(key);
            const descriptor = { url, alt: String(image.getAttribute('alt') || image.getAttribute('title') || '')
                .replace(/\s+/g, ' ').trim().slice(0, 160), role, sourceIndex: images.length };
            if (optionIndex >= 0) descriptor.optionIndex = optionIndex;
            images.push(descriptor);
        }));
        return images;
    }

    function matchAiExerciseAnswers(question, answers) {
        const normalize = text => formatString(String(text || '')).replace(/\s+/g, '').toLowerCase();
        const truth = text => /^(正确|对|是|√|true|t)$/i.test(normalize(text)) ? true :
            /^(错误|错|否|×|false|f)$/i.test(normalize(text)) ? false : null;
        const indices = new Set();
        const normalizedAnswers = (Array.isArray(answers) ? answers : answers == null ? [] : [answers]).flatMap(answer => {
            const value = String(answer ?? '').trim();
            if (question.options.some(option => normalize(option) === normalize(value))) return [value];
            if (question.type === 1 && /^(?:[A-H]{2,8}|[A-H](?:\s*[,，、;；|/\s]\s*[A-H])+)$/.test(value.toUpperCase())) {
                return value.toUpperCase().match(/[A-H]/g) || [];
            }
            if (question.type === 1 && value.includes('||')) return value.split('||').map(part => part.trim());
            return [value];
        });
        for (const answer of normalizedAnswers) {
            const value = String(answer || '').trim();
            let index = -1;
            if (/^[A-H]$/i.test(value)) index = value.toUpperCase().charCodeAt(0) - 65;
            else {
                const matching = question.options.map((option, i) => normalize(option) === normalize(value) ||
                    (question.type === 3 && truth(value) !== null && truth(option) === truth(value)) ? i : -1).filter(i => i >= 0);
                if (matching.length === 1) index = matching[0];
            }
            if (index < 0 || index >= question.choices.length) return null;
            indices.add(index);
        }
        if (!indices.size || (question.type !== 1 && indices.size !== 1)) return null;
        return indices;
    }

    function getLunanApiSourceIdentity() {
        try {
            const helper = (typeof unsafeWindow !== 'undefined' && unsafeWindow.__lunanHelper) || window.__lunanHelper;
            if (helper && typeof helper.getSourceIdentity === 'function') return helper.getSourceIdentity();
        } catch (_) {}
        return JSON.stringify(['ai']);
    }

    function getStudyExerciseSourceIdentity(mode = getStudyAnswerMode()) {
        return getLunanApiSourceIdentity();
    }

    function isStudyExerciseAnswerMatched(question, result) {
        if (!question) return false;
        if (!question.choices.length) return isExamAnswerMatched(question, result);
        const targets = matchAiExerciseAnswers(question, result?.answers);
        return !!targets && question.choices.every((choice, index) =>
            choice.isConnected && isExerciseChoiceSelected(choice) === targets.has(index));
    }

    async function answerAiStudyExercise(dialog, canContinue, { deferSubmit = false, exerciseDialog = dialog } = {}) {
        if (hasExerciseAnswer(dialog)) return true;
        const question = readAiExerciseQuestion(dialog);
        if (!question) {
            updatePanelStatus('⏳ 等待 AI 助教题目和选项加载');
            return false;
        }
        const mode = getStudyAnswerMode();
        const sourceIdentity = getStudyExerciseSourceIdentity(mode);
        const sourceName = 'AI';
        const canAnswer = () => canContinue() && getStudyExerciseSourceIdentity() === sourceIdentity;
        if (!canAnswer()) return false;
        const previous = aiExerciseAttempts.get(dialog);
        if (previous?.key === question.key && previous.sourceIdentity === sourceIdentity && Date.now() < previous.retryAt) return false;
        const sameQuestionContent = () => canAnswer() && dialog.isConnected && isElementVisible(dialog) &&
            readAiExerciseQuestion(dialog)?.key === question.key;
        const sameQuestion = () => sameQuestionContent() &&
            question.choices.every(choice => choice.isConnected && dialog.contains(choice));
        const confirmedOriginal = () => {
            if (!canAnswer() || !dialog.isConnected || !isElementVisible(dialog) || !hasExerciseAnswer(dialog)) return false;
            const current = readAiExerciseQuestion(dialog);
            return !current || current.key === question.key;
        };
        aiExerciseAttempts.set(dialog, { key: question.key, mode, sourceIdentity, retryAt: Date.now() + 20000 });
        updatePanelStatus(`正在使用${sourceName}回答助教随堂题`);
        const cached = studyExerciseAnswerCache.get(dialog);
        const reusable = cached && cached.key === question.key && cached.sourceIdentity === sourceIdentity && cached.route === location.href;
        const result = reusable ? cached.result : await searchAnswer(question.question, question.options, question.type, mode, question.images,
            { group: 'study', isCurrent: sameQuestionContent, blankCount: question.fields?.length || 0 });
        // 提交未确认时复用本题答案，避免异常时重复请求模型。
        // 同题重绘只取消旧节点点击，仍保留结果；换题、停止或切换来源不缓存旧请求。
        if (!reusable && sameQuestionContent() && result?.answers?.length) {
            studyExerciseAnswerCache.set(dialog, { key: question.key, mode, sourceIdentity, route: location.href, result });
        }
        if (!sameQuestion()) return confirmedOriginal();
        // 用户在查询期间自行提交时，以平台结果为准，不再覆盖答案。
        if (hasExerciseAnswer(dialog)) return true;
        if (!question.choices.length) {
            if (!matchAndFill(question, result) || !sameQuestionContent() || !isStudyExerciseAnswerMatched(question, result)) {
                updatePanelStatus('⚠️ 随堂题填空答案未完整写入，请检查题目');
                return false;
            }
            if (deferSubmit) return true;
            const submit = findExerciseButton(exerciseDialog, /^(提交(?:答案|作答)?|确定|确认(?:答案|作答)?|完成作答)$/);
            if (submit) clickExerciseControl(submit, exerciseDialog);
            return waitForExerciseAnswer(dialog, canAnswer, question.key);
        }
        const targets = matchAiExerciseAnswers(question, result?.answers);
        if (!targets) {
            log.warn(`${sourceName}未取得可匹配的助教题答案，保留题窗`);
            updatePanelStatus('⚠️ ' + (result?.message || `${sourceName}返回的答案无法与本题选项匹配，请检查题目或手动作答`));
            return false;
        }
        // 多选先清除错误勾选，单选由平台原生互斥；每一步都核对仍是原题。
        const indices = question.type === 1 ? question.choices.map((_choice, i) => i) : [...targets];
        for (const index of indices) {
            if (confirmedOriginal()) return true;
            if (!sameQuestion()) return false;
            if (hasExerciseAnswer(dialog)) return true;
            const choice = question.choices[index];
            if (isExerciseChoiceSelected(choice) === targets.has(index)) continue;
            if (choice.disabled || choice.matches('.is-disabled, [aria-disabled="true"]') || choice.querySelector('input:disabled')) return false;
            activateExerciseChoice(choice, exerciseDialog);
            await sleep(150);
        }
        if (!sameQuestion()) return confirmedOriginal();
        if (hasExerciseAnswer(dialog)) return true;
        const selected = question.choices.map(isExerciseChoiceSelected);
        if (!selected.every((checked, i) => checked === targets.has(i))) {
            updatePanelStatus('⚠️ AI 助教选项未选中，请检查题目');
            return false;
        }
        if (deferSubmit) return true;
        const submit = findExerciseButton(exerciseDialog, /^(提交(?:答案|作答)?|确定|确认(?:答案|作答)?|完成作答)$/);
        if (submit) clickExerciseControl(submit, exerciseDialog);
        if (!await waitForExerciseAnswer(dialog, canAnswer, question.key)) {
            updatePanelStatus('⚠️ AI 助教题尚未确认提交，已保留题窗');
            return false;
        }
        return true;
    }

    async function answerStudyExerciseBatch(dialog, groups, canContinue) {
        const questions = groups.map(readAiExerciseQuestion);
        if (questions.some(question => !question)) {
            updatePanelStatus('⏳ 等待陪练全部题目加载；请先选择范围和题型');
            return false;
        }
        const sameBatch = () => canContinue() && dialog.isConnected && isElementVisible(dialog) &&
            getStudyExerciseQuestionGroups(dialog).length === groups.length && groups.every((group, index) =>
                group.isConnected && dialog.contains(group) && readAiExerciseQuestion(group)?.key === questions[index].key);
        for (let index = 0; index < groups.length; index++) {
            if (!sameBatch()) return false;
            if (hasExerciseAnswer(groups[index])) continue;
            const cached = studyExerciseAnswerCache.get(groups[index]);
            if (cached?.key === questions[index].key && cached.sourceIdentity === getStudyExerciseSourceIdentity() &&
                cached.route === location.href && isStudyExerciseAnswerMatched(readAiExerciseQuestion(groups[index]), cached.result)) continue;
            updatePanelStatus(`正在处理陪练第 ${index + 1}/${groups.length} 题`);
            if (!await answerAiStudyExercise(groups[index], sameBatch, { deferSubmit: true, exerciseDialog: dialog })) return false;
        }
        // 组件可能在填写后面的题时重绘前面的题；提交前统一核对一遍。
        if (!sameBatch() || !groups.every(group => hasExerciseAnswer(group) ||
            isStudyExerciseAnswerMatched(readAiExerciseQuestion(group), studyExerciseAnswerCache.get(group)?.result))) {
            if (canContinue()) updatePanelStatus('⚠️ 陪练有题目尚未完成，已保留本页');
            return false;
        }
        if (hasExerciseAnswer(dialog)) return true;
        const submit = findExerciseButton(dialog, /^(提交(?:答案|作答)?|确定|确认(?:答案|作答)?|完成作答)$/);
        if (!submit || !clickExerciseControl(submit, dialog)) return false;
        const confirmed = await waitForExerciseAnswer(dialog, sameBatch);
        if (!confirmed && canContinue()) updatePanelStatus('⏳ 陪练已填写，等待平台确认全部题目的提交结果');
        return confirmed;
    }

    function isStudyExerciseDialog(dialog) {
        if (!dialog) return false;
        return dialog.matches('.dialog-test, .ai-class-exercise-dialog') || isAiStudyExerciseDialog(dialog) ||
            !!dialog.querySelector('.topic-item') ||
            (!!dialog.querySelector('.number') && /弹题|出题|随堂|练习/.test(dialog.textContent || ''));
    }

    function getStudyExerciseDialog() {
        const roots = new Set(getStudyExerciseCandidates().map(getStudyExerciseRoot));
        // 聊天中的隐藏题卡也属于首次观察，显现时不能被重新归给下一课。
        roots.forEach(dialog => {
            if (isInlineStudyExercise(dialog)) isCurrentInlineStudyExercise(dialog);
        });
        const candidates = Array.from(roots).filter(dialog => {
            if (!isElementVisible(dialog) || !isStudyExerciseDialog(dialog)) return false;
            // 已提交练习会长期留在聊天记录中，不能持续阻断视频或再次查询。
            if (isInlineStudyExercise(dialog)) return isCurrentInlineStudyExercise(dialog) && !hasExerciseAnswer(dialog);
            // 聊天外壳也可能带 practice/dialog 类名；不能绕过内嵌消息归属。
            if (Array.from(dialog.querySelectorAll('[id^="answer_"] > .answer-type-com')).some(isInlineStudyExercise)) return false;
            const text = (dialog.textContent || '').replace(/\s+/g, '');
            const choices = getAiExerciseChoices(dialog);
            return choices.length >= 2 || dialog.matches('.dialog-test, .ai-class-exercise-dialog, .training-custom-dialog') ||
                /AI助教.{0,30}(?:出题|随堂|练习)|AI随堂(?:练习|测试)|AI(?:陪练|伴读)/i.test(text) &&
                !!findExerciseButton(dialog, /^(?:提交(?:答案|作答)?|继续学习|继续播放|关闭练习|关闭)$/);
        });
        return candidates.find(dialog => !candidates.some(other => other !== dialog && dialog.contains(other))) || null;
    }

    function clickExerciseControl(control, dialog) {
        if (!control || !dialog || !dialog.contains(control) || !control.isConnected || !isElementVisible(control) ||
            platformSafetyStopped || hasBlockingPlatformDialog()) return false;
        return dispatchStudyClick(control);
    }

    function findExerciseCompletionControl(dialog) {
        const labelled = findExerciseButton(dialog, /^(?:关闭练习|继续学习|继续播放|返回视频)$/);
        if (labelled) return labelled;
        // 已现场核对：该图标只关闭新版陪练，回到同一课时，不触发退出课程。
        if (dialog.matches('.training-custom-dialog') && hasExerciseAnswer(dialog)) {
            const close = dialog.querySelector('.training-custom-title .icon');
            if (close && isElementVisible(close)) return close;
        }
        if (dialog.matches('.dialog-test, .ai-class-exercise-dialog, .el-dialog, .ep-dialog, [role="dialog"]') &&
            isStudyExerciseDialog(dialog) && hasExerciseAnswer(dialog)) {
            const close = Array.from(dialog.querySelectorAll('.el-dialog__footer .btn, .el-dialog__footer button, .ep-dialog__footer .btn, .ep-dialog__footer button, .dialog-footer .btn, .dialog-footer button')).find(control =>
                isElementVisible(control) && /^(?:关闭|继续学习|继续播放)$/.test(control.textContent.trim()));
            if (close) return close;
        }
        return null;
    }

    function activateExerciseChoice(choice, dialog) {
        // button/a 形式的自定义选项也不能提交外层表单或跳转；
        // 原生 input/label 保留默认动作，才能正常更新 checked 状态。
        if (choice.closest('button, a[href]')) return clickExerciseControl(choice, dialog);
        choice.click();
        return true;
    }

    function isUnansweredExerciseWarning(dialog) {
        return /未[作做]答.*(?:不能|无法)关闭/.test((dialog?.textContent || '').replace(/\s+/g, ''));
    }

    function hasBlockingStudyDialog() {
        return hasBlockingPlatformDialog() || !!getStudyExerciseDialog() || Array.from($$('.el-message-box, .el-dialog'))
            .some(dialog => isElementVisible(dialog) && !isStudyExerciseDialog(dialog) && isUnansweredExerciseWarning(dialog));
    }

    function dismissExerciseWarning() {
        if (platformSafetyStopped || hasBlockingPlatformDialog()) return;
        // 只关闭明确的“未作答不能关闭”提示，保留下面的题目继续处理。
        Array.from($$('.el-message-box, .el-dialog')).forEach(dialog => {
            if (!isElementVisible(dialog) || isStudyExerciseDialog(dialog) || !isUnansweredExerciseWarning(dialog)) return;
            const close = dialog.querySelector('.el-message-box__headerbtn, .el-dialog__headerbtn, .iconfont.iconguanbi');
            if (close && isElementVisible(close)) clickExerciseControl(close, dialog);
        });
    }

    function isExerciseChoiceSelected(choice) {
        return choice.matches('input:checked, .active, .selected, .is-selected, .checked, .is-checked, .ant-radio-wrapper-checked, .ant-checkbox-wrapper-checked, [aria-checked="true"]') ||
            !!choice.querySelector('input:checked, .is-checked, .ant-radio-checked, .ant-checkbox-checked, [aria-checked="true"], .topic-option-item.active, .item-topic.active') ||
            Array.from(choice.querySelectorAll('svg.topic-option use')).some(use =>
                /#iconxuanzhong$/.test(use.getAttribute('href') || use.getAttribute('xlink:href') || ''));
    }

    function getExerciseQuestionKey(dialog) {
        if (isAiStudyExerciseDialog(dialog)) return readAiExerciseQuestion(dialog)?.contentKey || '';
        return Array.from(dialog.querySelectorAll('.topic-title, .topic-item')).filter(isElementVisible)
            .map(node => (node.textContent || node.getAttribute('aria-label') || node.value || '').trim()).join('\n');
    }

    async function showExerciseQuestion(dialog, number, canContinue) {
        // 题号可能先变蓝、题干稍后才返回。不能沿用上一题尚未消失的 .answer。
        const aiQuestion = isAiStudyExerciseDialog(dialog);
        const previousTransition = aiQuestion ? aiExerciseTransitions.get(dialog) : null;
        const active = number.matches('.active, .current, .is-active, [aria-selected="true"], [aria-current="true"]');
        if (active && (!previousTransition || previousTransition.number !== number)) return true;
        const previousKey = getExerciseQuestionKey(dialog);
        let transition = previousTransition?.number === number ? previousTransition : null;
        if (aiQuestion && !transition) {
            const before = readAiExerciseQuestion(dialog);
            transition = { number, contentKey: before?.contentKey || previousKey, choices: before?.choices || [],
                results: Array.from(dialog.querySelectorAll('.answer, .answer-result, .question-result, .result-content, .answer-analysis, .analysis, .correct-answer, [role="status"]'))
                    .filter(isElementVisible).map(node => ({ node, text: node.textContent || '' })) };
            aiExerciseTransitions.set(dialog, transition);
        }
        if (!active) clickExerciseControl(number, dialog);
        for (let attempt = 0; attempt < 30; attempt++) {
            if (!canContinue() || !dialog.isConnected || !isElementVisible(dialog)) return false;
            if (aiQuestion) {
                const current = readAiExerciseQuestion(dialog);
                const bodyChanged = current && (current.contentKey !== transition.contentKey ||
                    (transition.choices.length > 0 && transition.choices.every(choice => !dialog.contains(choice))));
                const staleResult = transition.results.some(({ node, text }) => dialog.contains(node) &&
                    isElementVisible(node) && (node.textContent || '') === text);
                if (bodyChanged && !staleResult) {
                    aiExerciseTransitions.delete(dialog);
                    return true;
                }
            } else {
                const key = getExerciseQuestionKey(dialog);
                if (key && key !== previousKey) return true;
            }
            await sleep(100);
        }
        return false;
    }

    function hasExerciseAnswer(dialog) {
        const groups = getStudyExerciseQuestionGroups(dialog);
        if (groups.length) return groups.every(hasExerciseAnswer);
        if (isInlineStudyExercise(dialog) && Array.from(dialog.querySelectorAll('.answer-container.is-right, .answer-container.is-wrong')).some(result => {
            const answer = result.querySelector(':scope > .answer-container-answer');
            const analysis = result.querySelector(':scope > .answer-container-result');
            return isElementVisible(result) && !!answer && !!analysis &&
                /^\s*答案\s*[:：]\s*\S/.test(answer.textContent || '') && /^\s*解析\s*[:：]/.test(analysis.textContent || '');
        })) return true;
        // .answer 是平台作答后的答案/解析区。仅看当前弹题内可见的结果，
        // 不能用页面其他题目的 .answer 或单纯勾选状态当作提交成功。
        const aiDialog = isAiStudyExerciseDialog(dialog) || !!dialog.closest('.training-custom-dialog');
        const legacyResult = !aiDialog && Array.from(dialog.querySelectorAll('.answer')).some(answer =>
            isElementVisible(answer) && !answer.querySelector('.topic-item') &&
            !!((answer.textContent || '').trim() || answer.querySelector('img')));
        if (legacyResult) return true;
        if (!aiDialog) return false;
        return Array.from(dialog.querySelectorAll('.answer, .answer-container, .answer-result, .question-result, .result-content, .answer-analysis, .analysis, .correct-answer, [role="status"]'))
            .filter(result => !getAiExerciseChoices(result).length)
            .some(result => isElementVisible(result) &&
                (/正确答案|参考答案|回答正确|回答错误|回答[对错]了|作答成功|提交成功|已作答|答案解析/.test(result.textContent || '') ||
                 result.matches('.answer') && /^\s*答案\s*[:：]\s*\S/.test(result.textContent || '')));
    }

    function findExerciseButton(dialog, textPattern) {
        const selector = 'button, .btn, [role="button"], .el-button' +
            (isInlineStudyExercise(dialog) ? ', .all-list > .list > .submit-btn' : '');
        return Array.from(dialog.querySelectorAll(selector))
            .find(button => isElementVisible(button) && !button.disabled &&
                !button.classList.contains('is-disabled') && button.getAttribute('aria-disabled') !== 'true' &&
                textPattern.test((button.textContent || '').replace(/\s+/g, '')));
    }

    async function waitForExerciseAnswer(dialog, canContinue, questionKey = '') {
        for (let attempt = 0; attempt < (questionKey ? 40 : 20); attempt++) {
            if (!canContinue()) return false;
            if (!isElementVisible(dialog) || !dialog.isConnected) return true;
            const current = questionKey ? readAiExerciseQuestion(dialog) : null;
            if (questionKey && current && current.key !== questionKey) return false;
            if (hasExerciseAnswer(dialog)) return true;
            await sleep(100);
        }
        return false;
    }
    async function skipQuestions() {
        if (!config.autoAnswer || exerciseInProgress || platformSafetyStopped) return;
        if (isHikeClass()) return; // 翻转课不支持自动答题
        if (isVerificationVisible()) {
            verifyBlocking = true;
            pauseForVerification();
            return;
        }
        const dialog = getStudyExerciseDialog();
        if (!dialog) return;
        const generation = exerciseGeneration;
        const route = location.href;
        const lessonKey = getStudyLessonIdentity();
        const sourceIdentity = getStudyExerciseSourceIdentity();
        const inlineOwner = isInlineStudyExercise(dialog) ? inlineStudyExerciseOwners.get(dialog) : null;
        const canContinue = () => generation === exerciseGeneration && route === location.href && config.autoAnswer &&
            lessonKey === getStudyLessonIdentity() && sourceIdentity === getStudyExerciseSourceIdentity() &&
            (!inlineOwner || inlineStudyExerciseOwners.get(dialog) === inlineOwner && dialog.parentElement?.id === inlineOwner.messageId) &&
            !platformSafetyStopped && !isVerificationVisible() && !hasBlockingPlatformDialog();
        const owner = {};
        exerciseInProgress = owner;
        try {
            dismissExerciseWarning();
            const groups = getStudyExerciseQuestionGroups(dialog);
            if (groups.length) {
                if (!hasExerciseAnswer(dialog) && !await answerStudyExerciseBatch(dialog, groups, canContinue)) return;
            } else {
                if (dialog.matches('.training-custom-dialog') && !hasExerciseAnswer(dialog)) {
                    updatePanelStatus('⏸ 请先在 AI 陪练中选择范围和题型，再点击开始出题');
                    return;
                }
                // 目录和题目都使用 el-scrollbar__view，必须从当前可见题窗内找题。
                const numbers = Array.from(dialog.querySelectorAll('.number')).filter(isElementVisible);
                const total = Math.max(1, numbers.length);
                log.info(`检测到 ${total} 道弹题`);
                for (let index = 0; index < total; index++) {
                    if (!canContinue() || !dialog.isConnected || !isElementVisible(dialog)) return;
                    const currentNumbers = Array.from(dialog.querySelectorAll('.number')).filter(isElementVisible);
                    if (numbers.length > 1) {
                        if (!currentNumbers[index]) return;
                        if (!await showExerciseQuestion(dialog, currentNumbers[index], canContinue)) {
                            if (canContinue()) updatePanelStatus('⏳ 弹题切换未确认，请检查题目');
                            return;
                        }
                    }
                    if (!canContinue() || !dialog.isConnected || !isElementVisible(dialog)) return;
                    if (hasExerciseAnswer(dialog)) continue;

                    if (!await answerAiStudyExercise(dialog, canContinue)) return;
                }
            }
            if (!canContinue() || !isElementVisible(dialog) || !dialog.isConnected) return;
            if (isInlineStudyExercise(dialog)) {
                updatePanelStatus('✅ 陪练已提交，继续学习');
                return;
            }
            const close = findExerciseCompletionControl(dialog);
            if (close) {
                clickExerciseControl(close, dialog);
                await sleep(350);
                if (!dialog.isConnected || !isElementVisible(dialog)) log.success('弹题已完成并关闭');
                else updatePanelStatus('⏳ 等待弹题关闭');
            } else {
                updatePanelStatus('✅ 弹题已提交，请手动关闭题窗后继续');
            }
        } catch (e) {
            log.warn('处理弹题时出错: ' + e.message);
        } finally {
            if (exerciseInProgress === owner) exerciseInProgress = null;
            if (canContinue() && !hasBlockingStudyDialog()) await checkAndPlay();
        }
    }

    function dialogTextWithoutControls(dialog) {
        if (!dialog) return '';
        const clone = dialog.cloneNode(true);
        clone.querySelectorAll('button, .el-dialog__header, .el-message-box__header, .el-dialog__footer, .el-message-box__btns, .el-dialog__headerbtn, [aria-label="关闭"], [aria-label="Close"]').forEach(node => node.remove());
        return (clone.textContent || '').replace(/\s+/g, ' ').trim();
    }

    // 空白弹层可能仍在加载课程或题目。保留节点和遮罩供框架继续渲染，
    // 不点击确认、不发送 ESC，也不删除框架持有的 DOM。
    function clearBlankDialogs() {
        return checkPlatformDialogs();
    }

    // --- 关闭其他弹窗 ---
    function closePopups() {
        if (platformSafetyStopped || isVerificationVisible()) return;
        clearBlankDialogs();
        if (hasBlockingPlatformDialog()) return;
        dismissExerciseWarning();
        // 学习时长/完成提醒的关闭回调也可能退出课程，保留给用户处理。
    }

    // --- 检测人机验证 ---
    function checkVerify() {
        const visible = isVerificationVisible();
        if (visible) {
            verifyBlocking = true;
            pauseForVerification();
            log.warn('⚠️ 检测到安全验证，请手动完成验证！');
            updatePanelStatus('⚠️ 需要手动验证！');
            return true;
        }
        if (verifyBlocking) {
            verifyBlocking = false;
            resetProgressHealth();
            updatePanelStatus('▶️ 验证完成，恢复运行');
        }
        return false;
    }

    // AI 目录先切活动项、播放器后换源时，旧视频不能归属到新课时。
    // 保留源和时间绑定，只有换源、换播放器或时间回到起点后才接管新课。
    let aiPlaybackBinding = null;
    function bindLessonPlayback(previous, video, lessonKey) {
        const source = video.currentSrc || video.src || '';
        const time = Number(video.currentTime) || 0;
        if (!previous || previous.video !== video || previous.source !== source) {
            // 视频可能先换源，目录下一帧才更新。为刚换的新源保留一次
            // 短暂的重新归属机会，避免把它永久绑定到上一课。
            const pendingLesson = previous?.lessonKey === lessonKey && !video.ended ? lessonKey : '';
            return { video, source, lessonKey, time, ready: true, pendingLesson, changedAt: Date.now() };
        }
        if (previous.lessonKey !== lessonKey) {
            const sourceArrivedFirst = previous.pendingLesson === previous.lessonKey &&
                Date.now() - previous.changedAt < SWITCH_COOLDOWN_MS && !video.ended;
            previous.lessonKey = lessonKey;
            previous.ready = sourceArrivedFirst;
            previous.pendingLesson = '';
        }
        if (!previous.ready && !video.ended && time + 0.25 < previous.time) previous.ready = true;
        previous.time = time;
        return previous;
    }

    function getAICoursePlayback(active) {
        if (isConfirmedNonVideoLesson(active)) return null;
        const video = getLearningMedia(active);
        const lessonKey = getStudyLessonIdentity(active);
        if (!active || !lessonKey || !video || video.error) return null;
        aiPlaybackBinding = bindLessonPlayback(aiPlaybackBinding, video, lessonKey);
        return aiPlaybackBinding.ready ? video : null;
    }

    function isConfirmedNonVideoLesson(item) {
        if (!item || isLessonQuestionResource(item)) return false;
        const type = item.getAttribute('data-resource-type') || item.getAttribute('data-resources-data-type') ||
            item.getAttribute('data-resource-kind') || item.getAttribute('data-type') || '';
        return /^(?:document|article|text|link|file|pdf|ppt|pptx|doc|docx|12|21)$/i.test(type.trim()) ||
            item.matches('[class*="basic-info-document-card"], [class*="basic-info-article-card"], [class*="basic-info-text-card"], [class*="basic-info-file-card"], [class*="basic-info-link-card"]');
    }

    function isAICourseVideoItem(item) {
        return !!item && !isConfirmedNonVideoLesson(item) && !isAudioLesson(item) && (item.matches('.basic-info-video-card-container') ||
            /^(?:video|11|22)$/i.test(item.getAttribute('data-resource-type') || item.getAttribute('data-resources-data-type') || '') ||
            !!item.querySelector('video'));
    }

    // --- 获取当前学习进度 ---
    function getCourseProgress() {
        const active = getActiveLesson();
        if (!active) return '0%';
        if (isConfirmedNonVideoLesson(active)) {
            if (isAICourseClass()) return `${getAICourseItemProgress(active)}%`;
            if (isLessonComplete(active)) return '100%';
        }
        if (isAICourseClass()) {
            const video = getAICoursePlayback(active);
            if (video &&
                Number.isFinite(video.duration) && video.duration > 0 && video.currentTime >= 0) {
                if (video.ended) return '100%';
                const percent = Math.min(99.9, (video.currentTime / video.duration) * 100);
                return `${percent.toFixed(1)}%`;
            }
            if (isAICourseVideoItem(active) || isAudioLesson(active) || getLearningMedia(active)) return '0%';
            return `${getAICourseItemProgress(active)}%`;
        }
        if (isLessonComplete(active)) return '100%';
        const progress = active.querySelector(
            '.el-progress[aria-valuenow], .progress-num, .rate, [role="progressbar"][aria-valuenow]'
        );
        if (!progress) return '0%';
        return formatProgress(progress.getAttribute('aria-valuenow') ?? progress.textContent);
    }

    // --- 获取未完成的课程列表 ---
    function getUnfinishedLessons() {
        return getLessonItems().filter(item => !isLessonComplete(item));
    }

    function getAICourseProgressPoint(active) {
        const direct = active?.closest?.('.section-item-collapse-info');
        if (direct) return direct;
        try {
            const point = getAICourseDirectoryState().activePoint;
            if (point) return point.matches('.section-item-collapse-info') ? point : (point.querySelector('.section-item-collapse-info') || point);
        } catch (_) {}
        return document.querySelector('.section-item-collapse-info.active');
    }

    function getAICourseMandatorySnapshot(active) {
        const point = getAICourseProgressPoint(active);
        const progress = getAICourseMandatoryProgress(point || document);
        if (!progress) return null;
        return { pointKey: getAICoursePointKey(point || active), done: progress.done, total: progress.total };
    }

    function isAICoursePlatformConfirmed(active, baseline) {
        const excluded = '#answer-helper-panel, #cx-helper-root, #av-exam-panel';
        const card = active?.closest?.('.basic-info-video-card-container, [class*="card-container"], .resource-card, .collapse-item-sub') || active;
        if (card) {
            const icons = [];
            if (card.matches?.('.finished-icon')) icons.push(card);
            if (card.querySelectorAll) icons.push(...card.querySelectorAll('.finished-icon'));
            if (icons.some(icon => !icon.closest(excluded) && /已完成/.test(icon.textContent || ''))) return true;
        }
        if (active && isAICourseItemComplete(active)) return true;
        const point = getAICourseProgressPoint(active);
        if (point && point !== active && isAICourseItemComplete(point)) return true;
        const snapshot = getAICourseMandatorySnapshot(active);
        if (snapshot) {
            if (snapshot.total > 0 && snapshot.done >= snapshot.total) return true;
            if (baseline && baseline.done >= 0 && snapshot.pointKey === baseline.pointKey && snapshot.done > baseline.done) return true;
        }
        return false;
    }

    function isAICourseCurrentMediaFinished(active) {
        if (!active) return false;
        if (isConfirmedNonVideoLesson(active)) return isAICourseItemComplete(active);
        const video = getAICoursePlayback(active);
        if (video) return video.ended === true;
        // 视频尚未加载/仍是上一课的源时，不采用历史目录进度跳课。
        if (isAICourseVideoItem(active) || isAudioLesson(active) || getLearningMedia(active)) return false;
        return isAICourseItemComplete(active);
    }

    function isCurrentLessonFinished() {
        if (isAICourseClass()) {
            const active = getActiveLesson();
            if (!active) return false;
            if (!isAICourseCurrentMediaFinished(active)) return false;
            return isAICoursePlatformConfirmed(active, aiCompletionBaseline);
        }
        // 目录的 100% 可能来自上次观看。必须先确认当前播放器真正结束，
        // 并持续绑定课时和视频源，避免题后切课或旧视频 ended 串到下一课。
        const active = getActiveLesson();
        if (isConfirmedNonVideoLesson(active)) return isLessonComplete(active);
        const video = getLearningMedia(active);
        const lessonKey = getLessonKey();
        if (!video || !lessonKey || video.error) return false;
        studyPlaybackBinding = bindLessonPlayback(studyPlaybackBinding, video, lessonKey);
        return studyPlaybackBinding.ready && video.ended === true;
    }

    async function checkLessonProgress() {
        if (platformSafetyStopped || checkPlatformDialogs()) return;
        if (config.skipAnswer && isLessonQuestionResource(getActiveLesson())) {
            await skipCurrentQuestionResource(); return;
        }
        const progress = getCourseProgress();
        updatePanelProgress(progress);
        if (isVerificationVisible()) {
            verifyBlocking = true;
            pauseForVerification();
            completionSince = 0;
            return;
        }
        verifyBlocking = false;
        if (exerciseInProgress || hasBlockingStudyDialog()) {
            bufferingHealth = null;
            progressHealth.lastChangedAt = Date.now();
            completionSince = 0;
            return;
        }
        monitorProgressHealth(parseProgress(progress));
        const currentKey = getStudyLessonIdentity();
        if (currentKey !== completionLessonKey) {
            completionLessonKey = currentKey;
            completionSince = 0;
            if (aiCompletionBlockedKey && aiCompletionBlockedKey !== currentKey) aiCompletionBlockedKey = '';
        }
        if (isAICourseClass()) {
            const active = getActiveLesson();
            const snapshot = active ? getAICourseMandatorySnapshot(active) : null;
            if (aiCompletionBaseline.lessonKey !== currentKey) {
                aiCompletionBaseline = { lessonKey: currentKey, pointKey: '', done: -1, total: -1 };
            }
            if (snapshot && aiCompletionBaseline.done < 0) {
                aiCompletionBaseline = { lessonKey: currentKey, pointKey: snapshot.pointKey, done: snapshot.done, total: snapshot.total };
            }
            if (!active || !isAICourseCurrentMediaFinished(active)) {
                completionSince = 0;
                if (aiCompletionBlockedKey === currentKey) aiCompletionBlockedKey = '';
                return;
            }
            if (aiCompletionBlockedKey === currentKey) {
                if (!isAICoursePlatformConfirmed(active, aiCompletionBaseline)) {
                    completionSince = 0;
                    pauseForVerification();
                    return;
                }
                aiCompletionBlockedKey = '';
            }
            if (!completionSince) completionSince = Date.now();
            if (isAICoursePlatformConfirmed(active, aiCompletionBaseline)) {
                if (Date.now() - completionSince >= 2000) await switchToNext();
                return;
            }
            const waited = Date.now() - completionSince;
            if (waited >= AI_COMPLETION_CONFIRM_TIMEOUT_MS) {
                aiCompletionBlockedKey = currentKey;
                cancelPendingPlaybackAttempts();
                pauseForVerification();
                updatePanelStatus('⚠️ 视频已结束但平台尚未确认完成，已暂停并保留本页；请检查进度后手动切换');
                completionSince = 0;
                return;
            }
            if (waited >= 2500) {
                const seconds = Math.ceil((AI_COMPLETION_CONFIRM_TIMEOUT_MS - waited) / 1000);
                updatePanelStatus(`⏳ 视频已结束，正在等待平台确认完成（最多约 ${seconds} 秒）…`);
            }
            return;
        }
        if (isCurrentLessonFinished()) {
            if (!completionSince) completionSince = Date.now();
            if (Date.now() - completionSince >= 2000) await switchToNext();
        } else {
            completionSince = 0;
        }
    }

    function getAICoursePointKey(point) {
        if (!point) return '';
        const idNode = point.matches('[data-point-id], [data-knowledge-id]') ? point :
            point.querySelector('[data-point-id], [data-knowledge-id]') ||
            point.closest('[data-point-id], [data-knowledge-id]');
        const id = idNode && (idNode.getAttribute('data-point-id') || idNode.getAttribute('data-knowledge-id'));
        if (id) return `point:${id}`;
        const title = point.querySelector('.title-text, [title], [class*="title"]');
        return `title:${(title?.getAttribute('title') || title?.textContent || point.textContent || '').replace(/\s+/g, ' ').trim()}`;
    }

    // ===================== 新形态课程掌握度提升流程 =====================
    const MASTERY_FLOW_KEY = 'av_mastery_flow_v1';
    const MASTERY_FLOW_MAX_ATTEMPTS = 3;
    let masteryFlowBusy = false;

    function createEmptyMasteryFlowState() {
        return {
            sessionId: '', courseId: '', classId: '', pointKey: '', pointId: '',
            learnUrl: '', pending: '', attempts: {}, forcedAdvance: false, updatedAt: 0,
        };
    }

    function createMasteryFlowSessionId() {
        try {
            if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
        } catch (_) {}
        return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    }

    function normalizeMasteryFlowState(raw) {
        const base = createEmptyMasteryFlowState();
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
        const attempts = {};
        if (raw.attempts && typeof raw.attempts === 'object' && !Array.isArray(raw.attempts)) {
            Object.keys(raw.attempts).forEach(key => {
                const value = Math.floor(Number(raw.attempts[key]));
                if (key && Number.isFinite(value) && value >= 0) attempts[key] = Math.min(99, value);
            });
        }
        return {
            sessionId: typeof raw.sessionId === 'string' ? raw.sessionId : '',
            courseId: raw.courseId == null ? '' : String(raw.courseId),
            classId: raw.classId == null ? '' : String(raw.classId),
            pointKey: raw.pointKey == null ? '' : String(raw.pointKey),
            pointId: raw.pointId == null ? '' : String(raw.pointId),
            learnUrl: typeof raw.learnUrl === 'string' ? raw.learnUrl : '',
            pending: typeof raw.pending === 'string' ? raw.pending : '',
            attempts,
            forcedAdvance: Boolean(raw.forcedAdvance),
            updatedAt: Number(raw.updatedAt) || 0,
        };
    }

    function loadMasteryFlowState() {
        try { return normalizeMasteryFlowState(GM_getValue(MASTERY_FLOW_KEY, null)); }
        catch (_) { return createEmptyMasteryFlowState(); }
    }

    function saveMasteryFlowState(flow) {
        const normalized = normalizeMasteryFlowState(flow);
        normalized.updatedAt = Date.now();
        try { GM_setValue(MASTERY_FLOW_KEY, normalized); } catch (_) {}
        return normalized;
    }

    function clearMasteryFlowPending() {
        const flow = loadMasteryFlowState();
        if (!flow.pending && !flow.forcedAdvance) return flow;
        flow.pending = '';
        flow.forcedAdvance = false;
        return saveMasteryFlowState(flow);
    }

    function clearMasteryExamPending() {
        const flow = loadMasteryFlowState();
        if (flow.pending !== 'exam') return flow;
        flow.pending = '';
        return saveMasteryFlowState(flow);
    }

    function safeMasteryDecode(value) {
        try { return decodeURIComponent(String(value || '')); }
        catch (_) { return String(value || ''); }
    }

    function getAICourseLearnRouteInfo() {
        const path = String(location.pathname || '');
        let match = path.match(/^\/learnPage\/([^/]+)\/([^/]+)\/([^/]+)/i);
        if (!match) match = path.match(/^\/singleCourse\/knowledgeStudy\/([^/]+)\/([^/]+)\/([^/]+)/i);
        if (match) {
            return {
                courseId: safeMasteryDecode(match[1]),
                knowledgeId: safeMasteryDecode(match[2]),
                classId: safeMasteryDecode(match[3]),
            };
        }
        const params = new URLSearchParams(location.search || '');
        return {
            courseId: params.get('courseId') || '',
            knowledgeId: params.get('knowledgeId') || params.get('pointId') || '',
            classId: params.get('classId') || '',
        };
    }

    function getAICoursePointRouteInfo() {
        const match = String(location.pathname || '').match(/^\/point\/([^/]+)\/([^/]+)\/([^/]+)\/([^/]+)\/([^/]+)/i);
        if (!match) return null;
        return {
            courseId: safeMasteryDecode(match[1]),
            recordId: safeMasteryDecode(match[2]),
            testId: safeMasteryDecode(match[3]),
            knowledgeId: safeMasteryDecode(match[4]),
            classId: safeMasteryDecode(match[5]),
        };
    }

    function buildAICourseLearnUrl(courseId, knowledgeId, classId) {
        if (!courseId || !knowledgeId || !classId) return '';
        const enc = value => encodeURIComponent(String(value));
        return `${location.origin}/learnPage/${enc(courseId)}/${enc(knowledgeId)}/${enc(classId)}?catalogActiveTab=personal`;
    }

    function buildCurrentLearnPageUrl(identity) {
        const route = getAICourseLearnRouteInfo();
        const courseId = identity?.courseId || route.courseId;
        const knowledgeId = identity?.knowledgeId || route.knowledgeId;
        const classId = identity?.classId || route.classId;
        return buildAICourseLearnUrl(courseId, knowledgeId, classId) || location.href;
    }

    function resolveLearnUrlFromPointRoute(pointInfo, existingLearnUrl) {
        if (existingLearnUrl) {
            try {
                const url = new URL(existingLearnUrl, location.href);
                if (url.origin === location.origin && /^\/(?:learnPage|singleCourse\/knowledgeStudy)\//i.test(url.pathname)) return url.href;
            } catch (_) {}
        }
        if (pointInfo) return buildAICourseLearnUrl(pointInfo.courseId, pointInfo.knowledgeId, pointInfo.classId);
        return '';
    }

    function getAICoursePointIdValue(point) {
        if (!point) return '';
        const nodes = [point, point.querySelector?.('[data-point-id], [data-knowledge-id]')].filter(Boolean);
        for (const node of nodes) {
            const id = node.getAttribute?.('data-point-id') || node.getAttribute?.('data-knowledge-id');
            if (id) return id;
        }
        return '';
    }

    function getCurrentMasteryPointIdentity(activeState) {
        const route = getAICourseLearnRouteInfo();
        const state = activeState || getAICourseDirectoryState();
        const point = state?.activePoint || null;
        const pointKey = (point && getAICoursePointKey(point)) || (route.knowledgeId ? `route:${route.knowledgeId}` : '');
        const pointId = getAICoursePointIdValue(point) || route.knowledgeId || '';
        return {
            courseId: route.courseId, classId: route.classId, knowledgeId: route.knowledgeId,
            pointKey, pointId,
        };
    }

    function isMasteryFlowForIdentity(flow, identity) {
        if (!flow || !identity) return false;
        if (flow.pointKey && identity.pointKey && flow.pointKey === identity.pointKey) return true;
        if (flow.pointId && identity.pointId && flow.pointId === identity.pointId) return true;
        if (identity.knowledgeId && (flow.pointId === identity.knowledgeId || flow.pointKey === `route:${identity.knowledgeId}` || flow.pointKey === identity.knowledgeId)) return true;
        if (flow.learnUrl && identity.knowledgeId) {
            try {
                const url = new URL(flow.learnUrl, location.href);
                const match = url.pathname.match(/^\/learnPage\/([^/]+)\/([^/]+)\/([^/]+)/i) ||
                    url.pathname.match(/^\/singleCourse\/knowledgeStudy\/([^/]+)\/([^/]+)\/([^/]+)/i);
                if (match && safeMasteryDecode(match[2]) === identity.knowledgeId) return true;
            } catch (_) {}
        }
        return false;
    }

    function syncMasteryFlowForIdentity(identity) {
        let flow = loadMasteryFlowState();
        const courseChanged = (identity.courseId && flow.courseId && identity.courseId !== flow.courseId) ||
            (identity.classId && flow.classId && identity.classId !== flow.classId);
        if (courseChanged) flow = createEmptyMasteryFlowState();
        if (identity.courseId) flow.courseId = identity.courseId;
        if (identity.classId) flow.classId = identity.classId;
        if (!flow.sessionId) flow.sessionId = createMasteryFlowSessionId();
        const matched = isMasteryFlowForIdentity(flow, identity);
        const oldPointKey = flow.pointKey;
        if (!matched && (flow.pointKey || flow.pointId)) {
            flow.forcedAdvance = false;
            if (flow.pending === 'exam' || flow.pending === 'returnLearn') flow.pending = '';
        }
        if (matched && oldPointKey && identity.pointKey && oldPointKey !== identity.pointKey &&
            flow.attempts[oldPointKey] !== undefined && flow.attempts[identity.pointKey] === undefined) {
            flow.attempts[identity.pointKey] = flow.attempts[oldPointKey];
        }
        if (identity.pointKey) flow.pointKey = identity.pointKey;
        if (identity.pointId) flow.pointId = identity.pointId;
        flow.learnUrl = buildCurrentLearnPageUrl(identity);
        return flow;
    }

    function parseLabeledMasteryPercent(text) {
        const cleaned = String(text || '').replace(/\s+/g, '');
        if (!cleaned || !/%/.test(cleaned)) return null;
        let match = cleaned.match(/掌握(?:度|率|情况)?[^0-9%]{0,12}(\d{1,3}(?:\.\d+)?)%/) ||
            cleaned.match(/(\d{1,3}(?:\.\d+)?)%[^0-9%]{0,12}掌握(?:度|率|情况)?/);
        if (!match) return null;
        const value = Number(match[1]);
        return Number.isFinite(value) && value >= 0 && value <= 100 ? Math.round(value * 10) / 10 : null;
    }

    function parsePlainMasteryPercent(text) {
        const cleaned = String(text || '').replace(/\s+/g, '');
        if (!cleaned || !/%/.test(cleaned)) return null;
        const match = cleaned.match(/(\d{1,3}(?:\.\d+)?)%/);
        if (!match) return null;
        const value = Number(match[1]);
        return Number.isFinite(value) && value >= 0 && value <= 100 ? Math.round(value * 10) / 10 : null;
    }

    function readSimplifiedMasteryNow() {
        const excluded = '#answer-helper-panel, #cx-helper-root, #av-exam-panel';
        const selectors = ['.simplified-mastery__summary', '.simplified-mastery', '[class*="mastery"]'];
        const seen = new Set();
        const candidates = [];
        selectors.forEach(selector => {
            document.querySelectorAll(selector).forEach(node => {
                if (seen.has(node) || node.closest(excluded) || !isElementVisible(node)) return;
                seen.add(node);
                const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
                if (!text || text.length > 180 || !/%/.test(text)) return;
                const labeled = parseLabeledMasteryPercent(text);
                if (labeled !== null) {
                    candidates.push({ value: labeled, priority: 0, length: text.length });
                    return;
                }
                const plain = parsePlainMasteryPercent(text);
                if (plain !== null) candidates.push({ value: plain, priority: 1, length: text.length });
            });
        });
        if (!candidates.length) return null;
        candidates.sort((a, b) => a.priority - b.priority || a.length - b.length);
        return candidates[0].value;
    }

    function readPointResultMasteryNow() {
        const excluded = '#answer-helper-panel, #cx-helper-root, #av-exam-panel';
        if (!document.body) return null;
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                const value = node.nodeValue || '';
                if (!/掌握/.test(value)) return NodeFilter.FILTER_REJECT;
                if (node.parentElement?.closest?.(excluded)) return NodeFilter.FILTER_REJECT;
                return NodeFilter.FILTER_ACCEPT;
            },
        });
        let best = null;
        let node;
        while ((node = walker.nextNode())) {
            let el = node.parentElement;
            for (let depth = 0; el && depth < 4; depth++, el = el.parentElement) {
                if (el.closest(excluded)) break;
                const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
                if (!text || text.length > 120 || !text.includes('%')) continue;
                const value = parseLabeledMasteryPercent(text);
                if (value === null || !isElementVisible(el)) continue;
                const length = text.length;
                if (!best || length < best.length) best = { value, length };
                if (best && best.length <= 24) break;
            }
        }
        return best ? best.value : null;
    }

    async function readMasteryStably(readFn, canContinue = () => true, timeoutMs = 1800) {
        const started = Date.now();
        let candidate = null, last = null, sameCount = 0;
        while (Date.now() - started < timeoutMs) {
            if (!canContinue()) return null;
            const value = readFn();
            if (value !== null && value !== undefined) {
                candidate = value;
                if (value === last) sameCount++;
                else { last = value; sameCount = 1; }
                if (sameCount >= 2 && Date.now() - started >= Math.min(1200, timeoutMs)) return value;
            }
            const remaining = timeoutMs - (Date.now() - started);
            if (remaining <= 0) break;
            await sleep(Math.min(300, remaining));
        }
        if (!canContinue()) return null;
        return candidate;
    }

    function getMasteryActionButton() {
        const excluded = '#answer-helper-panel, #cx-helper-root, #av-exam-panel';
        const buttons = Array.from(document.querySelectorAll('button.simplified-mastery__action, .simplified-mastery__action'));
        return buttons.find(button => {
            if (button.closest(excluded) || !isElementVisible(button)) return false;
            if (button.disabled || button.getAttribute('aria-disabled') === 'true' || button.matches('.is-disabled, [disabled]') ||
                button.closest('[disabled], [aria-disabled="true"], .is-disabled')) return false;
            return true;
        }) || null;
    }

    function hasRemainingIncompleteAICourseResource() {
        const state = getAICourseDirectoryState();
        const resources = state.resources || [];
        if (!resources.length) return false;
        const canStudy = item => item.isConnected && !item.closest('[disabled], [aria-disabled="true"]') &&
            !hasUnsafeStudyLink(item) && !isLessonComplete(item) && !isAICourseUnderConstruction(item) &&
            (!config.skipAnswer || !isLessonQuestionResource(item));
        const index = resources.indexOf(state.activeResource);
        const pending = index >= 0 ? resources.slice(index + 1) : resources;
        return pending.some(canStudy);
    }

    async function handleMasteryFlowBeforeAdvance(options = {}) {
        if (!isAICourseClass() || !config.autoAnswer || config.skipAnswer || !config.examAutoSubmit) return false;
        if (platformSafetyStopped || verifyBlocking || isVerificationVisible() || getBlockingPlatformDialog() ||
            getStudyExerciseDialog() || hasBlockingStudyDialog() || exerciseInProgress || switchInProgress || examRun || isExamPage()) return false;
        if (masteryFlowBusy) return true;
        masteryFlowBusy = true;
        const canContinue = typeof options.canContinue === 'function' ? options.canContinue : () => !platformSafetyStopped;
        try {
            if (!canContinue()) return false;
            const identity = getCurrentMasteryPointIdentity();
            if (!identity.pointKey) return false;
            let flow = syncMasteryFlowForIdentity(identity);
            if (flow.forcedAdvance && isMasteryFlowForIdentity(flow, identity)) {
                flow.forcedAdvance = false;
                flow.pending = '';
                saveMasteryFlowState(flow);
                updatePanelStatus('掌握度已达标，继续后续学习');
                return false;
            }
            if (flow.pending === 'exam' || flow.pending === 'returnLearn') {
                flow.pending = '';
                saveMasteryFlowState(flow);
            }
            const mastery = await readMasteryStably(readSimplifiedMasteryNow, canContinue, 1800);
            if (!canContinue()) return false;
            flow = syncMasteryFlowForIdentity(identity);
            const threshold = clampMasteryThreshold(config.masteryThreshold);
            if (mastery === null) return false;
            if (mastery >= threshold) {
                if (flow.pending || flow.forcedAdvance) {
                    flow.pending = '';
                    flow.forcedAdvance = false;
                    saveMasteryFlowState(flow);
                }
                if (options.resume) updatePanelStatus(`掌握度 ${mastery}% 已达标，继续后续学习`);
                return false;
            }
            const attemptKey = identity.pointKey;
            const attempts = flow.attempts[attemptKey] || 0;
            if (attempts >= MASTERY_FLOW_MAX_ATTEMPTS) {
                flow.forcedAdvance = true;
                flow.pending = '';
                saveMasteryFlowState(flow);
                updatePanelStatus(`掌握度 ${mastery}% 未达 ${threshold}%，已尝试 ${attempts} 次，继续后续学习`);
                return false;
            }
            const button = getMasteryActionButton();
            if (!button) {
                updatePanelStatus(`掌握度 ${mastery}% 未达 ${threshold}%，提升练习入口暂不可用`);
                return false;
            }
            flow.attempts[attemptKey] = attempts + 1;
            flow.pending = 'exam';
            flow.pointKey = identity.pointKey;
            flow.pointId = identity.pointId || flow.pointId;
            flow.learnUrl = buildCurrentLearnPageUrl(identity);
            saveMasteryFlowState(flow);
            const beforeHref = location.href;
            const beforePath = location.pathname + location.hash;
            updatePanelStatus(`掌握度 ${mastery}% 未达 ${threshold}%，正在进入提升练习（第 ${attempts + 1}/${MASTERY_FLOW_MAX_ATTEMPTS} 次）…`);
            if (!dispatchStudyClick(button)) {
                flow.attempts[attemptKey] = attempts;
                flow.pending = '';
                saveMasteryFlowState(flow);
                nextSwitchAllowedAt = Date.now() + SWITCH_COOLDOWN_MS;
                updatePanelStatus('提升练习入口不可用，已保留当前学习页');
                return true;
            }
            const deadline = Date.now() + 2500;
            let changed = false;
            while (Date.now() < deadline) {
                const pathNow = location.pathname + location.hash;
                if (location.href !== beforeHref || pathNow !== beforePath || isExamPage() || isAICoursePointResultPage()) {
                    changed = true;
                    break;
                }
                await sleep(150);
            }
            if (!changed) {
                const current = loadMasteryFlowState();
                if (current.pending === 'exam' && current.pointKey === attemptKey) {
                    current.pending = '';
                    current.attempts[attemptKey] = attempts;
                    saveMasteryFlowState(current);
                } else if (flow.pending === 'exam') {
                    flow.pending = '';
                    flow.attempts[attemptKey] = attempts;
                    saveMasteryFlowState(flow);
                }
                nextSwitchAllowedAt = Date.now() + SWITCH_COOLDOWN_MS;
                updatePanelStatus('提升练习入口未跳转，已保留当前学习页并暂停自动进入');
                log.warn('掌握度提升练习点击后未检测到页面变化，已回滚本次尝试');
            } else {
                nextSwitchAllowedAt = Date.now() + SWITCH_COOLDOWN_MS;
            }
            return true;
        } finally {
            masteryFlowBusy = false;
        }
    }

    async function handleAICoursePointResultPage(canContinue = () => true) {
        if (!isAICoursePointResultPage()) return;
        const pointInfo = getAICoursePointRouteInfo();
        let flow = loadMasteryFlowState();
        if (!flow.sessionId) flow.sessionId = createMasteryFlowSessionId();
        if (pointInfo) {
            const courseChanged = (pointInfo.courseId && flow.courseId && pointInfo.courseId !== flow.courseId) ||
                (pointInfo.classId && flow.classId && pointInfo.classId !== flow.classId);
            if (courseChanged) flow = createEmptyMasteryFlowState();
            if (!flow.sessionId) flow.sessionId = createMasteryFlowSessionId();
            if (pointInfo.courseId) flow.courseId = pointInfo.courseId;
            if (pointInfo.classId) flow.classId = pointInfo.classId;
            if (!flow.pointId && pointInfo.knowledgeId) flow.pointId = pointInfo.knowledgeId;
            if (!flow.pointKey && pointInfo.knowledgeId) flow.pointKey = `route:${pointInfo.knowledgeId}`;
        }
        flow.learnUrl = resolveLearnUrlFromPointRoute(pointInfo, flow.learnUrl) || flow.learnUrl;
        const mastery = await readMasteryStably(readPointResultMasteryNow, canContinue, 1800);
        if (!canContinue()) return;
        const threshold = clampMasteryThreshold(config.masteryThreshold);
        const attemptKey = flow.pointKey;
        const attempts = attemptKey ? (flow.attempts[attemptKey] || 0) : 0;
        if (mastery !== null && mastery >= threshold) {
            flow.forcedAdvance = true;
            updatePanelStatus(`掌握度 ${mastery}% 已达标，正在返回学习页…`);
        } else if (mastery !== null && attempts >= MASTERY_FLOW_MAX_ATTEMPTS) {
            flow.forcedAdvance = true;
            updatePanelStatus(`掌握度 ${mastery}% 未达 ${threshold}%，已尝试 ${attempts} 次，正在返回学习页继续后续内容…`);
        } else {
            flow.forcedAdvance = false;
            updatePanelStatus(mastery !== null ? `掌握度 ${mastery}% 未达 ${threshold}%，正在返回学习页继续提升…` : '答题已结束，正在返回学习页…');
        }
        flow.pending = 'returnLearn';
        flow = saveMasteryFlowState(flow);
        const target = resolveLearnUrlFromPointRoute(pointInfo, flow.learnUrl);
        await sleep(1000);
        if (!canContinue()) return;
        if (target && target !== location.href) {
            try { location.assign(target); }
            catch (_) { try { location.href = target; } catch (__) {} }
        }
        const deadline = Date.now() + 3000;
        while (Date.now() < deadline && canContinue() && isAICoursePointResultPage()) await sleep(200);
        if (!canContinue()) return;
        if (!isAICoursePointResultPage()) return;
        const back = findPointResultBackControl();
        if (back) dispatchStudyClick(back);
        const fallbackDeadline = Date.now() + 2500;
        while (Date.now() < fallbackDeadline && canContinue() && isAICoursePointResultPage()) await sleep(200);
        if (canContinue() && isAICoursePointResultPage()) {
            updatePanelStatus('请点击页面返回学习页继续，掌握度不足时最多尝试 3 次');
        }
    }

    function findPointResultBackControl() {
        const excluded = '#answer-helper-panel, #cx-helper-root, #av-exam-panel';
        const controls = Array.from(document.querySelectorAll('button, a, [role="button"], .el-button'));
        return controls.find(node => {
            if (node.closest(excluded) || !isElementVisible(node)) return false;
            if (node.disabled || node.getAttribute('aria-disabled') === 'true' || node.closest('[disabled], [aria-disabled="true"]')) return false;
            const text = (node.textContent || '').replace(/\s+/g, '').trim();
            return /^(?:返回学习|返回课程|返回继续学习|继续学习|返回)$/.test(text) || /返回学习页|继续学习/.test(text);
        }) || null;
    }

    async function resumeMasteryFlowOnLearnPage(canContinue = () => true) {
        if (!isAICourseClass() || isExamPage() || isAICoursePointResultPage()) return;
        let flow = loadMasteryFlowState();
        if (!flow.pending && !flow.forcedAdvance) return;
        let state = getAICourseDirectoryState();
        let identity = getCurrentMasteryPointIdentity(state);
        const deadline = Date.now() + 5000;
        while (!state.activePoint && !identity.pointKey && Date.now() < deadline && canContinue()) {
            await sleep(300);
            state = getAICourseDirectoryState();
            identity = getCurrentMasteryPointIdentity(state);
        }
        if (!canContinue()) return;
        if (!identity.pointKey) return;
        if (!isMasteryFlowForIdentity(flow, identity)) {
            flow.pending = '';
            flow.forcedAdvance = false;
            saveMasteryFlowState(flow);
            return;
        }
        if (flow.forcedAdvance) {
            const synced = syncMasteryFlowForIdentity(identity);
            synced.forcedAdvance = false;
            synced.pending = '';
            saveMasteryFlowState(synced);
            updatePanelStatus('掌握度已达标，继续后续学习');
            await sleep(300);
            if (canContinue() && !platformSafetyStopped && !verifyBlocking && !isVerificationVisible() && !getBlockingPlatformDialog() &&
                !getStudyExerciseDialog() && !hasBlockingStudyDialog() && !exerciseInProgress && !switchInProgress && !examRun && !isExamPage()) {
                await advanceAICourseDirectory();
            }
            return;
        }
        if (flow.pending === 'returnLearn') {
            const handled = await handleMasteryFlowBeforeAdvance({ resume: true, canContinue });
            if (handled) return;
            const after = loadMasteryFlowState();
            if (after.forcedAdvance && isMasteryFlowForIdentity(after, identity)) {
                after.forcedAdvance = false;
                after.pending = '';
                saveMasteryFlowState(after);
                if (canContinue() && !platformSafetyStopped && !verifyBlocking && !isVerificationVisible() && !getBlockingPlatformDialog() &&
                    !getStudyExerciseDialog() && !hasBlockingStudyDialog() && !exerciseInProgress && !switchInProgress && !examRun && !isExamPage()) {
                    await advanceAICourseDirectory();
                }
            }
            return;
        }
        if (flow.pending === 'exam') {
            flow.pending = '';
            saveMasteryFlowState(flow);
        }
    }

    function expandCollapsedAICourseSections() {
        const excluded = '#answer-helper-panel, #cx-helper-root, #av-exam-panel';
        const headers = Array.from(new Set([
            ...document.querySelectorAll('.el-collapse-item__header'),
            ...document.querySelectorAll('button.el-collapse-item__header'),
        ])).filter(header => {
            if (header.closest(excluded) || !isElementVisible(header)) return false;
            if (header.disabled || header.closest('[disabled], [aria-disabled="true"]')) return false;
            const item = header.closest('.el-collapse-item');
            if (header.getAttribute('aria-expanded') === 'true' || item?.classList.contains('is-active')) return false;
            return true;
        });
        let clicked = 0;
        for (const header of headers) {
            if (clicked >= 20) break;
            if (dispatchStudyClick(header)) clicked++;
        }
        return clicked;
    }

    function getAICourseDirectoryState() {
        const allResources = getAICourseResourceItems();
        // 资源面板只代表当前知识点。隐藏的旧面板不能进入下一个资源候选集。
        const resources = allResources.filter(isElementVisible);
        const points = getAICoursePointItems().filter(point => !point.closest('.resources-list, .resource-list') &&
            !allResources.some(resource => resource === point || resource.contains(point)));
        const activeResource = getExplicitActiveResource(resources);
        const activeSelector = '.active, .current, .selected, .is-active, [aria-current="true"], [aria-selected="true"], [data-active="true"]';
        const marked = points.filter(point => {
            if (point.matches(activeSelector) || point.querySelector('.title-text')?.matches(activeSelector)) return true;
            if (point.matches('.title-text') && point.closest('.section-item-collapse-info')?.matches(activeSelector)) return true;
            const ownInfo = point.matches('.section-item-collapse-info') ? point : point.querySelector('.section-item-collapse-info');
            if (ownInfo?.matches(activeSelector) && ownInfo.querySelector('.title-text')) return true;
            // ID 可能挂在标题内层，active 挂在外层目录行。仅允许包含此
            // 唯一知识点的目录外壳提供活动状态，不能继承整章的 active。
            for (let wrapper = point.parentElement; wrapper; wrapper = wrapper.parentElement) {
                if (wrapper.matches('.section-item-collapse-info, .collapse-item-sub, [data-point-id], [data-knowledge-id]') &&
                    wrapper.matches(activeSelector) && !points.some(other => other !== point && wrapper.contains(other))) return true;
            }
            return false;
        });
        let activePoint = marked.length === 1 ? marked[0] : null;
        if (!activePoint) {
            // 新形态课程活动点：.section-item-collapse-info.active .title-text
            const activeTitles = Array.from(document.querySelectorAll('.section-item-collapse-info.active .title-text'))
                .filter(node => !node.closest('#answer-helper-panel, #cx-helper-root, #av-exam-panel') && isElementVisible(node));
            if (activeTitles.length === 1) {
                const owner = activeTitles[0].closest('.section-item-collapse-info');
                const match = points.find(point => point === owner || point === activeTitles[0] || point.contains(activeTitles[0]) || owner?.contains(point));
                if (match) activePoint = match;
            }
        }
        if (!activePoint && activeResource) {
            const owner = activeResource.closest('[data-point-id], [data-knowledge-id]');
            const ownerId = owner && (owner.getAttribute('data-point-id') || owner.getAttribute('data-knowledge-id'));
            const owners = points.filter(point => point.contains(activeResource) || ownerId && getAICoursePointKey(point) === `point:${ownerId}`);
            if (owners.length === 1) activePoint = owners[0];
        }
        return { points, resources, activePoint, activeResource };
    }

    let failedAICourseDirectoryKeys = [];

    async function advanceAICourseDirectory(skippingQuestion = false) {
        const before = getAICourseDirectoryState();
        const active = before.activeResource || (!before.resources.length ? before.activePoint : null);
        if (!active || skippingQuestion && !isLessonQuestionResource(active)) {
            if (!skippingQuestion) updatePanelStatus('⚠️ 未确认当前知识点或活动资源，请检查课程目录');
            return;
        }
        if (getStudyExerciseDialog()) return;
        const oldPointKey = getAICoursePointKey(before.activePoint);
        const oldResourceKey = before.activeResource ? getLessonKey(before.activeResource) : '';
        // 不同知识点可以复用同一资源 UID，重试身份必须包含知识点。
        const oldKey = `ai:${oldPointKey}|${oldResourceKey}`;
        if (!unconfirmedLessonSwitch) failedAICourseDirectoryKeys = [];
        if (unconfirmedLessonSwitch === oldKey || failedAICourseDirectoryKeys.includes(oldKey)) return;
        const markUnconfirmed = () => {
            const current = getAICourseDirectoryState();
            // 部分失败会留下“新知识点 + 旧资源”。锁住这个实际残留状态，
            // 防止下一次定时检查继续跳过尚未真正打开的知识点。
            const currentResourceKey = current.activeResource ? getLessonKey(current.activeResource) : '';
            unconfirmedLessonSwitch = `ai:${getAICoursePointKey(current.activePoint)}|${currentResourceKey}`;
            failedAICourseDirectoryKeys = [oldKey, unconfirmedLessonSwitch];
            // 目标目录可能在超时后才变 active。仅锁住这次目标知识点
            // 残留的旧资源，其他知识点复用相同 UID 时仍可正常继续。
            if (nextPoint) failedAICourseDirectoryKeys.push(`ai:${targetKey}|${oldResourceKey}`);
        };
        const resourceIndex = before.resources.indexOf(active);
        const canStudy = item => item.isConnected && !item.closest('[disabled], [aria-disabled="true"]') &&
            !hasUnsafeStudyLink(item) && !isLessonComplete(item) && !isAICourseUnderConstruction(item) &&
            (!config.skipAnswer || !isLessonQuestionResource(item));
        const nextResource = resourceIndex >= 0 ? before.resources.slice(resourceIndex + 1).find(canStudy) : null;
        let nextPoint = null;
        if (!nextResource) {
            const pointIndex = before.points.indexOf(before.activePoint);
            if (pointIndex < 0) {
                updatePanelStatus('当前资源已结束；未确认所属知识点，请手动选择后续知识点');
                return;
            }
            nextPoint = before.points.slice(pointIndex + 1).find(canStudy);
            if (!nextPoint && expandCollapsedAICourseSections()) {
                await sleep(400);
                const refreshed = getAICourseDirectoryState();
                before.points = refreshed.points;
                if (refreshed.activePoint) before.activePoint = refreshed.activePoint;
                const refreshedIndex = before.points.indexOf(before.activePoint);
                if (refreshedIndex >= 0) nextPoint = before.points.slice(refreshedIndex + 1).find(canStudy);
            }
        }
        const target = nextResource || nextPoint;
        if (!target) {
            const unfinished = [...before.resources, ...before.points].filter(item => !isLessonComplete(item));
            if (config.skipAnswer && unfinished.some(isLessonQuestionResource)) {
                updatePanelStatus('后续答题资源已按设置跳过；尚未确认整课完成');
            } else if (before.points.length && before.points.every(isLessonComplete) && before.resources.every(isLessonComplete)) {
                log.success('🎉 所有知识点和资源均已完成');
                updatePanelStatus('🎉 全部完成！');
                stopAllTasks();
            } else {
                updatePanelStatus('当前知识点资源已结束；尚未确认全部知识点完成，请检查课程目录');
            }
            return;
        }
        const targetKey = nextPoint ? getAICoursePointKey(nextPoint) : getLessonKey(nextResource);
        // 重名目录不能仅凭标题确认目标，重建后的 DOM 必须仍能唯一对应。
        const samePoint = (current, expected, key, points) => !!current &&
            (current === expected || getAICoursePointKey(current) === key &&
                points.filter(point => getAICoursePointKey(point) === key).length === 1);
        switchInProgress = true;
        nextSwitchAllowedAt = Date.now() + SWITCH_COOLDOWN_MS;
        const generation = taskGeneration, answerGeneration = exerciseGeneration, beforeUrl = location.href;
        let pointResourceTarget = null;
        let navigationConfirmed = false;
        try {
            updatePanelStatus(nextPoint ? '🔄 当前知识点资源已结束，正在进入下一知识点…' :
                skippingQuestion ? '正在跳过答题资源，继续后面的学习资源…' : '🔄 正在切换下一资源…');
            if (!triggerLessonClick(target)) throw new Error('目录入口不可用');
            const deadline = Date.now() + 8000;
            while (Date.now() < deadline) {
                if (generation !== taskGeneration || answerGeneration !== exerciseGeneration || platformSafetyStopped ||
                    (skippingQuestion ? !config.skipAnswer : !config.autoNext) || checkPlatformDialogs()) return;
                if (beforeUrl !== location.href && isRootNavigationHref(location.href)) {
                    stopAllTasks(); updatePanelStatus('已离开课程，请手动返回学习页面'); return;
                }
                const current = getAICourseDirectoryState();
                let confirmed = false;
                if (nextResource) {
                    const resource = current.activeResource;
                    const pointUnchanged = !before.activePoint || samePoint(current.activePoint, before.activePoint, oldPointKey, current.points);
                    confirmed = pointUnchanged && !!resource && resource !== active && getLessonKey(resource) === targetKey &&
                        (targetKey !== oldResourceKey || resource === nextResource) &&
                        current.resources.filter(item => getLessonKey(item) === targetKey).length === 1;
                } else if (samePoint(current.activePoint, nextPoint, targetKey, current.points) &&
                    targetKey !== oldPointKey) {
                    // 知识点先变 active、资源面板稍后替换，不能把旧资源当作新知识点已经打开。
                    const belongsToTarget = item => {
                        const owner = item.closest('[data-point-id], [data-knowledge-id]');
                        const ownerId = owner && (owner.getAttribute('data-point-id') || owner.getAttribute('data-knowledge-id'));
                        return !!ownerId && `point:${ownerId}` === targetKey;
                    };
                    const panelChanged = current.resources.some(item => belongsToTarget(item) ||
                        !before.resources.some(old => getLessonKey(old) === getLessonKey(item)));
                    if (panelChanged && !pointResourceTarget) {
                        pointResourceTarget = current.resources.find(canStudy) || current.activeResource;
                        if (pointResourceTarget && current.activeResource !== pointResourceTarget && !triggerLessonClick(pointResourceTarget)) {
                            throw new Error('下一知识点资源入口不可用');
                        }
                    }
                    const resource = current.activeResource;
                    confirmed = panelChanged && !!resource && !!pointResourceTarget &&
                        getLessonKey(resource) === getLessonKey(pointResourceTarget) &&
                        (resource !== before.activeResource || getLessonKey(resource) !== oldResourceKey) &&
                        current.resources.filter(item => getLessonKey(item) === getLessonKey(pointResourceTarget)).length === 1 &&
                        (getLessonKey(resource) !== oldResourceKey || belongsToTarget(resource)) ||
                        !before.resources.length && !current.resources.length;
                }
                if (confirmed) {
                    navigationConfirmed = true;
                    unconfirmedLessonSwitch = '';
                    failedAICourseDirectoryKeys = [];
                    completionSince = 0;
                    completionLessonKey = getStudyLessonIdentity(current.activeResource || current.activePoint);
                    if (!isExamPage()) afterLessonSwitch();
                    return;
                }
                await sleep(250);
            }
            markUnconfirmed();
            updatePanelStatus('⚠️ 目标知识点或资源切换未确认，请手动检查；不会重复跳转');
        } catch (error) {
            const reason = error?.message || String(error);
            if (navigationConfirmed) {
                unconfirmedLessonSwitch = '';
                failedAICourseDirectoryKeys = [];
                log.warn('AI 课程资源已切换，播放设置初始化失败: ' + reason);
                updatePanelStatus(`⚠️ 资源已切换，播放设置未完成：${reason}；可调整设置或重启脚本重试`);
            } else {
                markUnconfirmed();
                log.warn('AI 课程目录切换失败: ' + reason);
                updatePanelStatus('⚠️ 后续知识点或资源入口不可用，请手动切换');
            }
        } finally { switchInProgress = false; }
    }

    // --- 切换到下一集 ---
    async function switchToNext() {
        if (platformSafetyStopped || checkPlatformDialogs()) return;
        if (!config.autoNext || verifyBlocking || isVerificationVisible()) return;
        if (exerciseInProgress || hasBlockingStudyDialog()) return;
        if (switchInProgress || Date.now() < nextSwitchAllowedAt) return;
        if (!isCurrentLessonFinished()) return;
        if (isAICourseClass()) {
            if (await handleMasteryFlowBeforeAdvance()) return;
            await advanceAICourseDirectory();
            return;
        }

        const allItems = getLessonItems();
        if (allItems.length === 0) {
            log.warn('未识别到课程目录，暂不判断为全部完成');
            updatePanelStatus('⚠️ 未识别到课程目录');
            return;
        }

        const active = getActiveLesson();
        if (!active) {
            log.warn('未识别到当前活动课时，暂不切换');
            updatePanelStatus('⚠️ 未识别到当前课时');
            return;
        }
        const currentIndex = allItems.indexOf(active);
        if (currentIndex < 0) return;
        const oldKey = getLessonKey(active);
        // 目录未变化时不反复点击同一目标，避免慢加载/失败回调重复执行。
        if (unconfirmedLessonSwitch && unconfirmedLessonSwitch === oldKey) return;
        unconfirmedLessonSwitch = '';
        const ordered = [
            ...allItems.slice(currentIndex + 1),
            ...allItems.slice(0, currentIndex + 1),
        ];
        // 折叠章节中的目录项虽然暂不可见，仍是未完成课时。目录组件的点击
        // 监听器可以接收事件，不能因此把课程误判为全部完成并关闭定时任务。
        const next = ordered.find(item => item !== active && item.isConnected &&
            !item.closest('[disabled], [aria-disabled="true"]') && !hasUnsafeStudyLink(item) &&
            !isLessonComplete(item) && (!config.skipAnswer || !isLessonQuestionResource(item)));

        if (!next) {
            if (config.skipAnswer && allItems.some(item => !isLessonComplete(item) && isLessonQuestionResource(item))) {
                updatePanelStatus('后续仅剩答题章节，已按设置跳过；题目未标记完成');
                return;
            }
            if (!allItems.every(isLessonComplete)) {
                updatePanelStatus('当前视频已结束；平台尚未确认全部课时完成，请检查课程目录');
                return;
            }
            log.success('🎉 所有课程已学习完毕！');
            updatePanelStatus('🎉 全部完成！');
            stopAllTasks();
            return;
        }

        const nextKey = getLessonKey(next);
        switchInProgress = true;
        const generation = taskGeneration, answerGeneration = exerciseGeneration;
        let navigationConfirmed = false;
        nextSwitchAllowedAt = Date.now() + SWITCH_COOLDOWN_MS;
        try {
            log.success('当前课程已完成，正在切换下一集...');
            log.info(`切换课时：${oldKey} → ${nextKey}`);
            updatePanelStatus('🔄 正在切换下一集...');
            const beforeUrl = location.href;
            if (!triggerLessonClick(next)) {
                throw new Error('目录项不可点击');
            }
            log.info('已发送下一集切换请求');
            const deadline = Date.now() + 8000;
            let changed = false;
            while (Date.now() < deadline) {
                if (generation !== taskGeneration || answerGeneration !== exerciseGeneration || !config.autoNext) return;
                if (platformSafetyStopped || checkPlatformDialogs()) return;
                // 路由已离开课程时停止任务；history.back 会再次触发旧定时器，
                // 造成页面反复进出，不能用历史后退修补平台自身的跳转。
                if (beforeUrl !== location.href && isRootNavigationHref(location.href)) {
                    log.warn('检测到切换后已离开学习页，自动任务已停止');
                    stopAllTasks();
                    updatePanelStatus('⏹ 已离开课程，请手动返回学习页面');
                    return;
                }
                const current = getActiveLesson();
                if (current && current !== active && getLessonKey(current) === nextKey &&
                    getLessonKey(current) !== oldKey) {
                    changed = true;
                    break;
                }
                await sleep(250);
            }
            if (generation !== taskGeneration || answerGeneration !== exerciseGeneration || !config.autoNext ||
                platformSafetyStopped || checkPlatformDialogs()) return;
            if (changed && !isRootNavigationHref(location.href)) {
                navigationConfirmed = true;
                unconfirmedLessonSwitch = '';
                // 导航已经成功。即使后续媒体设置抛错，也不能保留上一课的
                // 完成计时或把旧课时锁成切换失败。
                completionSince = 0;
                completionLessonKey = nextKey;
                afterLessonSwitch();
            } else {
                unconfirmedLessonSwitch = oldKey;
                log.warn('切换下一集后未确认课时变化，已暂停本课的自动重试；请手动切课或重启脚本');
                updatePanelStatus('⚠️ 切换未确认，请手动切课');
            }
        } catch (e) {
            const reason = e?.message || String(e);
            if (navigationConfirmed) {
                unconfirmedLessonSwitch = '';
                log.warn('课时已切换，播放设置初始化失败: ' + reason);
                updatePanelStatus(`⚠️ 课时已切换，播放设置未完成：${reason}；可调整设置或重启脚本重试`);
            } else {
                unconfirmedLessonSwitch = oldKey;
                log.warn('切换下一集失败: ' + reason);
                updatePanelStatus('⚠️ 课时切换失败');
            }
        } finally {
            switchInProgress = false;
        }
    }

    // 切换课程后重新初始化
    function afterLessonSwitch() {
        if (platformSafetyStopped || checkPlatformDialogs()) return;
        overridePause();
        setMute();
        setSpeed();
        resetProgressHealth();
        completionSince = 0;
        completionLessonKey = getStudyLessonIdentity();
        const title = getLessonTitle();
        log.info(`正在学习: ${title}`);
        updatePanelStatus(`▶️ ${title}`);
    }

    // 获取当前课程名称
    function getLessonTitle() {
        if (isAICourseClass()) {
            const active = getActiveLesson();
            if (active) {
                const title = active.querySelector('.title-text, [title], [class*="title"], [class*="name"]');
                const text = title?.getAttribute('title') || title?.textContent || active.textContent;
                if (text && text.trim()) return text.replace(/\s+/g, ' ').trim().slice(0, 120);
            }
            const heading = document.querySelector('.study-main h1, .knowledge-title, h1, h2');
            return heading?.textContent?.trim() || '未知课程';
        }
        if (isWisdomMoocClass() || isFusionClass()) {
            const item = getActiveLesson();
            const name = item?.querySelector('.item-name');
            if (name) return name.getAttribute('title') || name.textContent.trim() || '未知课程';
        }
        if (isHikeClass()) {
            const span = $('.file-item.active span[title]');
            return span ? span.getAttribute('title') : '未知课程';
        } else {
            const el = $('#lessonOrder');
            return el ? el.getAttribute('title') : '未知课程';
        }
    }

    // ===================== 定时任务管理 =====================
    let timers = [];
    let taskGeneration = 0;

    function getRuntimePageMode() {
        return isExamPage() ? 'exam' : isStudyPage() ? 'study' : 'idle';
    }

    function watchPageContext(generation) {
        let route = location.href;
        let mode = getRuntimePageMode();
        // 独立于学习任务检测 SPA 地址和延迟习题组件；不改写平台 history。
        // 仍纳入 timers，手动停止后不会因路由变化而自行复活。
        const id = setInterval(() => {
            if (generation !== taskGeneration) return;
            const nextRoute = location.href;
            const nextMode = getRuntimePageMode();
            if (route === nextRoute && mode === nextMode) return;
            // 答题流程自己等待下一题挂载；同份试卷的分页地址变化不重建任务。
            const progress = examRun || examProgress;
            if (examRun?.submitting || nextMode === 'exam' && progress?.context === getExamContextKey()) {
                route = nextRoute;
                mode = nextMode;
                return;
            }
            route = nextRoute;
            mode = nextMode;
            main().catch(error => log.warn('页面切换初始化失败: ' + error.message));
        }, 1000);
        timers.push(id);
    }

    function syncRuntimePanels(mode) {
        const panel = $('#autovisor-panel');
        if (panel && panel.dataset.runtimeMode !== mode) {
            panel.dataset.runtimeMode = mode;
            selectPanelTab(mode === 'exam' ? 'exam' : 'study');
            const context = $('#av-context-label');
            if (context) context.textContent = mode === 'exam' ? '当前：题目页面' : mode === 'study' ? '当前：视频学习' : '等待进入课程';
        }
        refreshExamAnswerAction();
    }

    function addTimer(fn, interval) {
        const generation = taskGeneration;
        let running = false;
        const tick = async () => {
            if (running || platformSafetyStopped || generation !== taskGeneration || !isStudyPage() || isExamPage()) return;
            if (hasBlockingPlatformDialog()) {
                checkPlatformDialogs();
                return;
            }
            running = true;
            try {
                await fn();
            } catch (e) {
                log.warn('定时任务执行失败: ' + e.message);
            } finally {
                running = false;
            }
        };
        const id = setInterval(tick, interval);
        timers.push(id);
        return id;
    }

    function stopAllTasks() {
        cancelPendingPlaybackAttempts();
        polymasRuntime?.dispose();
        config.autoExam = false;
        taskGeneration++;
        stopExamAutomation('自动任务已停止');
        invalidateStudyExerciseAnswer();
        cancelGmRequests();
        completionSince = 0;
        timers.forEach(id => clearInterval(id));
        timers = [];
        try { saveConfig(config); } catch (_) { log.warn('运行开关保存失败，本页任务仍已停止'); }
        log.info('所有任务已停止');
    }

    // ===================== 悬浮控制面板 =====================
    let panelStatusEl = null;
    let panelProgressEl = null;

    function ensureZhsHostBridge() {
        const hostPage = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;
        const existing = hostPage.__lunanZhs || window.__lunanZhs;
        if (existing && existing.__lunanZhsBridge) return existing;
        const bridge = {
            __lunanZhsBridge: true,
            startStudy() {
                platformSafetyStopped = false;
                main().catch(error => log.warn('重新启动失败: ' + error.message));
            },
            stopStudy() {
                stopAllTasks();
                updatePanelStatus('已暂停刷课');
            },
            startAnswer() {
                if (!isExamPage()) {
                    updatePanelStatus('当前不是答题页，进入题目后再开始答题');
                    refreshExamAnswerAction();
                    return false;
                }
                if (config.skipAnswer) {
                    updatePanelStatus('已开启跳过答题章节，请先关闭后再开始答题');
                    refreshExamAnswerAction();
                    return false;
                }
                if (!examRun) toggleExamAutomation();
                refreshExamAnswerAction();
                return true;
            },
            pauseAnswer() {
                if (examRun) pauseExamAutomation();
            },
            setSpeed(speed) {
                config.playbackSpeed = Math.max(0.5, Math.min(1.8, Number(speed) || 1.5));
                saveConfig(config);
                setSpeed();
                syncPolymasRuntimeConfig();
                const val = $('#av-speed-val');
                if (val) val.textContent = config.playbackSpeed + 'x';
                document.getElementById('speed-1x')?.classList.toggle('speed-active', config.playbackSpeed === 1);
                document.getElementById('speed-1.5x')?.classList.toggle('speed-active', config.playbackSpeed !== 1);
            },
            setConfig(key, value) {
                if (key === 'skipAnswer') { setSkipAnswer(value); return; }
                if (key === 'masteryThreshold') {
                    const next = clampMasteryThreshold(value);
                    config.masteryThreshold = next;
                    saveConfig(config);
                    const input = document.getElementById('av-mastery-threshold');
                    if (input) input.value = String(next);
                    return;
                }
                const booleanKeys = ['soundOff', 'autoPlay', 'autoNext', 'autoAnswer', 'examAutoSubmit', 'showPanel'];
                if (!booleanKeys.includes(key)) return;
                const next = Boolean(value);
                config[key] = next;
                saveConfig(config);
                const toggleSelectors = {
                    soundOff: '#av-mute-btn', autoPlay: '#av-autoplay-btn', autoNext: '#av-autonext-btn',
                    autoAnswer: '#av-autoanswer-btn', examAutoSubmit: '#ae-auto-submit',
                };
                const input = toggleSelectors[key] ? document.querySelector(toggleSelectors[key]) : null;
                if (input && input.type === 'checkbox') input.checked = next;
                if (key === 'soundOff') setMute();
                if (key === 'autoPlay') {
                    if (!next) cancelPendingPlaybackAttempts();
                    else {
                        const media = getLearningMedia();
                        if (media) playbackAttemptStates.delete(media);
                        void checkAndPlay();
                    }
                }
                if (key === 'autoAnswer') {
                    if (!next) {
                        invalidateStudyExerciseAnswer();
                        updatePanelStatus('已关闭随堂自动答题');
                    } else {
                        void skipQuestions();
                    }
                }
                if (key === 'examAutoSubmit') refreshExamReviewPolicy(true);
                syncPolymasRuntimeConfig();
            }
        };
        hostPage.__lunanZhs = bridge;
        try { window.__lunanZhs = bridge; } catch (_) {}
        return bridge;
    }

    function createPanel() {
        ensureZhsHostBridge();
        if (!config.showPanel) return;
        const panel = document.getElementById('answer-helper-panel');
        if (!panel) {
            if (!createPanel._waiting) {
                createPanel._waiting = true;
                setTimeout(() => { createPanel._waiting = false; createPanel(); }, 200);
            }
            return;
        }
        if (panel.dataset.zhsBound === '1') return;
        panel.dataset.zhsBound = '1';

        panelStatusEl = $('#av-status');
        panelProgressEl = $('#av-progress');

        const mute = $('#av-mute-btn');
        const autoplay = $('#av-autoplay-btn');
        const autonext = $('#av-autonext-btn');
        const autoanswer = $('#av-autoanswer-btn');
        const skip = $('#av-skip-answer');
        const mastery = document.getElementById('av-mastery-threshold');
        if (mute && mute.type === 'checkbox') mute.checked = !!config.soundOff;
        if (autoplay && autoplay.type === 'checkbox') autoplay.checked = !!config.autoPlay;
        if (autonext && autonext.type === 'checkbox') autonext.checked = !!config.autoNext;
        if (autoanswer && autoanswer.type === 'checkbox') autoanswer.checked = !!config.autoAnswer;
        if (skip && skip.type === 'checkbox') skip.checked = !!config.skipAnswer;
        if (mastery) mastery.value = String(clampMasteryThreshold(config.masteryThreshold));

        const speed15 = document.getElementById('speed-1.5x');
        const speed1 = document.getElementById('speed-1x');
        if (speed1 && speed15) {
            speed1.classList.toggle('speed-active', Number(config.playbackSpeed) === 1);
            speed15.classList.toggle('speed-active', Number(config.playbackSpeed) !== 1);
        }

        createExamPanel();
        refreshSkipAnswerUI();
        syncRuntimePanels(getRuntimePageMode());
    }


    function selectPanelTab(tab, moveFocus = false) {
        const study = tab !== 'exam';
        const panel = $('#autovisor-panel');
        if (!panel) return;
        panel.dataset.activeTab = study ? 'study' : 'exam';
        for (const name of ['study', 'exam']) {
            const button = $('#av-tab-' + name), selected = name === (study ? 'study' : 'exam');
            const pane = $(name === 'study' ? '#av-study-pane' : '#av-exam-panel');
            if (button) {
                button.setAttribute('aria-selected', String(selected));
                button.tabIndex = selected ? 0 : -1;
                if (selected && moveFocus) button.focus();
            }
            if (pane) pane.hidden = !selected;
        }
        const modelRoot = study ? $('#av-ai-settings') : $('#av-exam-panel');
        modelRoot?._avAiControls?.refresh();
    }

    function refreshSkipAnswerUI() {
        const skip = $('#av-skip-answer');
        if (skip) skip.checked = Boolean(config.skipAnswer);
        const help = $('#av-skip-help');
        if (help) help.textContent = config.skipAnswer ? '已开启：自动切课略过作业/测试，继续后面的学习章节。' : '自动切课时略过作业/测试章节；随堂弹题按原设置处理。';
        refreshExamReviewPolicy();
        const button = $('#av-autoanswer-btn');
        if (button) {
            button.disabled = false;
            if (button.type === 'checkbox') button.checked = Boolean(config.autoAnswer);
            else {
                button.textContent = config.autoAnswer ? '已开启' : '已关闭';
                button.className = 'av-btn ' + (config.autoAnswer ? 'av-on' : 'av-off');
            }
        }
        if (config.skipAnswer) updateExamAutomationStatus('已开启跳过答题章节。目录可定位时自动进入后续学习资源；无课程目录时保留本页，请手动返回课程。');
        refreshExamAnswerAction();
    }


    function keepPanelInViewport(el) {
        if (!el) return;
        if (el.id === 'answer-helper-panel' || el.id === 'cx-helper-root') {
            // 统一侧边栏由自身 CSS 固定在右侧，禁止旧面板定位逻辑写入内联坐标。
            if (el.style.left) el.style.left = '';
            if (el.style.top) el.style.top = '';
            if (el.style.right) el.style.right = '';
            return;
        }
        const rect = el.getBoundingClientRect();
        const width = document.documentElement.clientWidth || window.innerWidth;
        const height = document.documentElement.clientHeight || window.innerHeight;
        const left = Math.max(12, Math.min(rect.left, width - rect.width - 12));
        const top = Math.max(12, Math.min(rect.top, height - rect.height - 12));
        if (Math.abs(left - rect.left) > 0.5 || Math.abs(top - rect.top) > 0.5) {
            el.style.left = left + 'px';
            el.style.top = top + 'px';
            el.style.right = 'auto';
        }
    }


    let lastPanelStatusLog = '';
    function updatePanelStatus(text) {
        if (panelStatusEl) { panelStatusEl.textContent = text; panelStatusEl.title = text; }
        const message = String(text || '');
        if (!message || message === lastPanelStatusLog) return;
        lastPanelStatusLog = message;
        try {
            const helper = (typeof unsafeWindow !== 'undefined' && unsafeWindow.__lunanHelper) || window.__lunanHelper;
            helper?.addLog?.(message, 'info');
        } catch (_) {}
    }

    function updatePanelProgress(text) {
        if (panelProgressEl) panelProgressEl.textContent = text;
    }

    // ===================== 考试答题模块 =====================
    // 按用户勾选启动自动作答；AI 使用 OpenAI 兼容接口，题库来源分别配置。


    function parseAiAnswers(content, q) {
        let text = String(content || '').trim();
        if (!text) return [];
        const fenced = text.match(/```(?:json|text)?\s*([\s\S]*?)```/i);
        if (fenced) text = fenced[1].trim();
        let values = null, structuredArray = false;
        try {
            const obj = JSON.parse(text);
            if (obj && typeof obj === 'object' && !Array.isArray(obj) && obj.answer != null && obj.answers != null) {
                const comparable = value => JSON.stringify((Array.isArray(value) ? value : [value]).map(item => typeof item === 'string' ? item.trim() : item));
                if (comparable(obj.answer) !== comparable(obj.answers)) return [];
            }
            const raw = Array.isArray(obj) ? obj : obj && typeof obj === 'object' ? obj.answer ?? obj.answers ?? obj.result ?? obj.output : obj;
            if (Array.isArray(raw)) {
                if (!raw.length || raw.some(value => typeof value !== 'string' || !value.trim())) return [];
                values = raw.map(value => value.trim());
                structuredArray = true;
            } else if (typeof raw === 'string' || typeof raw === 'boolean' || typeof raw === 'number') {
                text = String(raw).trim();
            } else return [];
        } catch (_) {}
        const clean = value => value.replace(/^\s*(?:正确答案|最终答案|答案|答复|答)\s*[：:]\s*/i, '').trim();
        values = values ? values.map(clean) : [clean(text)];
        if (values.some(value => !value)) return [];
        const type = Number(q?.type);
        if ([0, 1, 3].includes(type)) {
            const parsed = [];
            for (const value of values) {
                const labels = value.replace(/^\s*(?:正确答案|最终答案|答案|选项|选择|选)\s*[：:]?\s*/i, '').trim();
                const stripped = labels.replace(/^\s*[A-H](?:[.．、:：)）]\s*|\s+)(?=\S)/i, '').trim() || labels;
                if (/^(?:[A-H]+|[A-H](?:\s*(?:\|\||[,，、;；|/&和与及或]|and|or|\s+)\s*[A-H])+)$/i.test(labels)) {
                    parsed.push(...(labels.replace(/and|or/gi, ' ').match(/[A-H]/gi) || []).map(letter => letter.toUpperCase()));
                } else {
                    const pieces = stripped.split(/\s*\|\|\s*/).map(piece => piece.trim());
                    if (pieces.some(piece => !piece)) return [];
                    const truthPiece = /^(?:true|false|正确|错误|对|错|是|否|√|✓|×|✗|t|f)$/i;
                    if (pieces.every(piece => truthPiece.test(piece) || piece.split(/\s*[,，、;；/和与及或]\s*/).every(part => truthPiece.test(part.trim())))) {
                        parsed.push(...pieces.flatMap(piece => piece.split(/\s*[,，、;；/和与及或]\s*/).map(part => part.trim()).filter(Boolean)));
                    } else parsed.push(...pieces);
                }
            }
            const truthKey = value => /^(?:正确|对|是|√|✓|true|t)$/i.test(value) ? 'truth:true' : /^(?:错误|错|否|×|✗|false|f)$/i.test(value) ? 'truth:false' : value;
            const unique = [...new Map(parsed.map(value => [type === 3 ? truthKey(value) : value, value])).values()];
            // 单选和判断的矛盾响应必须拒绝，不能截取第一个选项伪装成有效答案。
            return type !== 1 && unique.length !== 1 ? [] : unique;
        }
        // JSON 数组逐项对应各空；文本答案中的逗号保留，只有显式 || 才拆分。
        if (structuredArray) return values;
        return values[0].split(/\s*\|\|\s*/).map(value => value.trim()).filter(Boolean);
    }

    // 只消费页面已经开放的 Shadow DOM，不改写 attachShadow 或平台接口。
    function examComposedParent(node) {
        return node?.assignedSlot || node?.parentElement || node?.getRootNode?.()?.host || null;
    }

    function examComposedClosest(node, selector) {
        for (let current = node; current; current = examComposedParent(current)) {
            if (current.matches?.(selector)) return current;
        }
        return null;
    }

    function examComposedContains(root, node) {
        for (let current = node; current; current = examComposedParent(current)) {
            if (current === root) return true;
        }
        return false;
    }

    function examContentNodes(node) {
        if (node?.tagName === 'SLOT') {
            const assigned = node.assignedNodes?.({ flatten: true });
            if (assigned?.length) return Array.from(assigned);
        }
        return Array.from((node?.shadowRoot || node)?.childNodes || []);
    }

    function examContentQueryAll(root, selector) {
        const result = [], seen = new Set();
        const visit = node => {
            if (seen.has(node)) return;
            seen.add(node);
            if (node.nodeType !== 1) return;
            if (node.matches(selector)) result.push(node);
            if (!node.matches('script, style, template')) examContentNodes(node).forEach(visit);
        };
        examContentNodes(root).forEach(visit);
        return result;
    }

    // 题目图片采集与安全转换：只处理已定位的题目容器，不能扫描整个页面。
    // 图片能力必须由模型目录/配置明确标记为 supported；未知时停止本题，避免把图片题当文字题猜答。
    function isQuestionImage(image) {
        if (!image || image.tagName !== 'IMG' || image.matches('.flagChecked')) return false;
        if (examComposedClosest(image, 'button, [role="button"], script, style, .avatar, .user-avatar, .headImg, .head-img, .logo, .icon, .toolbar, .toolbar-container, .answer-analysis, .analysis, .answer-result')) return false;
        for (let node = image; node && node.nodeType === 1; node = examComposedParent(node)) {
            if (isPlatformNoticeHidden(node)) return false;
        }
        const width = Number(image.getAttribute('width'));
        const height = Number(image.getAttribute('height'));
        return !(width > 0 && height > 0 && width <= 3 && height <= 3);
    }

    function getQuestionImageURL(image) {
        if (!image) return '';
        const attrs = ['data-src', 'data-original', 'data-lazy-src', 'data-actualsrc', 'data-url', 'original'];
        const candidates = attrs.map(name => image.getAttribute(name));
        candidates.push(image.currentSrc, image.getAttribute('src'));
        const srcset = image.getAttribute('data-srcset') || image.getAttribute('srcset');
        if (srcset && !/^\s*data:/i.test(srcset)) candidates.push(srcset.split(',')[0].trim().split(/\s+/)[0]);
        for (const candidate of candidates) {
            const raw = String(candidate || '').trim();
            if (!raw || /^(?:javascript:|about:|#)/i.test(raw) || /^data:image\/gif;base64,R0lGODlhAQABA/i.test(raw)) continue;
            try {
                const resolved = new URL(raw, image.ownerDocument?.baseURI || location.href);
                if (/^(?:https?:|blob:)$/.test(resolved.protocol) || /^data:image\//i.test(raw)) return resolved.href;
            } catch (_) {}
        }
        return '';
    }

    function extractQuestionImages(container, optionEls = [], acceptsImage = () => true) {
        if (!container || !container.querySelectorAll) return [];
        const result = [];
        const seen = new Set();
        for (const image of examContentQueryAll(container, 'img')) {
            if (!isQuestionImage(image) || !acceptsImage(image)) continue;
            const optionIndex = optionEls.findIndex(option => examComposedContains(option, image));
            const role = optionIndex >= 0 ? 'option' : 'question';
            const url = getQuestionImageURL(image);
            const key = `${role}:${optionIndex}:${url || 'unresolved-' + result.length}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const alt = String(image.getAttribute('alt') || image.getAttribute('title') || '')
                .replace(/\s+/g, ' ').trim().slice(0, 160);
            const descriptor = { url, alt, role, sourceIndex: result.length };
            if (optionIndex >= 0) descriptor.optionIndex = optionIndex;
            result.push(descriptor);
        }
        return result;
    }

    function replaceQuestionImagesWithPlaceholders(node) {
        if (!node) return '';
        const read = current => {
            if (current.nodeType === Node.TEXT_NODE) return current.nodeValue || '';
            if (current.nodeType !== Node.ELEMENT_NODE || current.matches('script, style, template') || isPlatformNoticeHidden(current)) return '';
            if (current.tagName === 'IMG') {
                if (!isQuestionImage(current)) return '';
                const alt = String(current.getAttribute('alt') || current.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 120);
                return ` [配图${alt ? '：' + alt : ''}] `;
            }
            if (current.tagName === 'BR') return ' ';
            const text = examContentNodes(current).map(read).join('');
            return /^(?:P|DIV|SECTION|H[1-6]|LI|PRE)$/.test(current.tagName) ? ` ${text} ` : text;
        };
        return read(node);
    }

    function aiVisionCapability(ai) {
        const value = ai?.vision ?? ai?.visionStatus;
        if (value === true || value === 'supported') return 'supported';
        if (value === false || value === 'unsupported') return 'unsupported';
        return 'unknown';
    }

    function imageBytesToDataURL(bytes) {
        if (!bytes?.length || bytes.length > 5 * 1024 * 1024) throw new Error('题图为空或超过 5 MB');
        const prefix = String.fromCharCode(...bytes.subarray(0, 12));
        let mime = '';
        if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) mime = 'image/png';
        else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) mime = 'image/jpeg';
        else if (/^GIF8[79]a/.test(prefix)) mime = 'image/gif';
        else if (prefix.startsWith('RIFF') && prefix.slice(8, 12) === 'WEBP') mime = 'image/webp';
        if (!mime) throw new Error('题图格式不支持或下载到了登录页面');
        let binary = '';
        for (let offset = 0; offset < bytes.length; offset += 32768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
        return `data:${mime};base64,${btoa(binary)}`;
    }

    async function loadQuestionImage(source, requestContext = {}) {
        if (!isAnswerRequestCurrent(requestContext)) throw new Error('图片查询已取消');
        if (/^data:image\/(?:png|jpe?g|gif|webp);base64,/i.test(source)) {
            const match = source.match(/^data:image\/(?:png|jpe?g|gif|webp);base64,([a-zA-Z0-9+/=\r\n]+)$/i);
            if (!match) throw new Error('题图内嵌编码无效');
            let binary;
            try { binary = atob(match[1].replace(/\s/g, '')); } catch (_) { throw new Error('题图内嵌编码无效'); }
            return imageBytesToDataURL(Uint8Array.from(binary, ch => ch.charCodeAt(0)));
        }
        let url;
        try { url = new URL(source, location.href); } catch (_) { throw new Error('题图地址无效'); }
        if (url.protocol === 'blob:') {
            const blobRes = await fetch(url.href);
            if (!blobRes.ok) throw new Error('题图读取失败');
            return imageBytesToDataURL(new Uint8Array(await blobRes.arrayBuffer()));
        }
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('题图地址不受支持');
        const res = await gmRequest({ method: 'GET', url: url.href, responseType: 'arraybuffer', timeout: 15000, ...answerRequestOptions(requestContext) });
        if (!res || res.status < 200 || res.status >= 300 || !res.response) throw new Error('题图读取失败');
        return imageBytesToDataURL(new Uint8Array(res.response));
    }

    function loadHtmlImage(dataURL) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('题图解码失败'));
            img.src = dataURL;
        });
    }

    async function upscaleSmallQuestionImage(dataURL) {
        try {
            const img = await loadHtmlImage(dataURL);
            const width = img.naturalWidth || img.width || 0;
            const height = img.naturalHeight || img.height || 0;
            const maxSide = Math.max(width, height);
            if (!maxSide || maxSide >= 256) return dataURL;
            const scale = Math.max(2, Math.ceil(256 / maxSide));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, width * scale);
            canvas.height = Math.max(1, height * scale);
            const ctx = canvas.getContext('2d');
            if (!ctx) return dataURL;
            ctx.imageSmoothingEnabled = false;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            return canvas.toDataURL('image/png');
        } catch (_) {
            return dataURL;
        }
    }

    async function prepareQuestionImages(images, requestContext = {}) {
        if (!Array.isArray(images) || !images.length) return [];
        const unique = new Map();
        for (const image of images) {
            const source = typeof image === 'string' ? image : image?.url;
            if (!source || typeof source !== 'string') throw new Error('题图地址缺失');
            if (!unique.has(source)) unique.set(source, []);
            unique.get(source).push(image);
        }
        if (unique.size > 6) throw new Error('题目图片超过 6 张');
        const parts = [];
        let total = 0;
        let index = 0;
        for (const [source, descriptors] of unique) {
            if (!isAnswerRequestCurrent(requestContext)) throw new Error('图片查询已取消');
            const dataURL = await upscaleSmallQuestionImage(await loadQuestionImage(source, requestContext));
            total += Math.ceil(dataURL.length * 3 / 4);
            if (total > 12 * 1024 * 1024) throw new Error('题目图片合计超过 12 MB');
            const labels = [...new Set(descriptors.map(descriptor => {
                const role = descriptor?.role === 'option' && Number.isInteger(descriptor.optionIndex) ? `选项 ${String.fromCharCode(65 + descriptor.optionIndex)}` : '题干';
                const alt = String(descriptor?.alt || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 120);
                return role + (alt ? '：' + alt : '');
            }))];
            parts.push({ type: 'text', text: `图片 ${++index}（${labels.join('；')}）` });
            parts.push({ type: 'image_url', image_url: { url: dataURL, detail: 'original' } });
        }
        return parts;
    }

    function getLunanAnswerAccuracy(helper) {
        try {
            const value = helper && typeof helper.getAccuracy === 'function' ? helper.getAccuracy() : 100;
            const n = Number(value);
            return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 100;
        } catch (_) { return 100; }
    }

    function buildWrongChoiceAnswers(options, type, correctAnswers) {
        const opts = Array.isArray(options) ? options.map(o => formatString(o)) : [];
        const norm = value => String(value ?? '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
        const truth = value => /^(?:正确|对|是|√|✓|true|t)$/i.test(String(value || '').trim()) ? true :
            /^(?:错误|错|否|×|✗|false|f)$/i.test(String(value || '').trim()) ? false : null;
        const indices = new Set();
        for (const answer of correctAnswers) {
            const value = String(answer || '').trim();
            if (/^[A-H]$/i.test(value)) {
                const index = value.toUpperCase().charCodeAt(0) - 65;
                if (index >= 0 && index < Math.max(opts.length, type === 3 ? 2 : 0)) indices.add(index);
                continue;
            }
            let index = opts.findIndex(option => norm(option) === norm(value));
            if (index < 0 && type === 3) {
                const tv = truth(value);
                if (tv !== null) index = opts.findIndex(option => truth(option) === tv);
            }
            if (index >= 0) indices.add(index);
        }
        const optionCount = Math.max(opts.length, type === 3 ? 2 : 0);
        if (optionCount < 2) return null;
        const letters = Array.from({ length: optionCount }, (_, i) => String.fromCharCode(65 + i));
        if (type === 0 || type === 3) {
            const correctIndex = indices.size ? [...indices][0] : -1;
            const pool = letters.map((letter, index) => ({ letter, index })).filter(item => item.index !== correctIndex);
            if (!pool.length) return null;
            return [pool[Math.floor(Math.random() * pool.length)].letter];
        }
        if (type === 1) {
            for (let attempt = 0; attempt < 20; attempt++) {
                let subset = letters.filter(() => Math.random() < 0.5);
                if (!subset.length) subset = [letters[Math.floor(Math.random() * letters.length)]];
                const same = subset.length === indices.size && subset.every(letter => indices.has(letter.charCodeAt(0) - 65));
                if (!same) return subset;
            }
            const correctLetters = new Set([...indices].map(index => letters[index]).filter(Boolean));
            if (correctLetters.size < letters.length) {
                const extra = letters.find(letter => !correctLetters.has(letter));
                return [...correctLetters, extra];
            }
            return letters.slice(1);
        }
        return null;
    }

    function answerFailure(errorCode, message) {
        // 只返回预设的可操作提示，接口原文可能含密钥、题库 token 或服务端路径。
        log.warn(`[考试] ${message}`);
        return { answers: [], errorCode, message };
    }

    async function askAiAPI(question, options, type, images = [], requestContext = {}) {
        if (!isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
        const helper = (typeof unsafeWindow !== 'undefined' && unsafeWindow.__lunanHelper) || window.__lunanHelper;
        if (!helper || typeof helper.aiChat !== 'function' || (typeof helper.isApiConfigured === 'function' && !helper.isApiConfigured())) {
            return answerFailure('AI_CONFIG_MISSING', 'AI 未配置，请在面板「设置 → AI 接口」中填写接口地址、API Key 和模型。');
        }
        const typeName = TYPE_NAMES[type] || '未知题型';
        const reviewHomework = type >= 4 && Boolean(getPolymasHomeworkQuestion());
        const optionLines = (options || []).map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join('\n');
        const hasImages = Array.isArray(images) && images.length > 0;
        const prompt = [
            reviewHomework ? '你是学习写作辅助助手。请提供供用户审阅的作业提纲和参考草稿。不得声称用户已完成未提供证据的活动，不得编造本人经历、讲座参与、实地调研、数据或附件；缺少的事实必须明确标记为【请补充本人真实信息】。如果任务要求附件或实践证据，列明待用户自行完成和提供的项目，不得假称已上传或已完成。' : '你是学习辅助答题助手。根据题干和选项给出最可能正确的答案。',
            '只输出 JSON，不要解释：单选/判断返回 {"answer":"A"}，只能有一个选项；多选返回 {"answers":["A","C"]}；填空按空格顺序返回 {"answers":["第一空答案","第二空答案"]}；简答返回 {"answer":"答案文本"}。',
            type === 2 && requestContext.blankCount > 0 ? `本题有 ${requestContext.blankCount} 个填空，answers 数组必须恰好包含 ${requestContext.blankCount} 项，每项对应一个空。` : '',
            `题型：${typeName}`, `题干：${formatString(question)}`,
            optionLines ? `选项：\n${optionLines}` : '该题没有显式选项。',
            hasImages ? '题目包含附图或公式图，请结合随后附上的图片作答；公式里的上下标和符号以图片为准。无法看清或信息不足时不要猜测。' : ''
        ].join('\n');
        let imageParts = [];
        if (hasImages) {
            try {
                imageParts = await prepareQuestionImages(images, requestContext);
                try {
                    const helperLog = (typeof unsafeWindow !== 'undefined' && unsafeWindow.__lunanHelper) || window.__lunanHelper;
                    helperLog?.addLog?.('本题已附带 ' + images.length + ' 张题图发给模型', 'info');
                } catch (_) {}
            } catch (error) {
                if (!isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
                const detail = String(error?.message || '');
                const reason = /超过|为空/.test(detail) ? '题图数量或大小超出限制' : /格式|编码/.test(detail) ? '题图格式或编码不受支持' :
                    /地址/.test(detail) ? '题图地址缺失或不受支持' : '题图读取失败，请检查图片是否加载或登录是否有效';
                return answerFailure('IMAGE_LOAD_FAILED', `${reason}，已暂停本题，未向模型发送不完整的图片题。`);
            }
        }
        if (!isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
        const userContent = hasImages ? [{ type: 'text', text: prompt }, ...imageParts] : prompt;
        const canSend = () => {
            if (!isAnswerRequestCurrent(requestContext) || platformSafetyStopped || isVerificationVisible() || hasBlockingPlatformDialog()) return false;
            return true;
        };
        if (!await waitForAiAnswerInterval(canSend) || !canSend()) return cancelledAnswer();
        try {
            // 思考模型会先消耗 reasoning token；客观题也不能再用 256，否则 deepseek-flash 会 finish_reason: length 且正文为空。
            const maxTokens = hasImages || type >= 2 ? 4096 : 2048;
            const content = await helper.aiChat([
                { role: 'system', content: '只返回可解析的 JSON，不要输出 Markdown 或解释。' },
                { role: 'user', content: userContent }
            ], { temperature: 0.1, max_tokens: maxTokens, timeoutMs: hasImages ? 90000 : 60000, disableThinking: true });
            if (!content) return answerFailure('INVALID_RESPONSE', 'AI 接口未返回可读取的答案内容，请检查模型与接口兼容性。');
            const answers = parseAiAnswers(content, { type });
            if (!answers.length) return answerFailure('ANSWER_NOT_FOUND', 'AI 未提供有效答案，已暂停本题。');
            const accuracy = getLunanAnswerAccuracy(helper);
            if (accuracy < 100 && Math.random() * 100 >= accuracy) {
                if ([0, 1, 3].includes(type)) {
                    const wrong = buildWrongChoiceAnswers(options, type, answers);
                    if (wrong && wrong.length) {
                        log.warn('按正确率写入干扰项: ' + wrong.join(','));
                        return { answers: wrong, aiAnswers: answers, distorted: true, remaining: -1, source: 'AI' };
                    }
                }
                return answerFailure('ACCURACY_SKIPPED', '按正确率设置跳过本题');
            }
            return { answers, aiAnswers: answers, remaining: -1, source: 'AI' };
        } catch (e) {
            return answerFailure('AI_API_ERROR', 'AI 调用失败：' + (e && e.message ? e.message : e));
        }
    }

    // --- 文本格式化 (借鉴万能脚本 formatString) ---
    function formatString(src) {
        src = String(src);
        // HTML 实体解码
        if (!src.includes('img') && !src.includes('iframe')) {
            const tmp = document.createElement('div');
            tmp.innerHTML = src;
            src = tmp.textContent || tmp.innerText || '';
        }
        // 全角转半角
        src = src.replace(/[\uff01-\uff5e]/g, s => String.fromCharCode(s.charCodeAt(0) - 65248));
        return src.replace(/\s+/g, ' ').replace(/[""]/g, '"').replace(/['']/g, "'")
            .replace(/。/g, '.').replace(/[,.?:!;]$/, '').trim();
    }

    // 判断题匹配 (借鉴万能脚本)
    function isTrue(str) {
        return Boolean(String(str).match(/(^|,)(正确|是|对|√|T|ri|true|A)(,|$)/));
    }
    function isFalse(str) {
        return Boolean(String(str).match(/(^|,)(错误|否|错|×|F|不是|wr|false|B)(,|$)/));
    }
    function isPlainAnswer(answer) {
        if (!answer || answer.length > 8 || !/[A-Z]/.test(answer)) return false;
        let min = 0;
        for (let i = 0; i < answer.length; i++) {
            if (answer.charCodeAt(i) < min) return false;
            min = answer.charCodeAt(i);
        }
        return true;
    }

    // 答案文本相似度 (简化版)
    function answerSimilar(answer, options) {
        return options.map(opt => {
            const o = opt.replace(/\s/g, '');
            const a = answer.replace(/\s/g, '');
            if (o === a) return 100;
            if (o.includes(a) || a.includes(o)) return 85;
            let match = 0;
            const shorter = a.length < o.length ? a : o;
            const longer = a.length < o.length ? o : a;
            for (let i = 0; i < shorter.length; i++) {
                if (longer.includes(shorter[i])) match++;
            }
            return Math.round(match / longer.length * 100);
        });
    }

    // --- 题型检测 (万能脚本 getQuestionType) ---
    function getQuestionType(typeText) {
        const t = String(typeText).trim();
        if (/单选|单项选择|radio/i.test(t)) return 0;
        if (/多选|多项选择|checkbox|不定项/i.test(t)) return 1;
        if (/填空/i.test(t)) return 2;
        if (/判断|是非|对错/i.test(t)) return 3;
        if (/简答|问答|主观/i.test(t)) return 4;
        if (/名词解释/i.test(t)) return 5;
        if (/论述/i.test(t)) return 6;
        if (/计算/i.test(t)) return 7;
        if (/阅读理解|完型填空|听力/i.test(t)) return 8;
        return 4; // 默认
    }
    const TYPE_NAMES = { 0: '单选', 1: '多选', 2: '填空', 3: '判断', 4: '简答', 5: '名词解释', 6: '论述', 7: '计算', 8: '其他' };

    // 题根/选项标签可使用 display:contents 或由后代撑开，不能只看自己的矩形。
    // 仅用于题目内容，平台提示/导航控件仍沿用原来的可见性保护。
    function isExamContentVisible(element) {
        if (!element?.isConnected) return false;
        for (let node = element; node; node = examComposedParent(node)) {
            if (isPlatformNoticeHidden(node)) return false;
        }
        const visit = node => {
            if (node.matches('script, style, template') || isPlatformNoticeHidden(node)) return false;
            return isElementVisible(node) || examContentNodes(node).filter(child => child.nodeType === 1).some(visit);
        };
        return visit(element);
    }

    // --- 题目提取 (借鉴万能脚本的智慧树选择器) ---
    function extractExamQuestions(visibleOnly = false, requireReady = false) {
        const homework = getPolymasHomeworkQuestion();
        if (homework) return [homework];
        // 按优先级尝试不同页面版本的选择器
        const layouts = [
            { // 智慧树 AI 课程习题/考试（questionContent）
                root: '.questionContent',
                question: '.questionTitle .centent-pre, .questionTitle, .centent-pre',
                options: '.el-radio-group > label.el-radio .preStyle, .el-checkbox-group > label.el-checkbox .preStyle, ul.radio-view > li .preStyle, ul.checkbox-view > li .preStyle, .option-list li .preStyle',
                $options: '.el-radio-group > label.el-radio, .el-checkbox-group > label.el-checkbox, ul.radio-view > li, ul.checkbox-view > li, .option-list li',
                type: '.questionTitle, .letterSortNum',
                checked: '.is-checked, .active, .checkedIcon, .is-checked input:checked, input:checked',
            },
            { // 智慧树作业/考试 (examPaper)
                root: '.examPaper_subject',
                // 正文可能直接位于 describe 中，不能先取其任意子 div（可能是选项）。
                question: '.subject_describe, .smallStem_describe',
                options: '.subject_node .nodeLab .node_detail',
                $options: '.subject_node .nodeLab',
                type: '.subject_type',
                checked: '.onChecked',
            },
            { // 智慧树学分课作业
                root: '.questionBox',
                question: '.questionContent',
                options: '.optionUl label .el-radio__label, .optionUl label .el-checkbox__label',
                $options: '.optionUl label',
                type: '.questionTit',
                checked: '.is-checked',
            },
            { // 智慧树学分课考试
                root: '.ques-detail',
                question: '.questionName .centent-pre, .questionName',
                options: '.radio-view li .preStyle, .checkbox-views label .preStyle',
                $options: '.radio-view li, .checkbox-views label',
                type: '.letterSortNum',
                checked: '.is-checked',
            },
            { // 新版题根：从明确的题干/题型锚点寻找最近的完整题目，不猜整页 class。
                root: '结构识别',
                question: '.subject_describe, .smallStem_describe, .questionName, .questionTitle, .question-title, .ques-title, .topic-title, .stem',
                options: '.node_detail, .preStyle, .el-radio__label, .el-checkbox__label',
                $options: '.nodeLab, .subject_node, .option-item, .topic-item, .optionUl label, .el-radio, .el-checkbox, .radio-view li, .checkbox-view li, .checkbox-views label, .option-list li, label',
                type: '.subject_type, .questionTit, .letterSortNum',
                checked: '.onChecked, .is-checked',
            }
        ];

        const ignoredContent = '#answer-helper-panel, #cx-helper-root, #av-exam-panel, #av-trial-modal, .to-answer-dialog, .answer-analysis, .analysis, .answer-result, .subject_node, .nodeLab, .optionUl, .el-radio-group, .el-checkbox-group, .radio-view, .checkbox-view, .checkbox-views, .option-list, .option-item, .topic-item, nav, [role="navigation"], button, [role="button"], script, style, template, ' + EXAM_AUXILIARY_CONTEXT;
        const editorSelector = 'textarea, input[type="text"], input:not([type]), [contenteditable="true"], .edui-editor, .edui-editor-iframeholder, .edui-body-container';
        const usableContent = node => {
            for (let parent = node; parent; parent = parent.parentElement) {
                if (isPlatformNoticeHidden(parent)) return false;
            }
            return !visibleOnly || isExamContentVisible(node);
        };
        const getStructureRoots = layout => {
            const roots = new Set();
            const stemAnchors = Array.from($$(layout.question)).filter(node => !node.closest(ignoredContent) && usableContent(node));
            const typeAnchors = Array.from($$(layout.type)).filter(node => !node.closest(ignoredContent) && usableContent(node));
            const independent = nodes => nodes.filter(node => !nodes.some(parent => parent !== node && parent.contains(node)));
            for (const anchor of [...stemAnchors, ...typeAnchors]) {
                let container = anchor;
                for (let depth = 0; container && depth < 6; depth++, container = container.parentElement) {
                    if (container.matches('html, body, #app, #root, .exam-page, .question-paper') || container.closest(ignoredContent)) break;
                    const stems = independent(stemAnchors.filter(node => container.contains(node)));
                    const types = independent(typeAnchors.filter(node => container.contains(node)));
                    // 不越过另一道题的题干/题号；不能将整卷的选项或图片聚在一起。
                    if (stems.length > 1 || types.length > 1) break;
                    const hasControls = Array.from(container.querySelectorAll(layout.$options + ', ' + editorSelector)).some(usableContent);
                    if (hasControls) { roots.add(container); break; }
                }
            }
            return Array.from(roots).filter(container => !Array.from(roots).some(child => child !== container && container.contains(child)));
        };
        // 一个布局只有成功提取出题目才采用；空占位、隐藏旧题不能阻断后续布局。
        for (const activeLayout of layouts) {
            const questions = [];
            let containers = (activeLayout.root === '结构识别' ? getStructureRoots(activeLayout) : Array.from($$(activeLayout.root))).filter(container => {
                if (container.closest(ignoredContent)) return false;
                if (!usableContent(container)) return false;
                const dialog = container.closest('.dialog-test, .ai-class-exercise-dialog, .el-dialog, [role="dialog"]');
                if (visibleOnly && dialog && isStudyExerciseDialog(dialog)) return false;
                // 普通课/学分课的正文也可叫 questionContent，应交给外层完整题目提取。
                if (activeLayout.root === '.questionContent' && container.closest('.questionBox, .examPaper_subject, .ques-detail')) return false;
                // 同名容器也可能包住整份试卷；只将实际题根交给本布局，避免采集整页图片。
                if (activeLayout.root === '.questionContent' && (container.querySelector('.questionBox, .examPaper_subject, .ques-detail') ||
                    Array.from(container.querySelectorAll('.questionContent')).some(child => child.querySelector(activeLayout.$options + ', textarea, input[type="text"]')))) return false;
                return container.matches(activeLayout.question) || !!container.querySelector(activeLayout.question) || !!container.querySelector(activeLayout.$options) || !!container.querySelector('textarea, input[type="text"], img');
            });
            if (activeLayout.root === '.questionContent') {
                containers = containers.filter(container => !containers.some(parent => parent !== container && parent.contains(container)));
            }

            // 只剥离题号/题型/分值前缀，同一行后面的短题干也必须保留。
            const cleanStemText = value => formatString(value)
                .replace(/^(?:第\s*\d+\s*题\s*[:.、]?|\d+\s*(?:\.(?!\d)[)、]*|[、)]+))\s*/, '')
                .replace(/^(?:[【[(]\s*(?:单项选择题|多项选择题|单选题?|多选题?|判断题?|填空题?|简答题?|问答题?|论述题?|计算题?|名词解释)\s*[】\])]|(?:单项选择题|多项选择题|单选题|多选题|判断题|填空题|简答题|问答题|论述题|计算题|名词解释)(?=\s|\(|$))\s*/, '')
                .replace(/^(?:单选|多选|判断|填空|简答|论述|计算)(?=\s*(?:\(\s*\d+(?:\.\d+)?\s*分\s*\))?\s*$)/, '')
                .replace(/^\(\s*\d+(?:\.\d+)?\s*分\s*\)\s*/, '').trim();

            containers.forEach((container, index) => {
                const excludedContent = '.subject_node, .optionUl, .el-radio-group, .el-checkbox-group, ul.radio-view, ul.checkbox-view, .option-list, .radio-view, .checkbox-views, .option-item, .topic-item, .answer-analysis, .analysis, .answer-result, .subject_type, .subject_num, [id^="anchor_"], .questionTit, .letterSortNum, [aria-hidden="true"], script, style, button, [role="button"], ' + editorSelector;
                // 只读取题干范围；正文与选项共用一层 describe 时也不能把选项带进题干。
                const readStemText = node => {
                    if (examComposedClosest(node, excludedContent) || Array.from(container.querySelectorAll(activeLayout.$options)).some(option => examComposedContains(option, node))) return '';
                    for (let parent = node; parent; parent = examComposedParent(parent)) {
                        if (isPlatformNoticeHidden(parent)) return '';
                        if (parent === container) break;
                    }
                    // 在原 DOM 上判断可见性，脱离文档的副本会丢失样式类和祖先的隐藏状态。
                    const read = current => {
                        if (current.nodeType === Node.TEXT_NODE) return current.nodeValue || '';
                        if (current.nodeType !== Node.ELEMENT_NODE || current.matches(excludedContent + ', ' + activeLayout.$options) || isPlatformNoticeHidden(current)) return '';
                        if (current.tagName === 'IMG') {
                            if (!isQuestionImage(current)) return '';
                            const alt = String(current.getAttribute('alt') || current.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 120);
                            return ` [配图${alt ? '：' + alt : ''}] `;
                        }
                        if (current.tagName === 'BR') return ' ';
                        const content = examContentNodes(current).map(read).join('');
                        return /^(?:P|DIV|SECTION|H[1-6]|LI|PRE)$/.test(current.tagName) ? ` ${content} ` : content;
                    };
                    return read(node).trim();
                };
                // 题目文本 — 跳过题型/分值标题，找到真正的问题
                let questionText = '';
                let stemRoot = null;
                const qEls = examContentQueryAll(container, activeLayout.question);
                for (const qEl of qEls) {
                    const t = cleanStemText(readStemText(qEl));
                    // 跳过：太短、题型标记如"1.【单选题】(2分)"、纯选项字母
                    if (t.length < 2) continue;
                    if (/^[A-G][\.．\s、]/.test(t)) continue;
                    questionText = formatString(t);
                    stemRoot = qEl;
                    break;
                }
                // 正文可直接放在完整题根的文本节点中，不能只查它的后代元素。
                if (!questionText) {
                    const text = cleanStemText(readStemText(container));
                    if (text.length >= 2 && !/^[A-G][\.．\s、]/.test(text) &&
                        (!qEls.length || text.replace(/\[配图[^\]]*\]/g, '').trim())) {
                        questionText = text;
                        stemRoot = container;
                    }
                }
                // 备用：直接在container里找长文本段落
                if (!questionText) {
                    const ps = container.querySelectorAll('p, span, div');
                    for (const p of ps) {
                        const t = cleanStemText(readStemText(p));
                        if (t.length <= 8) continue;
                        if (/^[A-G][\.．\s、]/.test(t)) continue;
                        questionText = formatString(t);
                        stemRoot = p;
                        break;
                    }
                }
                // 题型：优先用带“判断/单选”等字样的题号节点，避免题干容器抢先被当成题型。
                const typeNodes = Array.from(container.querySelectorAll(activeLayout.type)).filter(usableContent);
                const typeEl = typeNodes.find(node => /单选|多选|判断|填空|简答|问答|论述|计算|是非|对错/.test(node.textContent || '')) || typeNodes[0];
                let typeCode = typeEl ? getQuestionType(typeEl.textContent) : (activeLayout.root === '.questionContent' ?
                    (container.querySelector('.el-checkbox-group, ul.checkbox-view') ? 1 : 0) : 4);

                // 选项文本 & 可点击元素
                const optTexts = [];
                const $optEls = [];
                const readOptionText = node => {
                    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || '';
                    if (node.nodeType !== Node.ELEMENT_NODE || isPlatformNoticeHidden(node) || node.matches('script, style, template')) return '';
                    if (node.tagName === 'IMG') {
                        if (!isQuestionImage(node)) return '';
                        const alt = String(node.getAttribute('alt') || node.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 120);
                        return ` [配图${alt ? '：' + alt : ''}] `;
                    }
                    return node.tagName === 'BR' ? ' ' : examContentNodes(node).map(readOptionText).join('');
                };
                const optTextEls = Array.from(container.querySelectorAll(activeLayout.options)).filter(usableContent);
                const optClickEls = Array.from(container.querySelectorAll(activeLayout.$options)).filter(option => {
                    if (!usableContent(option)) return false;
                    if (activeLayout.root !== '结构识别') return true;
                    // 表单的“答案”label 包含输入框，不是一个选择项。
                    if (option.querySelector(editorSelector)) return false;
                    return !option.matches('label') || option.matches('.nodeLab, .el-radio, .el-checkbox') ||
                        !!option.closest('.subject_node, .option-item, .topic-item, .optionUl, .radio-view, .checkbox-view, .checkbox-views, .option-list') ||
                        !!option.querySelector('input[type="radio"], input[type="checkbox"]');
                });
                const candidates = optClickEls.length ? optClickEls : optTextEls;
                // label 与外层选项行只保留一个点击边界，文本必须在该边界内配对，避免隐藏旧选项导致错位。
                const useClickEls = candidates.filter(option => !candidates.some(child => child !== option && option.contains(child)));
                if (typeCode >= 4 && useClickEls.length >= 2) {
                    if (useClickEls.every(option => option.matches('input[type="checkbox"], [role="checkbox"], .el-checkbox') ||
                        option.querySelector('input[type="checkbox"], [role="checkbox"], .el-checkbox'))) typeCode = 1;
                    else if (useClickEls.every(option => option.matches('input[type="radio"], [role="radio"], .el-radio') ||
                        option.querySelector('input[type="radio"], [role="radio"], .el-radio'))) typeCode = 0;
                    else if (activeLayout.root === '.questionContent' || activeLayout.root === '结构识别' && !typeEl) {
                        typeCode = container.querySelector('.el-checkbox-group, ul.checkbox-view') ? 1 : 0;
                    }
                }

                for (let i = 0; i < useClickEls.length; i++) {
                    const option = useClickEls[i];
                    const textSrc = optTextEls.find(text => option === text || option.contains(text)) || option;
                    let raw = formatString(readOptionText(textSrc)).replace(/^[A-Za-z][.\s、．]+/, '').trim();
                    // 可见图片已由 readOptionText 保留占位，隐藏图片不能伪装为已加载选项。
                    optTexts.push(raw);
                    $optEls.push(option);
                }
                const optionTruth = value => {
                    const text = String(value || '').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '')
                        .replace(/\s+/g, '').toLowerCase()
                        .replace(/^[a-h](?:[.．、:：)）])?/, '');
                    if (/^(?:正确|对|是|√|✓|true|t)$/.test(text)) return true;
                    if (/^(?:错误|错|否|×|✗|false|f)$/.test(text)) return false;
                    return null;
                };
                if (optTexts.length === 2 && optTexts.every(text => optionTruth(text) !== null) &&
                    optionTruth(optTexts[0]) !== optionTruth(optTexts[1])) typeCode = 3;

                // 将图片限定在正文、正文容器或选项内，排除题号与操作区的装饰图。
                const stemScopes = new Set(qEls);
                if (stemRoot) stemScopes.add(stemRoot);
                const images = extractQuestionImages(container, $optEls, image => {
                    if ($optEls.some(option => examComposedContains(option, image))) return true;
                    if (examComposedClosest(image, '.answer-analysis, .analysis, .answer-result, button, [role="button"]')) return false;
                    if (!examComposedClosest(image, excludedContent) &&
                        Array.from(stemScopes).some(stem => examComposedContains(stem, image))) return true;
                    // 公式图有时和题干文字并列，但仍在当前题根内。
                    return container.contains(image);
                });
                if (!questionText && !images.length && visibleOnly && activeLayout.root === '.examPaper_subject' &&
                    $optEls.length >= 2 && $optEls.every(option => isExamAnswerElementReady(option, container))) {
                    const anchor = container.querySelector('.subject_num [id^="anchor_"]');
                    const numberText = anchor?.textContent.trim().match(/^(?:第\s*)?(\d+)\s*(?:题|[.、])?$/);
                    if (numberText && isExamContentVisible(anchor)) {
                        questionText = readReceivedExamStem(Number(numberText[1]), anchor.id.slice('anchor_'.length), typeCode, optTexts);
                    }
                }
                if (!$optEls.length && !container.querySelector(editorSelector) && !questionText.replace(/\[配图[^\]]*\]/g, '').trim()) return;
                if (!questionText && images.some(image => image.role === 'question')) questionText = '[题目配图] 请根据题图及选项作答。';
                if (!questionText || (questionText.length < 2 && !images.length)) return;

                // 已选检测
                const isChecked = (el) => {
                    if (!activeLayout.checked) return false;
                    return el.matches('[aria-checked="true"], input:checked') || !!el.querySelector('input:checked') ||
                        activeLayout.checked.split(',').some(sel => el.matches(sel.trim()) || el.querySelector(sel.trim()));
                };

                questions.push({
                    index, el: container, text: questionText,
                    type: typeCode, options: optTexts, images,
                    optionEls: $optEls, isChecked,
                });
            });

            if (questions.length) {
                // 非空骨架也可能仍未挂载答框；自动作答时让后续完整布局继续参与识别。
                // 同一布局已有可作答题时保留其余待加载题，由快照整体等待，不能丢题后误交卷。
                if (requireReady && !questions.some(isExamQuestionReady)) continue;
                log.info(`[考试] 使用选择器: ${activeLayout.root}, 检测到 ${questions.length} 题`);
                return questions;
            }
        }
        return [];
    }

    // --- API调用 ---
    const managedGmRequests = new Set();

    function cancelGmRequests(group) {
        for (const request of [...managedGmRequests]) {
            if (!group || request.group === group) request.cancel();
        }
    }

    function isAnswerRequestCurrent(context) {
        return !context?.signal?.aborted && (!context?.isCurrent || context.isCurrent());
    }

    function answerRequestOptions(context = {}) {
        return { requestGroup: context.group || 'answer', signal: context.signal };
    }

    function cancelledAnswer() {
        return { answers: [], errorCode: 'REQUEST_CANCELLED', message: '本次查询已取消。若结果尚未返回，请点击“重新查询本题”。' };
    }

    function gmRequest(opts) {
        const { requestGroup = '', signal, ...nativeOptions } = opts;
        return new Promise(resolve => {
            let settled = false, handle = null, timer = null, abortRequested = false;
            const record = { group: requestGroup, cancel: () => finish({ status: 0, cancelled: true }, true) };
            const finish = (response, abort = false) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                signal?.removeEventListener('abort', record.cancel);
                managedGmRequests.delete(record);
                // abort 可能同步触发 onabort，必须先结束本次 Promise，防止状态被覆盖。
                if (abort) { abortRequested = true; try { handle?.abort(); } catch (_) {} }
                resolve(response);
            };
            if (signal?.aborted) { finish({ status: 0, cancelled: true }); return; }
            managedGmRequests.add(record);
            signal?.addEventListener('abort', record.cancel, { once: true });
            timer = setTimeout(() => finish({ status: 0, timedOut: true }, true), opts.timeout || 12000);
            try {
                handle = GM_xmlhttpRequest({
                    ...nativeOptions,
                    timeout: opts.timeout || 12000,
                    onload: response => finish(response),
                    onerror: () => finish(null),
                    ontimeout: () => finish({ status: 0, timedOut: true }, true),
                    onabort: () => finish({ status: 0, cancelled: true }),
                });
                if (abortRequested) { try { handle?.abort(); } catch (_) {} }
            } catch (_) { finish(null); }
        });
    }


    // --- 当前答题模式：统一使用用户配置的 AI 接口 ---
    let examMode = 'ai';

    const aiAnswerLastCallKey = 'av_ai_last_answer_at';
    const aiLocalMinInterval = 1500;
    let lastAiAnswerAt = 0;

    async function waitForAiAnswerInterval(canSend) {
        if (!canSend()) return false;
        let lastSeconds = -1;
        while (canSend()) {
            const now = Date.now();
            const savedLast = Number(GM_getValue(aiAnswerLastCallKey, 0)) || 0;
            if (lastAiAnswerAt > now) lastAiAnswerAt = now;
            const lastAt = Math.max(lastAiAnswerAt, savedLast <= now ? savedLast : 0);
            const waitMs = lastAt ? lastAt + aiLocalMinInterval - now : 0;
            if (waitMs <= 0) {
                lastAiAnswerAt = now;
                try { GM_setValue(aiAnswerLastCallKey, now); } catch (_) {}
                return true;
            }
            const seconds = Math.ceil(waitMs / 1000);
            if (lastSeconds !== seconds) {
                lastSeconds = seconds;
                const message = `AI 请求冷却中，${seconds} 秒后继续`;
                updatePanelStatus(message);
                if (getRuntimePageMode() === 'exam' && $('#ae-auto-status')) $('#ae-auto-status').textContent = message;
            }
            await sleep(Math.min(250, waitMs));
        }
        return false;
    }

    // 统一使用用户在侧边栏配置的 AI 接口。
    async function searchAnswer(question, options, type, mode = 'ai', images = [], requestContext = {}) {
        if (!isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
        const cleanQ = formatString(question);
        if (!cleanQ || cleanQ.length < 4) return answerFailure('QUESTION_INCOMPLETE', '未读取到完整题干，请等待题目加载或检查页面后继续答题。');
        const cleanOpts = (options || []).map(o => formatString(o));
        return askAiAPI(cleanQ, cleanOpts, type, images, requestContext);
    }

    // --- 智能答案匹配 & 填入 (借鉴万能脚本) ---
    function normalizeExamAnswer(value) {
        return String(value ?? '').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '')
            .replace(/\s+/g, '').toLowerCase();
    }

    function getExamAnswerValues(result) {
        if (!result || result.success === false || !Array.isArray(result.answers)) return null;
        const values = result.answers.flat(Infinity);
        if (!values.length || values.some(value => value == null || typeof value === 'object')) return null;
        const answers = values.map(value => String(value).trim());
        return answers.every(Boolean) ? answers : null;
    }

    function getExamAnswerTargets(q, result) {
        const answers = getExamAnswerValues(result);
        const options = Array.from(q?.options || []);
        if (!answers || !options.length || options.length !== q.optionEls?.length) return null;
        const normalized = options.map(normalizeExamAnswer);
        const truth = value => {
            const text = normalizeExamAnswer(String(value ?? '').replace(/^\s*[A-H](?:[.．、:：)）]\s*|\s+)(?=\S)/i, ''));
            if (/^(?:正确|对|是|√|✓|true|t)$/.test(text)) return true;
            if (/^(?:错误|错|否|×|✗|false|f)$/.test(text)) return false;
            return null;
        };
        const targets = new Set();
        const judgmentLike = Number(q.type) === 3 ||
            (options.length === 2 && options.every(option => truth(option) !== null) && truth(options[0]) !== truth(options[1]));
        for (const answer of answers) {
            // 判断题先按真/假含义找选项，不能假定 A=正确；单独 A/B 仍指选项位置。
            const answerTruth = judgmentLike ? truth(answer) : null;
            if (answerTruth !== null) {
                const hits = options.map((option, index) => truth(option) === answerTruth ? index : -1).filter(index => index >= 0);
                if (hits.length !== 1) return null;
                targets.add(hits[0]);
                continue;
            }
            // 完整选项文本优先，例如选项内容本身就是 ABC 时不能拆成三个字母。
            const exact = normalized.map((option, index) => option === normalizeExamAnswer(answer) ? index : -1).filter(index => index >= 0);
            if (exact.length > 1) return null;
            if (exact.length === 1) { targets.add(exact[0]); continue; }
            const labels = answer.normalize('NFKC').toUpperCase().trim();
            if (/^[A-Z]+$/.test(labels) || /^[A-Z](?:\s*[,，、;；|/\s]\s*[A-Z])+$/.test(labels)) {
                const letters = labels.match(/[A-Z]/g) || [];
                for (const letter of letters) {
                    const index = letter.charCodeAt(0) - 65;
                    if (index < 0 || index >= options.length) return null;
                    targets.add(index);
                }
                continue;
            }
            const pieces = answer.split(/\|\||[;；]/).map(value => value.trim()).filter(Boolean);
            if (pieces.length < 2) return null;
            for (const piece of pieces) {
                const hits = normalized.map((option, index) => option === normalizeExamAnswer(piece) ? index : -1).filter(index => index >= 0);
                if (hits.length !== 1) return null;
                targets.add(hits[0]);
            }
        }
        if (!targets.size || (Number(q.type) !== 1 && targets.size !== 1)) return null;
        return Array.from(targets).sort((a, b) => a - b);
    }

    function formatExamChoiceLabel(question, index) {
        const letter = String.fromCharCode(65 + index);
        const text = String(question?.options?.[index] || '').trim();
        return text ? `${letter}. ${text}` : letter;
    }

    function describeExamOptionList(question) {
        const options = Array.from(question?.options || []);
        return options.length ? options.map((_, index) => formatExamChoiceLabel(question, index)).join(' / ') : '';
    }

    function describeExamAnswerChoices(question, answers) {
        const values = Array.isArray(answers) ? answers.map(value => String(value).trim()).filter(Boolean) : [];
        if (!values.length) return '';
        const targets = question?.optionEls?.length ? getExamAnswerTargets(question, { answers: values }) : null;
        if (targets) return targets.map(index => formatExamChoiceLabel(question, index)).join('；');
        return values.join(' | ');
    }

    function describeSelectedExamChoices(question) {
        if (!question?.optionEls?.length) return '';
        const selected = Array.from(question.optionEls).map((option, index) => isExamOptionChecked(question, option) ? index : -1).filter(index => index >= 0);
        return selected.length ? selected.map(index => formatExamChoiceLabel(question, index)).join('；') : '未选中';
    }

    function logExamCheck(message, type = 'info') {
        try {
            const helper = (typeof unsafeWindow !== 'undefined' && unsafeWindow.__lunanHelper) || window.__lunanHelper;
            helper?.addLog?.(message, type);
        } catch (_) {}
        log.info('[答题核对] ' + message);
    }

    function renderExamAnswerCheck(item, question, result, note) {
        if (!item) return;
        const answerEl = item.querySelector('.ae-q-answer');
        if (!answerEl) return;
        const lines = [];
        const optionList = describeExamOptionList(question);
        if (optionList) lines.push('选项：' + optionList);
        if (result?.distorted && result.aiAnswers?.length) {
            lines.push('AI 原答案：' + describeExamAnswerChoices(question, result.aiAnswers));
            lines.push('正确率改写：' + describeExamAnswerChoices(question, result.answers));
        } else if (result?.answers?.length) {
            lines.push('作答：' + describeExamAnswerChoices(question, result.answers));
        }
        const selected = describeSelectedExamChoices(question);
        if (selected) lines.push('页面选中：' + selected);
        if (note) lines.push(note);
        answerEl.textContent = lines.join('\n') || '正在查询答案…';
        answerEl.classList.toggle('empty', !result?.answers?.length);
    }

    function isExamAnswerElementReady(element, root, allowEditorBacking = false) {
        if (!element?.isConnected || !root?.isConnected || (element !== root && !root.contains(element))) return false;
        if (element.disabled || element.readOnly || element.closest('[disabled], [aria-disabled="true"], .is-disabled')) return false;
        if (element !== root && element.querySelector?.('input:disabled, textarea:disabled, button:disabled, [aria-disabled="true"]')) return false;
        if (!allowEditorBacking && !isExamContentVisible(element)) return false;
        for (let node = allowEditorBacking ? element.parentElement : element; node; node = node.parentElement) {
            if (node.hidden || node.getAttribute('aria-hidden') === 'true') return false;
            const style = getComputedStyle(node);
            if (style.display === 'none' || /^(?:hidden|collapse)$/.test(style.visibility) || Number.parseFloat(style.opacity || '1') <= 0.05) return false;
        }
        return true;
    }

    function isH5RadioViewSelected(element) {
        if (!element) return false;
        if (element.matches?.('.active, .is-checked, .checked, .onChecked, [aria-checked="true"], input:checked')) return true;
        return !!element.querySelector?.('.checkedIcon, .is-checked, .onChecked, input:checked, [aria-checked="true"]');
    }

    function isExamOptionChecked(q, element) {
        try { if (q.isChecked?.(element)) return true; } catch (_) {}
        if (isH5RadioViewSelected(element) || isExerciseChoiceSelected(element)) return true;
        // 普通课的选中类/原生 radio 可能位于正文外的标签或行上，只允许读取单个选项的边界。
        const boundaries = [element.closest('.nodeLab'), element.closest('.subject_node')];
        return boundaries.some(boundary => boundary && boundary !== q.el && q.el.contains(boundary) &&
            !Array.from(q.optionEls || []).some(other => other !== element && boundary.contains(other)) &&
            (boundary.matches('.onChecked') || !!boundary.querySelector('.onChecked') || isExerciseChoiceSelected(boundary)));
    }

    function readExamRichText(node) {
        const blocks = /^(?:P|DIV|H[1-6]|LI|UL|OL|PRE|BLOCKQUOTE)$/;
        const read = current => {
            if (current.nodeType === Node.TEXT_NODE) return current.nodeValue || '';
            if (current.nodeType !== Node.ELEMENT_NODE) return '';
            if (current.tagName === 'BR') return '\n';
            if (blocks.test(current.tagName) && current.childNodes.length === 1 && current.firstChild?.nodeName === 'BR') return '';
            let previousBlock = false;
            return Array.from(current.childNodes).map((child, index) => {
                const block = child.nodeType === Node.ELEMENT_NODE && blocks.test(child.tagName);
                const separator = index && (block || previousBlock) ? '\n' : '';
                previousBlock = block;
                return separator + read(child);
            }).join('');
        };
        return read(node).replace(/\r\n?/g, '\n');
    }

    function writeExamRichText(node, value) {
        const text = String(value ?? '').replace(/\r\n?/g, '\n');
        const doc = node.ownerDocument, win = doc.defaultView;
        node.focus({ preventScroll: true });
        const selection = win.getSelection(), range = doc.createRange();
        if (!selection) throw new Error('编辑器暂不可用，请手动填入答案');
        range.selectNodeContents(node);
        selection.removeAllRanges(); selection.addRange(range);
        const input = () => node.dispatchEvent(typeof win.InputEvent === 'function'
            ? new win.InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: text })
            : new win.Event('input', { bubbles: true, composed: true }));
        // 优先使用浏览器编辑命令，让 ProseMirror 按正常 DOM 编辑路径接收内容。
        // 命令的返回值不代表保存成功，调用方仍须等待框架读回验证。
        if (typeof doc.execCommand === 'function') {
            const beforeEvents = [], previous = readExamRichText(node);
            let inputSeen = false, applied = false;
            const onBefore = event => beforeEvents.push(event), onInput = () => { inputSeen = true; };
            node.addEventListener('beforeinput', onBefore, true);
            node.addEventListener('input', onInput, true);
            try { applied = doc.execCommand('insertText', false, text); }
            finally {
                node.removeEventListener('beforeinput', onBefore, true);
                node.removeEventListener('input', onInput, true);
            }
            if (beforeEvents.some(event => event.defaultPrevented)) throw new Error('平台取消了编辑，请检查编辑器后手动填入');
            if (applied || inputSeen || beforeEvents.length || readExamRichText(node) !== previous) {
                if (!inputSeen) input();
                return;
            }
        }
        const before = typeof win.InputEvent === 'function'
            ? new win.InputEvent('beforeinput', { bubbles: true, cancelable: true, composed: true, inputType: 'insertText', data: text })
            : new win.Event('beforeinput', { bubbles: true, cancelable: true, composed: true });
        if (!node.dispatchEvent(before)) throw new Error('平台取消了编辑，请检查编辑器后手动填入');
        const paragraphs = text.split('\n').map(line => {
            const paragraph = doc.createElement('p');
            if (line) paragraph.textContent = line;
            else paragraph.appendChild(doc.createElement('br'));
            return paragraph;
        });
        node.replaceChildren(...paragraphs);
        input();
    }

    function getExamAnswerFields(q) {
        if (!isExamAnswerElementReady(q?.el, q?.el)) return [];
        const fields = [];
        const plainText = html => {
            const holder = q.el.ownerDocument.createElement('div');
            holder.innerHTML = String(html ?? '');
            return holder.textContent || '';
        };
        const nodes = q.polymasHomework ? [q.answerEditor].filter(node => node?.isConnected && q.el.contains(node)) :
            Array.from(q.el.querySelectorAll('input:not([type]), input[type="text"], textarea, [contenteditable="true"]'));
        for (const node of nodes) {
            if (node.closest('#answer-helper-panel, #cx-helper-root, #av-exam-panel, ' + EXAM_AUXILIARY_CONTEXT)) continue;
            if ((node.disabled || node.readOnly || node.closest('[aria-disabled="true"], .is-disabled')) && isElementVisible(node)) return [];
            // UEditor 的 textarea 常被隐藏，只接受有读取接口且可见的编辑器实例。
            let editor = null;
            if (node.tagName === 'TEXTAREA' && node.getAttribute('name') && typeof UE !== 'undefined') {
                try {
                    const key = node.getAttribute('name');
                    editor = UE.instants ? (UE.instants[key] || UE.instants[node.id]) : UE.getEditor?.(key);
                } catch (_) {}
            }
            if (editor && typeof editor.setContent === 'function' &&
                (typeof editor.getContentTxt === 'function' || typeof editor.getContent === 'function') && editor.isReady !== false) {
                if (!isExamAnswerElementReady(editor.container || node, q.el, !editor.container)) continue;
                fields.push({ node, read: () => typeof editor.getContentTxt === 'function' ? String(editor.getContentTxt() || '') : plainText(editor.getContent()),
                    write: value => { const holder = q.el.ownerDocument.createElement('div'); holder.textContent = value; editor.setContent(holder.innerHTML); } });
                continue;
            }
            if (!isExamAnswerElementReady(node, q.el) || node.closest('.edui-editor')) continue;
            if (node.matches('[contenteditable="true"]') && nodes.some(other => other !== node && other.contains(node) && other.matches('[contenteditable="true"]'))) continue;
            if (node.matches('.ProseMirror[contenteditable="true"]')) {
                fields.push({ node, read: () => readExamRichText(node), write: value => writeExamRichText(node, value) });
                continue;
            }
            fields.push({ node, read: () => node.matches('[contenteditable="true"]') ? node.textContent || '' : node.value,
                write: value => {
                    if (node.matches('[contenteditable="true"]')) node.textContent = value;
                    else {
                        const win = node.ownerDocument.defaultView;
                        const proto = node.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
                        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
                        if (!setter) throw new Error('未找到输入框原生写入接口');
                        setter.call(node, value);
                    }
                    node.dispatchEvent(new Event('input', { bubbles: true }));
                    node.dispatchEvent(new Event('change', { bubbles: true }));
                } });
        }
        return fields;
    }

    function normalizeExamFieldValue(value) {
        // 代码、公式和简答中的内部空格有含义，字段读回不能沿用选项的去空白匹配。
        return String(value ?? '').replace(/\r\n?/g, '\n').trim();
    }

    function isExamQuestionAnswered(q) {
        if (!isExamAnswerElementReady(q?.el, q?.el)) return false;
        if (Array.from(q.optionEls || []).length) {
            return Array.from(q.optionEls).every(option => isExamAnswerElementReady(option, q.el)) &&
                Array.from(q.optionEls).some(option => isExamOptionChecked(q, option));
        }
        const fields = getExamAnswerFields(q);
        return fields.length > 0 && fields.every(field => normalizeExamFieldValue(field.read()).length > 0);
    }

    function matchAndFill(q, result) {
        if (!isExamAnswerElementReady(q?.el, q?.el)) return false;
        const answers = getExamAnswerValues(result);
        if (!answers) return false;
        if ([2, 4, 5, 6, 7].includes(Number(q.type)) && !q.optionEls?.length) {
            const fields = getExamAnswerFields(q);
            // 每个空必须有独立答案，不能重复首个答案来伪装为完整填空。
            if (!fields.length || answers.length !== fields.length) return false;
            try {
                for (let index = 0; index < fields.length; index++) {
                    if (!q.el.isConnected || !fields[index].node.isConnected) return false;
                    if (normalizeExamFieldValue(fields[index].read()) !== normalizeExamFieldValue(answers[index])) fields[index].write(answers[index]);
                }
                return fields.every((field, index) => field.node.isConnected && normalizeExamFieldValue(field.read()) === normalizeExamFieldValue(answers[index]));
            } catch (_) { return false; }
        }
        const targets = getExamAnswerTargets(q, result);
        const options = Array.from(q.optionEls || []);
        if (!targets || !options.every(option => isExamAnswerElementReady(option, q.el))) return false;
        // 智慧树 H5 的 radio-view 常把点击绑在内部图标上，li.click() 不会触发选中。
        const activateOption = index => {
            const option = options[index];
            const input = option.matches?.('input[type="radio"], input[type="checkbox"]') ? option
                : option.querySelector?.('input.el-radio__original, input.el-checkbox__original, input[type="radio"], input[type="checkbox"]');
            const icon = option.querySelector?.('i.iconfont, .el-radio__inner, .el-checkbox__inner, .el-radio__input, .el-checkbox__input');
            const clickTarget = input || icon || (option.matches?.('.nodeLab') ? option.querySelector('.node_detail') || option : option);
            if (input && !input.disabled) {
                input.click();
                if (!isExamOptionChecked(q, option)) activateExerciseChoice(icon || option, q.el);
                return true;
            }
            if (!activateExerciseChoice(clickTarget, q.el)) return false;
            if (!isExamOptionChecked(q, option) && clickTarget !== option) return activateExerciseChoice(option, q.el);
            return true;
        };
        const selected = new Set(targets);
        const matches = () => q.el.isConnected && options.every((option, index) =>
            isExamAnswerElementReady(option, q.el) && isExamOptionChecked(q, option) === selected.has(index));
        if (matches()) return true;
        try {
            // 多选先取消错误勾选，再补正确项；单选由平台自己的互斥规则取消旧项。
            if (Number(q.type) === 1) {
                for (let index = 0; index < options.length; index++) {
                    if (!selected.has(index) && isExamOptionChecked(q, options[index])) {
                        if (!isExamAnswerElementReady(options[index], q.el) || !activateOption(index)) return false;
                        if (isExamOptionChecked(q, options[index])) return false;
                    }
                }
            }
            for (const index of targets) {
                if (!isExamOptionChecked(q, options[index])) {
                    if (!isExamAnswerElementReady(options[index], q.el) || !activateOption(index)) return false;
                }
            }
            return matches();
        } catch (_) { return false; }
    }


    function createExamPanel() {
        const existing = $('#av-exam-panel');
        if (existing) {
            if (existing.dataset.bound !== '1') {
                existing.dataset.bound = '1';
                $('#ae-answer-action')?.addEventListener('click', toggleExamAutomation);
            }
            refreshExamReviewPolicy(true);
            refreshExamAnswerAction();
            return;
        }
    }

    // --- 独立题页自动答题：查询 → 验证填入 → 下一题 → 整卷提交 ---
    let examRun = null;
    let examGeneration = 0;
    const examQueryCache = new Map();
    let examProgress = null;
    let examAutomationState = 'idle';

    function getExamAutomationState() {
        const progress = examRun || examProgress;
        const state = examRun ? 'running' : examAutomationState;
        const label = { idle: '开始答题', running: '暂停答题', paused: '继续答题', completed: '答题已完成' }[state];
        return { state, label, completed: progress?.completed.size || 0, found: progress?.found || 0, missing: progress?.missing || 0 };
    }

    function refreshExamReviewPolicy(updateStatus = false) {
        const homework = Boolean(getPolymasHomeworkQuestion());
        const submit = $('#ae-auto-submit');
        if (submit) {
            submit.disabled = Boolean(config.skipAnswer || homework);
            submit.checked = homework ? false : Boolean(config.examAutoSubmit);
            if (homework) submit.title = '实践及附件作业仅辅助查询和填入，请审阅后在平台手动提交';
            else submit.removeAttribute('title');
        }
        const status = $('#ae-auto-status');
        if (!status) return;
        const previous = status.dataset.reviewMode, next = homework ? 'homework' : 'standard';
        status.dataset.reviewMode = next;
        if ((updateStatus || previous !== next) && !examRun && examAutomationState === 'idle') {
            if (homework) status.textContent = '本作业仅辅助查询和填入参考内容；请结合本人经历、附件要求审阅后手动提交。长文作业建议自行选择并配置 AI 来源。';
            else if (previous === 'homework') status.textContent = '等待开始答题。';
        }
    }

    function refreshExamAnswerAction() {
        refreshExamReviewPolicy();
        const button = $('#ae-answer-action');
        if (!button) return;
        const state = getExamAutomationState();
        button.textContent = state.label;
        button.dataset.state = state.state;
        button.disabled = Boolean(config.skipAnswer || state.state === 'completed' || !isExamPage());
        button.title = config.skipAnswer ? '请先取消跳过答题' : !isExamPage() ? '进入题目页面后可开始' : state.state === 'running' ? '暂停后保留已填答案和进度' : state.state === 'paused' ? '继续处理未完成的题目' : '';
        const startCard = document.getElementById('start-answer');
        const pauseCard = document.getElementById('pause-answer');
        if (startCard && pauseCard) {
            const running = state.state === 'running';
            startCard.style.display = running ? 'none' : '';
            pauseCard.style.display = running ? '' : 'none';
        }
    }

    function pauseExamAutomation() {
        const progress = examRun || examProgress;
        config.autoExam = false;
        saveConfig(config);
        stopExamAutomation('已暂停答题，答案和进度已保留。点击“继续答题”恢复。', { preserveProgress: Boolean(progress) });
        if (!progress) { examAutomationState = 'idle'; refreshExamAnswerAction(); }
    }

    function toggleExamAutomation() {
        if (examRun) { pauseExamAutomation(); return; }
        if (config.skipAnswer || !isExamPage() || examAutomationState === 'completed') { refreshExamAnswerAction(); return; }
        config.autoExam = true;
        saveConfig(config);
        return startExamAutomation();
    }

    function updateExamAutomationStatus(message) {
        const status = $('#ae-auto-status');
        if (status) status.textContent = message;
        refreshExamAnswerAction();
        if (getRuntimePageMode() === 'exam') updatePanelStatus(message);
        log.info('[自动答题] ' + message);
    }

    function stopExamAutomation(reason = '自动答题已停止', { preserveProgress = false } = {}) {
        cancelGmRequests('exam');
        examProgress = preserveProgress ? examRun || examProgress : null;
        examGeneration++;
        examRun = null;
        examAutomationState = examProgress ? 'paused' : 'idle';
        pauseExamAnswerItems();
        if ($('#ae-auto-status')) updateExamAutomationStatus(reason);
        refreshExamAnswerAction();
    }

    function pauseExamAnswerItems() {
        document.querySelectorAll('#ae-question-list .ae-q-item.searching').forEach(item => {
            item.className = 'ae-q-item paused';
            const answerEl = item.querySelector('.ae-q-answer');
            if (answerEl && (!answerEl.textContent || answerEl.textContent === '正在查询答案…')) {
                answerEl.textContent = '已暂停，当前答案已保留';
            }
        });
    }

    function getExamContextKey() {
        const url = new URL(location.href);
        const removePageParameters = params => {
            for (const key of [...params.keys()]) {
                if (/^(?:questionid|question_id|qid|questionindex|currentquestion|page|pageno|pageindex|index)$/i.test(key)) params.delete(key);
            }
            params.sort();
        };
        removePageParameters(url.searchParams);
        // Vue 页也可能把 questionId/page 放在 hash 查询参数中。
        if (url.hash.includes('?')) {
            const [hashPath, ...query] = url.hash.slice(1).split('?');
            const params = new URLSearchParams(query.join('?'));
            removePageParameters(params);
            url.hash = hashPath + (params.size ? '?' + params.toString() : '');
        }
        url.searchParams.sort();
        return url.href;
    }

    function getExamSourceIdentity() {
        if (examMode === 'ai') return getLunanApiSourceIdentity();
        return examMode;
    }

    function isExamAnswerMatched(question, result) {
        if (!question || !isExamQuestionAnswered(question)) return false;
        if (question.optionEls.length) {
            const targets = getExamAnswerTargets(question, result);
            return !!targets && question.optionEls.every((option, index) => isExamOptionChecked(question, option) === targets.includes(index));
        }
        const fields = getExamAnswerFields(question), answers = getExamAnswerValues(result);
        return !!answers && fields.length === answers.length && fields.every((field, index) => normalizeExamFieldValue(field.read()) === normalizeExamFieldValue(answers[index]));
    }

    function getExamQuestionKey(question) {
        const id = ['data-question-id', 'data-questionid', 'data-subject-id', 'data-id', 'id']
            .map(name => question.el.getAttribute(name)).find(Boolean) || '';
        const number = question.el.querySelector('.letterSortNum, .question-number, .subject_num, .subject_type span:first-child, .questionTit')?.textContent || '';
        return JSON.stringify([id, number.trim(), question.type, question.text, question.options,
            (question.images || []).map(image => [image.src || image.url, image.role, image.optionIndex])]);
    }

    function isExamQuestionReady(question) {
        if (!isExamAnswerElementReady(question.el, question.el)) return false;
        const options = Array.from(question.optionEls || []);
        if (options.length) {
            return options.length >= 2 && options.length === question.options.length &&
                question.options.every(text => String(text || '').trim()) &&
                options.every(option => isExamAnswerElementReady(option, question.el));
        }
        // 题干先挂载时不能以空选项发起计费查询；主观题也要等待输入控件就绪。
        if ([0, 1, 3].includes(Number(question.type))) return false;
        return getExamAnswerFields(question).length > 0;
    }

    function getExamQuestionReadIssue(questions = extractExamQuestions(true)) {
        const readableRoots = new Set(questions.map(question => question.el));
        const roots = Array.from(document.querySelectorAll('.examPaper_subject')).filter(root =>
            !readableRoots.has(root) && isExamContentVisible(root) &&
            !root.closest('#answer-helper-panel, #cx-helper-root, #av-exam-panel, #autovisor-panel, .dialog-test, .ai-class-exercise-dialog, [role="dialog"]'));
        for (const root of roots) {
            const anchor = root.querySelector('.subject_num span[id^="anchor_"], .subject_num');
            if (!anchor || !isExamContentVisible(anchor) || !root.querySelector('.subject_describe, .smallStem_describe')) continue;
            return {
                number: (anchor.textContent || '').trim(),
                message: '页面未提供可读取的题干正文，自动答题已暂停。请在平台手动作答本题。',
            };
        }
        return null;
    }

    function renderExamReadIssueCard(issue) {
        const list = $('#ae-question-list');
        if (!list) return;
        list.replaceChildren();
        const item = document.createElement('div');
        item.className = 'ae-q-item query-error';
        item.innerHTML = '<div class="ae-q-num"></div><div class="ae-q-text"></div><div class="ae-q-answer empty"></div><div class="ae-q-source"></div>';
        item.querySelector('.ae-q-num').textContent = issue?.number ? `第${issue.number.replace(/[.。]$/, '')}题` : '当前题目';
        item.querySelector('.ae-q-text').textContent = '题干暂不可读取';
        item.querySelector('.ae-q-answer').textContent = issue?.message || '题干暂时无法自动读取，已停止自动答题。请检查平台页面或直接手动作答。';
        item.querySelector('.ae-q-source').textContent = '未发起答案查询，也不会填入或提交本题。';
        list.appendChild(item);
    }

    function getExamPageSnapshot(requireReady = false) {
        const questions = extractExamQuestions(true, requireReady);
        if (requireReady && (getExamQuestionReadIssue(questions) || questions.some(question => !isExamQuestionReady(question)))) {
            return { questions: [], key: '', context: getExamContextKey(), route: location.href };
        }
        return { questions, key: questions.length ? JSON.stringify(questions.map(getExamQuestionKey)) : '', context: getExamContextKey(), route: location.href };
    }

    function refreshExamKnownTotal(run, fallback = 0) {
        const total = getExamKnownTotal();
        if (run.total && total && run.total !== total) throw new Error('试卷总题数发生变化，已停止自动提交');
        run.total = total || run.total;
        if ($('#ae-total')) $('#ae-total').textContent = String(run.total || fallback);
    }

    function assertExamRun(run) {
        if (examRun !== run || run.generation !== examGeneration || !config.autoExam || config.skipAnswer) throw new Error('自动答题已取消');
        if (run.context !== getExamContextKey() || !isExamPage() && !run.awaitingPage) throw new Error('已离开当前试卷，自动答题已停止');
        if (run.source !== getExamSourceIdentity()) throw new Error('来源或模型已变化，请点击开始答题');
        if (platformSafetyStopped || isVerificationVisible() || hasBlockingPlatformDialog()) {
            checkPlatformDialogs();
            throw new Error('请先处理平台提示，再点击继续答题');
        }
    }

    async function waitExamCondition(run, check, timeout = 8000) {
        const deadline = Date.now() + timeout;
        do {
            assertExamRun(run);
            const result = check();
            if (result) return result;
            await sleep(200);
        } while (Date.now() < deadline);
        assertExamRun(run);
        return null;
    }

    function getExamControls() {
        if (getPolymasHomeworkQuestion()) return [];
        const polymas = isPolymasExamRoute();
        return Array.from(document.querySelectorAll('button, a, input[type="button"], input[type="submit"], [role="button"], .next-topic, .reviewDone, .submit-btn, .el-button, .pre-next > div, .pre-next > span' + (polymas ? ', .base-button-component' : '')))
            .filter(node => !node.closest('#answer-helper-panel, #cx-helper-root, #av-exam-panel, #av-trial-modal, .to-answer-dialog, .subject_describe, .smallStem_describe, .questionName, .questionTitle, .optionUl, .subject_node, .nodeLab, .el-radio-group, .el-checkbox-group, .radio-view, .checkbox-view, .checkbox-views, .option-list, .option-item, .topic-item, .analysis, .answer-analysis, .answer-result, [contenteditable="true"], ' + EXAM_AUXILIARY_CONTEXT) && isPlatformNoticeVisible(node))
            .filter(node => !polymas || Boolean(node.closest('.questionContent, .examPaper_subject, .questionBox, .ques-detail, .pre-next, .exam-preview, .exam-page, .question-paper, .examPaper')) ||
                Boolean(node.closest('form')?.querySelector('.questionContent, .examPaper_subject, .questionBox, .ques-detail')));
    }

    function examControlLabel(node) {
        return String(node.getAttribute('aria-label') || node.textContent || node.value || node.title || '').replace(/\s+/g, '');
    }

    function isExamControlEnabled(node) {
        return !node.disabled && !node.closest('[disabled], [aria-disabled="true"], .is-disabled, .disabled, .noNext') &&
            (!node.matches('.next-topic') || node.matches('.next-t')) && !hasUnsafeStudyLink(node);
    }

    function findExamAction(kind, includeDisabled = false) {
        const patterns = {
            next: /^(?:下一题|下一道|下一页|下页)(?:[>›»→])?$/,
            local: /^(?:提交答案|确认答案|完成作答)$/,
            final: /^(?:提交试卷|提交作业|我要交卷|交卷|提交并结束|提交)$/
        };
        const candidates = getExamControls().filter(node => {
            if (node.closest('.el-dialog, .el-message-box, [role="dialog"], [role="alertdialog"], .ant-modal')) return false;
            const label = examControlLabel(node);
            const localSubmit = label === '提交' && !!node.closest('.questionContent, .examPaper_subject, .questionBox, .ques-detail');
            const matches = (patterns[kind].test(label) && !(kind === 'final' && localSubmit)) || kind === 'local' && localSubmit ||
                kind === 'next' && node.matches('.pre-next .next-topic') && !label;
            return matches && (includeDisabled || isExamControlEnabled(node));
        });
        // 嵌套 role/button 只保留最内层；多个不同入口不猜测。
        const leaves = candidates.filter(node => !candidates.some(other => node !== other && node.contains(other)));
        return leaves.length === 1 ? leaves[0] : null;
    }

    function getExamKnownTotal() {
        if (getPolymasHomeworkQuestion()) return 1;
        const cards = Array.from(document.querySelectorAll('.sheetR .font-sec-style-node, .ETC-right .font-sec-style-node, .el-tree .font-sec-style-node, .answer-card [data-question-id], .answer-card .question-number'))
            .filter(isPlatformNoticeVisible);
        const excluded = '#answer-helper-panel, #cx-helper-root, #av-exam-panel, #av-trial-modal, .examPaper_subject, .questionContent, .questionBox, .ques-detail, .subject_describe, .smallStem_describe, .answer-analysis, .analysis, .answer-result';
        // 普通作业的“题目数”常由相邻 label/value 组成，未必有专用计数 class。
        // 仅检查短小、可见的页面说明块，不扫描题干或助手自身的统计数字。
        const summaryCounters = Array.from(document.querySelectorAll('div, p, span, li, td, th, dt, dd, h1, h2, h3, h4, label'))
            .filter(node => !node.closest(excluded) && !node.querySelector(excluded) && isPlatformNoticeVisible(node))
            .map(node => (node.textContent || '').replace(/\s+/g, ''))
            .filter(text => text.length <= 240 && /题目数|试题总数|试题数|总题数/.test(text));
        const paperTotals = summaryCounters.map(text => text.match(/(?:题目数|试题总数|试题数)[:：]?(\d+)(?:题|道)?/))
            .filter(Boolean).map(match => Number(match[1])).filter(value => value > 0);
        if (paperTotals.length) return Math.max(...paperTotals);
        const counters = document.querySelectorAll('#exam-progress, .question-progress, .question-count, .exam-progress, .pre-next, .paper-title, .exam-title, .questionTitle .letterSortNum');
        for (const counter of counters) {
            if (counter.closest('#answer-helper-panel, #cx-helper-root, #av-exam-panel, #av-trial-modal') || !isPlatformNoticeVisible(counter)) continue;
            const text = (counter.textContent || '').replace(/\s+/g, '');
            const match = text.match(/(?:共|总题数[:：]?)(\d+)题?/) || text.match(/\d+\/(\d+)/);
            if (match && Number(match[1]) > 0) return Number(match[1]);
        }
        const sectionTotals = summaryCounters.map(text => text.match(/总题数[:：]?(\d+)(?:题|道)?/))
            .filter(Boolean).map(match => Number(match[1])).filter(value => value > 0);
        if (sectionTotals.length) return Math.max(...sectionTotals);
        if (cards.length) {
            const ids = cards.map(node => {
                const id = node.getAttribute('data-question-id') || node.getAttribute('data-questionid') || node.getAttribute('data-id');
                if (id) return id;
                const text = (node.textContent || '').replace(/\s+/g, '');
                return /^[1-9]\d*$/.test(text) ? String(Number(text)) : '';
            });
            // 显式总题数优先，避免虚拟题卡只挂载部分节点时提前交卷。
            // 桌面/移动题卡可能保留两套 DOM，相同题号只计一次。
            return new Set(ids.filter(Boolean)).size;
        }
        return 0;
    }

    async function retryExamQuestion(context, source, key, item) {
        if (examRun) { updateExamAutomationStatus('请先暂停答题，再重新查询本题。'); return; }
        const progress = examProgress;
        if (!progress || progress.context !== context || progress.source !== source ||
            context !== getExamContextKey() || source !== getExamSourceIdentity() || !isExamPage() ||
            !item?.isConnected || progress.items.get(key) !== item) {
            updateExamAutomationStatus('当前题目或来源已变化，请返回对应题目后重新开始。');
            return;
        }
        if (progress.nextPending || progress.localPending || progress.finalSubmission) {
            updateExamAutomationStatus('翻题或提交结果尚待确认，请先检查平台页面；不会重新查询或重复提交。');
            return;
        }
        const page = getExamPageSnapshot(true);
        if (!page.key || !page.questions.some(question => getExamQuestionKey(question) === key)) {
            updateExamAutomationStatus('当前题目或作答区域尚未就绪，未重新查询。');
            return;
        }
        const button = item.querySelector('[data-exam-requery]');
        if (button?.disabled) return;
        if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
        // 仅用户明确点击时丢弃这一题的查询结果；普通暂停/继续仍复用已有缓存。
        examQueryCache.delete(JSON.stringify([context, source, key]));
        progress.completed.delete(key);
        progress.answers.delete(key);
        progress.missingKeys.delete(key);
        progress.found = progress.completed.size;
        progress.missing = progress.missingKeys.size;
        progress.visited.delete(page.key);
        progress.pageKey = page.key;
        if ($('#ae-found')) $('#ae-found').textContent = String(progress.found);
        if ($('#ae-notfound')) $('#ae-notfound').textContent = String(progress.missing);
        try {
            config.autoExam = true;
            saveConfig(config);
            await startExamAutomation();
        } finally {
            if (button) { button.disabled = false; button.removeAttribute('aria-busy'); }
        }
    }

    function renderExamAnswerItem(question, index) {
        const item = document.createElement('div');
        item.className = 'ae-q-item searching';
        for (const [className, text] of [['ae-q-num', `第${index}题 [${TYPE_NAMES[question.type] || '未知'}]`],
            ['ae-q-text', question.text], ['ae-q-answer', '正在查询答案…'], ['ae-q-source', '']]) {
            const element = document.createElement('div');
            element.className = className;
            element.textContent = text;
            if (className === 'ae-q-text') element.title = question.text;
            if (className === 'ae-q-answer') { element.setAttribute('aria-live', 'polite'); element.setAttribute('aria-atomic', 'true'); }
            item.appendChild(element);
        }
        if (examRun) {
            const { context, source } = examRun, key = getExamQuestionKey(question);
            const actions = document.createElement('div');
            actions.className = 'ae-q-actions';
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.className = 'ae-btn';
            retry.setAttribute('data-exam-requery', '');
            retry.textContent = '重新查询本题';
            retry.title = '先暂停答题再重新查询，可能再次消耗当前来源额度';
            retry.addEventListener('click', () => retryExamQuestion(context, source, key, item));
            actions.appendChild(retry);
            item.appendChild(actions);
        }
        const list = $('#ae-question-list');
        if (list) {
            list.hidden = false;
            list.appendChild(item);
        }
        return item;
    }

    function examHasNewSubmissionResult(baseline, expectedTotal) {
        const selectors = '.exam-result, .examResult, .result-page, .exam-result-page, .submit-success, .el-message, .ant-message-notice-content, .line1-count-total, .answer-card .item.green, .answer-card .item.red';
        return Array.from(document.querySelectorAll(selectors)).some(node => {
            if (!isPlatformNoticeVisible(node) || node.closest('#answer-helper-panel, #cx-helper-root, #av-exam-panel')) return false;
            const text = (node.textContent || '').replace(/\s+/g, '');
            if (baseline.get(node) === text) return false;
            const results = node.closest('.answer-card');
            const completeResultCard = results && expectedTotal > 0 && !getExamPageSnapshot().questions.length &&
                results.querySelectorAll('.item.green, .item.red').length >= expectedTotal;
            return /提交成功|交卷成功|试卷已提交|作业已提交|答题完成|已完成作答|考试结束|作答结果/.test(text) ||
                node.matches('.answer-card .item.green, .answer-card .item.red') && completeResultCard ||
                node.matches('.line1-count-total') && /已答对/.test(text);
        });
    }

    async function submitExamAutomatically(run, page) {
        if (getPolymasHomeworkQuestion() || page?.questions?.some(question => question.manualReview)) {
            updateExamAutomationStatus('参考内容已填入，请核对本人经历、附件及作业要求后在平台手动提交；脚本未自动提交。');
            return;
        }
        if (config.skipAnswer) throw new Error('已开启跳过答题，不会提交本页');
        if (!config.examAutoSubmit) { updateExamAutomationStatus('本页已自动作答，未勾选自动提交，已保留答案。'); return; }
        const submit = findExamAction('final');
        if (!run.finalSubmission && !submit) throw new Error('题目已作答，未识别到唯一的试卷提交按钮，已保留答案');
        assertExamRun(run);
        if (getExamPageSnapshot().key !== page.key || page.questions.some(question => !isExamAnswerMatched(question, run.answers.get(getExamQuestionKey(question))))) throw new Error('提交前题目或答案发生变化，已停止提交');
        const baseline = run.finalSubmission?.baseline || new Map(Array.from(document.querySelectorAll('.exam-result, .examResult, .result-page, .exam-result-page, .submit-success, .el-message, .ant-message-notice-content, .line1-count-total, .answer-card .item.green, .answer-card .item.red'))
            .map(node => [node, (node.textContent || '').replace(/\s+/g, '')]));
        updateExamAutomationStatus('全部题目已作答，正在提交…');
        run.submitting = true;
        if (!run.finalSubmission) {
            run.finalSubmission = { baseline, confirmed: false };
            if (!dispatchStudyClick(submit)) throw new Error('提交入口不可用，已保留答案');
        }
        let confirmed = run.finalSubmission.confirmed;
        const submissionDeadline = Date.now() + 8000;
        do {
            if (examRun !== run || run.generation !== examGeneration || !config.autoExam || config.skipAnswer || run.source !== getExamSourceIdentity()) throw new Error('自动答题已取消');
            if (examHasNewSubmissionResult(baseline, run.completed.size)) {
                updateExamAutomationStatus('自动答题完成，平台已确认提交成功。');
                return;
            }
            // 交卷后路由可能先进入结果页，成绩组件稍后才挂载。
            // 这段等待只读取结果，不在新页面查找或点击确认按钮。
            if (run.context !== getExamContextKey() || !isExamPage()) {
                await sleep(200);
                continue;
            }
            assertExamRun(run);
            const dialogs = Array.from(document.querySelectorAll('.el-dialog, .el-message-box, [role="dialog"], [role="alertdialog"], .ant-modal'))
                .filter(node => !node.closest('#answer-helper-panel, #cx-helper-root, #av-exam-panel, #av-trial-modal') && isPlatformNoticeVisible(node));
            for (const dialog of dialogs) {
                const text = getPlatformDialogText(dialog);
                if (!/提交|交卷/.test(text)) continue;
                if (/返回|退出|离开|首页|注销|未提交|未交卷/.test(text) ||
                    !/(?:确认|确定|是否|即将|准备|现在).{0,16}(?:提交|交卷)|(?:提交|交卷)后/.test(text)) {
                    throw new Error('平台显示的不是明确交卷确认，已保留窗口供手动处理');
                }
                const warning = text.replace(/未(?:作)?答[:：]?0(?:题)?/g, '');
                if (/未答|未作答|尚未|遗漏|未完成|剩余|异常|验证|登录/.test(warning)) throw new Error('平台提示仍有未完成内容，已保留提示并停止提交');
                const buttons = Array.from(dialog.querySelectorAll('button, [role="button"], .el-button, .comfirm'))
                    .filter(node => /^(?:确定提交|确认提交|确定交卷|确认交卷|确定|确认|提交)$/.test(examControlLabel(node)) && isPlatformNoticeVisible(node) && isExamControlEnabled(node));
                if (buttons.length === 1 && !confirmed) {
                    assertExamRun(run);
                    if (!config.examAutoSubmit) throw new Error('自动提交已关闭，已保留确认窗口');
                    confirmed = true;
                    run.finalSubmission.confirmed = true;
                    dispatchStudyClick(buttons[0]);
                }
            }
            if (examHasNewSubmissionResult(baseline, run.completed.size)) {
                updateExamAutomationStatus('自动答题完成，平台已确认提交成功。');
                return;
            }
            await sleep(200);
        } while (Date.now() < submissionDeadline);
        throw new Error('已尝试提交，尚未收到平台成功结果；请检查页面，脚本不会重复提交');
    }

    async function waitForExamNextPage(run, oldKey) {
        let stableKey = '', since = 0;
        const page = await waitExamCondition(run, () => {
            const snapshot = getExamPageSnapshot(true);
            if (!snapshot.key || snapshot.key === oldKey) { stableKey = ''; return null; }
            if (snapshot.key !== stableKey) { stableKey = snapshot.key; since = Date.now(); }
            return Date.now() - since >= 400 ? snapshot : null;
        }, 30000);
        if (!page) {
            const issue = getExamQuestionReadIssue();
            if (issue) {
                renderExamReadIssueCard(issue);
                throw new Error(issue.message);
            }
        }
        return page;
    }

    async function startExamAutomation() {
        if (config.skipAnswer) {
            updateExamAutomationStatus('已跳过答题，不会查询、填入或提交本页。');
            return;
        }
        if (examRun) return examRun.promise;
        if (!config.autoExam || !isExamPage()) return;
        const context = getExamContextKey(), source = getExamSourceIdentity();
        const prior = examProgress?.context === context && examProgress?.source === source ? examProgress : null;
        const run = { ...prior, generation: ++examGeneration, context, source,
            completed: new Set(prior?.completed), answers: new Map(prior?.answers), visited: new Set(prior?.visited),
            items: new Map(prior?.items), missingKeys: new Set(prior?.missingKeys),
            localSubmitted: new Set(prior?.localSubmitted), awaitingPage: true, total: prior?.total || 0,
            found: prior?.found || 0, missing: prior?.missing || 0 };
        if (prior?.pageKey) run.visited.delete(prior.pageKey);
        examRun = run;
        examProgress = run;
        examAutomationState = 'running';
        if (!prior) $('#ae-question-list')?.replaceChildren();
        for (const [id, count] of [['ae-found', run.found], ['ae-notfound', run.missing], ['ae-total', run.total]]) {
            if ($('#' + id)) $('#' + id).textContent = String(count);
        }
        refreshExamAnswerAction();
        run.promise = (async () => {
            try {
                assertExamRun(run);
                if (run.finalSubmission) {
                    await submitExamAutomatically(run, getExamPageSnapshot());
                    examAutomationState = 'completed';
                    config.autoExam = false; saveConfig(config);
                    return;
                }
                for (let pageIndex = 0; pageIndex < 500; pageIndex++) {
                    updateExamAutomationStatus(run.nextPending ? '正在等待下一题及选项加载…' : '正在识别题目，等待题干和作答区域加载…');
                    let page = await waitExamCondition(run, () => {
                        refreshExamKnownTotal(run);
                        const snapshot = getExamPageSnapshot(true);
                        return snapshot.questions.length ? snapshot : null;
                    }, 30000);
                    if (!page) {
                        const issue = getExamQuestionReadIssue();
                        if (issue) renderExamReadIssueCard(issue);
                        throw new Error(issue?.message || '题目或作答区域在30秒内未加载完整，请检查页面后继续答题');
                    }
                    if (run.nextPending) {
                        page = await waitForExamNextPage(run, run.nextPending);
                        if (!page) throw new Error('下一题未加载成功，请手动检查；不会重复点击');
                        run.nextPending = '';
                    }
                    run.awaitingPage = false;
                    if (run.visited.has(page.key)) throw new Error('下一题返回了已处理题目，已停止重复作答');
                    run.visited.add(page.key);
                    run.pageKey = page.key;
                    if (run.localPending && run.localPending.key !== page.key) run.localPending = null;
                    refreshExamKnownTotal(run, page.questions.length);
                    for (const original of page.questions) {
                        assertExamRun(run);
                        const key = getExamQuestionKey(original);
                        let item = run.items.get(key);
                        if (!item?.isConnected) { item = renderExamAnswerItem(original, run.items.size + 1); run.items.set(key, item); }
                        const previousAnswer = run.answers.get(key);
                        if (run.completed.has(key) && isExamAnswerMatched(original, previousAnswer)) continue;
                        item.className = 'ae-q-item searching';
                        item.querySelector('.ae-q-answer').textContent = '正在查询答案…';
                        updateExamAutomationStatus(`正在自动作答第 ${run.completed.size + 1}${run.total ? '/' + run.total : ''} 题…`);
                        const queryKey = JSON.stringify([run.context, run.source, key]);
                        let pending = examQueryCache.get(queryKey);
                        if (!pending) {
                            pending = Promise.resolve(searchAnswer(original.text, original.options, original.type, examMode, original.images,
                                { group: 'exam', isCurrent: () => examRun === run && config.autoExam && run.generation === examGeneration &&
                                    run.context === getExamContextKey() && run.source === getExamSourceIdentity(),
                                blankCount: getExamAnswerFields(original).length }));
                            examQueryCache.set(queryKey, pending);
                            if (examQueryCache.size > 300) examQueryCache.delete(examQueryCache.keys().next().value);
                        }
                        const result = await pending;
                        assertExamRun(run);
                        const current = getExamPageSnapshot();
                        if (current.key !== page.key) throw new Error('查询期间题目已变化，已忽略旧答案');
                        const question = current.questions.find(candidate => getExamQuestionKey(candidate) === key);
                        if (!question) throw new Error('原题已离开页面，已忽略旧答案');
                        if (!result?.answers?.length) {
                            // 取消/超时无法确认服务端是否已计费，普通继续不能无声发第二次请求。
                            if (!['REQUEST_CANCELLED', 'NETWORK_ERROR'].includes(result?.errorCode)) examQueryCache.delete(queryKey);
                            const missing = !result?.errorCode || result.errorCode === 'ANSWER_NOT_FOUND';
                            if (missing) run.missingKeys.add(key);
                            else run.missingKeys.delete(key);
                            run.missing = run.missingKeys.size;
                            const message = result?.message || '未找到有效答案，请检查当前来源或模型后继续答题';
                            item.className = missing ? 'ae-q-item not-found' : 'ae-q-item query-error';
                            renderExamAnswerCheck(item, question, result, message);
                            item.querySelector('.ae-q-source').textContent = '来源：AI';
                            logExamCheck(`第 ${run.completed.size + 1}${run.total ? '/' + run.total : ''} 题未取得可填选项：${message}`, 'warn');
                            if ($('#ae-notfound')) $('#ae-notfound').textContent = String(run.missing);
                            throw new Error(message);
                        }
                        const questionNo = `${run.completed.size + 1}${run.total ? '/' + run.total : ''}`;
                        renderExamAnswerCheck(item, question, result, '已取得答案，正在填入…');
                        logExamCheck(`第 ${questionNo} 题选项：${describeExamOptionList(question) || '无'}`);
                        if (result.distorted && result.aiAnswers?.length) {
                            logExamCheck(`第 ${questionNo} 题 AI 原答案：${describeExamAnswerChoices(question, result.aiAnswers)}；正确率改写为：${describeExamAnswerChoices(question, result.answers)}`, 'warn');
                        } else {
                            logExamCheck(`第 ${questionNo} 题作答：${describeExamAnswerChoices(question, result.answers)}`);
                        }
                        matchAndFill(question, result);
                        await sleep(250);
                        assertExamRun(run);
                        // 平台可能异步回写选中状态；未确认时允许再点一次尚未选中的目标项。
                        const waitFilled = () => waitExamCondition(run, () => {
                            const snapshot = getExamPageSnapshot();
                            if (snapshot.key !== page.key) throw new Error('填入期间题目已变化，已停止翻题和提交');
                            const fresh = snapshot.questions.find(candidate => getExamQuestionKey(candidate) === key);
                            return isExamAnswerMatched(fresh, result) ? snapshot : null;
                        }, 3000);
                        let verified = await waitFilled();
                        if (!verified) {
                            const snapshot = getExamPageSnapshot();
                            const fresh = snapshot.questions.find(candidate => getExamQuestionKey(candidate) === key);
                            if (fresh) matchAndFill(fresh, result);
                            await sleep(250);
                            assertExamRun(run);
                            verified = await waitFilled();
                        }
                        const latest = getExamPageSnapshot().questions.find(candidate => getExamQuestionKey(candidate) === key) || question;
                        logExamCheck(`第 ${questionNo} 题页面选中：${describeSelectedExamChoices(latest) || '未读取到'}`);
                        if (!verified) {
                            item.className = 'ae-q-item query-error';
                            renderExamAnswerCheck(item, latest, result, '平台未确认完整选中或填入答案，已保留当前内容并暂停');
                            throw new Error('平台未确认完整选中或填入答案，已停止翻题和提交');
                        }
                        run.completed.add(key);
                        run.answers.set(key, result);
                        run.found = run.completed.size;
                        run.missingKeys.delete(key); run.missing = run.missingKeys.size;
                        if ($('#ae-notfound')) $('#ae-notfound').textContent = String(run.missing);
                        item.className = 'ae-q-item found';
                        renderExamAnswerCheck(item, latest, result, '已自动填入');
                        item.querySelector('.ae-q-source').textContent = '来源：' + (result.source || examMode);
                        if ($('#ae-found')) $('#ae-found').textContent = String(run.found);
                    }
                    assertExamRun(run);
                    let current = getExamPageSnapshot();
                    if (current.key !== page.key || current.questions.some(question => !isExamAnswerMatched(question, run.answers.get(getExamQuestionKey(question))))) throw new Error('翻题前答案发生变化，已暂停');
                    if (current.questions.some(question => question.manualReview)) {
                        examAutomationState = 'completed';
                        config.autoExam = false; saveConfig(config);
                        updateExamAutomationStatus('参考内容已填入，请核对本人经历、附件及作业要求后在平台手动提交；脚本未自动提交。');
                        return;
                    }
                    const local = findExamAction('local');
                    if (run.localPending?.key === page.key || local && !run.localSubmitted.has(page.key)) {
                        run.localSubmitted.add(page.key);
                        const resultBaseline = run.localPending?.key === page.key ? run.localPending.baseline : new Map(Array.from(document.querySelectorAll('.answer-result, .answer-analysis, .question-result, .analysis, .answer-card .item.green, .answer-card .item.red'))
                            .map(node => [node, (node.textContent || '').trim()]));
                        run.awaitingPage = true;
                        if (!run.localPending) {
                            run.localPending = { key: page.key, baseline: resultBaseline };
                            if (!dispatchStudyClick(local)) throw new Error('当前题目提交按钮不可用');
                        }
                        const answered = await waitExamCondition(run, () => {
                            const snapshot = getExamPageSnapshot();
                            if (snapshot.key && snapshot.key !== page.key) return snapshot;
                            return Array.from(document.querySelectorAll('.answer-result, .answer-analysis, .question-result, .analysis, .answer-card .item.green, .answer-card .item.red'))
                                .some(node => !node.closest('#av-exam-panel') && isPlatformNoticeVisible(node) && resultBaseline.get(node) !== (node.textContent || '').trim() && /正确答案|参考答案|回答正确|回答错误|提交成功|答案解析|得分/.test(node.textContent || ''));
                        });
                        if (!answered) throw new Error('本题提交尚未确认，已停止重复提交');
                        run.localPending = null;
                        run.awaitingPage = false;
                        if (answered.key) continue;
                    }
                    const next = findExamAction('next');
                    if (next) {
                        updateExamAutomationStatus('本页已作答，正在切换下一题…');
                        assertExamRun(run);
                        run.awaitingPage = true;
                        run.nextPending = page.key;
                        if (!dispatchStudyClick(next)) throw new Error('下一题入口不可用');
                        const changed = await waitForExamNextPage(run, page.key);
                        if (!changed) throw new Error('下一题未加载成功，已保留答案；不会重复点击');
                        run.nextPending = '';
                        run.awaitingPage = false;
                        continue;
                    }
                    current = getExamPageSnapshot();
                    const hasPagination = !!findExamAction('next', true) || !!document.querySelector('.pre-next .next-topic, .sheetR .font-sec-style-node, .ETC-right .font-sec-style-node');
                    const complete = run.total ? run.completed.size === run.total : !hasPagination && run.visited.size === 1;
                    if (!complete) throw new Error('尚不能确认整份试卷已答完，已保留答案并暂停提交');
                    await submitExamAutomatically(run, current);
                    examAutomationState = 'completed';
                    config.autoExam = false; saveConfig(config);
                    return;
                }
                throw new Error('已达到本次处理上限，自动答题已暂停');
            } catch (error) {
                if (examRun === run) {
                    examAutomationState = 'paused';
                    config.autoExam = false; saveConfig(config);
                    pauseExamAnswerItems();
                    clearMasteryExamPending();
                    updateExamAutomationStatus('已暂停：' + String(error.message || error).replace(/[。.!！?？\s]+$/, '') + '。点击“继续答题”可恢复。');
                }
            } finally {
                if (examRun === run) { examRun = null; examProgress = run; refreshExamAnswerAction(); }
            }
        })();
        return run.promise;
    }

    // --- 考试页入口 ---
    async function examMain(canContinue = () => true) {
        log.info('考试助手启动!');
        if (!canContinue()) return;
        // 答题统一使用用户配置的 AI 接口。
        examMode = 'ai';
        createPanel();
        createExamPanel();
        $('#av-exam-panel')?._avSetMode?.(examMode);
        syncRuntimePanels('exam');
        if (config.skipAnswer) {
            await skipCurrentQuestionResource();
            if (!canContinue()) return;
            const generation = taskGeneration;
            let pending = false;
            const id = setInterval(async () => {
                if (pending || generation !== taskGeneration || !config.skipAnswer || !isExamPage()) return;
                pending = true;
                try { await skipCurrentQuestionResource(); }
                catch (error) { log.warn('跳过答题章节失败: ' + error.message); }
                finally { pending = false; }
            }, 1500);
            timers.push(id);
        }
        const masteryPending = loadMasteryFlowState().pending === 'exam';
        const shouldAutoStart = !config.skipAnswer && (config.autoExam || (masteryPending && config.autoAnswer));
        if (shouldAutoStart) {
            if (masteryPending) {
                config.autoExam = true;
                saveConfig(config);
            }
            await sleep(2000);
            if (!canContinue()) return;
            try {
                await startExamAutomation();
            } catch (error) {
                clearMasteryExamPending();
                updatePanelStatus('自动答题启动失败：' + String(error && error.message || error));
            }
        } else if (!config.skipAnswer) {
            updatePanelStatus('就绪，点击“开始答题”');
        }
    }

    // ===================== 主流程 =====================
    async function main() {
        if (!IS_ZHS_PLATFORM) return;
        // 重启或停止后，旧的异步初始化不能再次创建面板/注册定时器。
        stopAllTasks();
        if (platformSafetyStopped) return;
        unconfirmedLessonSwitch = '';
        const generation = taskGeneration;
        const startUrl = location.href;
        const canContinue = () => generation === taskGeneration && location.href === startUrl;
        watchPageContext(generation);
        syncRuntimePanels(getRuntimePageMode());
        createPanel();

        // /point/... 是掌握度测验结果页，不能当普通考试页或学习页处理。
        if (isAICoursePointResultPage()) {
            await handleAICoursePointResultPage(canContinue);
            return;
        }

        // AI 课程的习题组件由 SPA 异步挂载。路由刚进入时可能只有空壳，
        // 不能仅等待一次就落入学习面板，否则题目稍后出现时不会再创建答题面板。
        if (isAICourseClass() && /\/(?:singleCourse\/knowledgeStudy|learnPage)\//i.test(location.pathname) &&
            !document.querySelector('.questionContent, .questionTitle, .exam-preview, [class*="question-content"]')) {
            const questionDeadline = Date.now() + 8000;
            while (Date.now() < questionDeadline && !isExamPage() && !getLearningMedia() && !isConfirmedNonVideoLesson(getActiveLesson())) {
                if (!canContinue()) return;
                await sleep(400);
            }
        }
        if (!canContinue()) return;

        // 考试页走考试流程。AI 课程习题组件可能晚于首屏挂载，再补一次检测，
        // 避免把没有 video 的习题页误当成普通学习页。
        let examPage = isExamPage();
        if (examPage) {
            await examMain(canContinue);
            return;
        }

        if (isPolymasCourseShell()) {
            createPanel();
            const context = $('#av-context-label');
            if (context) context.textContent = '当前：新版 AI 课程';
            startPolymasRuntime(generation);
            return;
        }

        if (!isStudyPage()) {
            log.info('当前页面非学习页，脚本待命中');
            createPanel();
            updatePanelStatus('⏳ 等待进入学习/考试页面...');
            return;
        }

        log.info('智慧树刷课助手启动！');
        log.info(`页面类型: ${isAICourseClass() ? '智慧树 AI 课程' : isHikeClass() ? '翻转课' : isNewVersion() ? '智慧共享课(新版)' : '共享课'}`);

        // 先显示控制面板，具体媒体与题目的异步就绪由各自有界等待负责。
        if (!canContinue()) return;

        // 创建面板
        createPanel();

        checkPlatformDialogs();
        if (platformSafetyStopped) return;

        // 页面优化
        await optimizePage(canContinue);
        if (!canContinue()) return;

        // 音频和图文资源也可直接就绪，不能一律等待视频加载。
        await waitForLearningResource(canContinue);
        if (!canContinue()) return;
        // 异步加载期间出现的独立习题页才进入习题流程，助教弹题保留学习流程。
        if (isExamPage()) {
            await examMain(canContinue);
            return;
        }
        resetProgressHealth();
        completionSince = 0;
        await resumeMasteryFlowOnLearnPage(canContinue);
        if (!canContinue() || isExamPage() || isAICoursePointResultPage() || masteryFlowBusy) return;

        // 初始化视频设置
        if (!hasBlockingPlatformDialog()) {
            overridePause();
            setMute();
            setSpeed();
        }

        const title = getLessonTitle();
        log.info(`正在学习: ${title}`);
        updatePanelStatus(`▶️ ${title}`);

        // 启动定时任务
        // 1. 检测暂停并续播 (每3秒)
        addTimer(checkAndPlay, 3000);

        // 2. 视频设置维持(倍速、静音) (每5秒)
        addTimer(() => {
            overridePause();
            setMute();
            setSpeed();
        }, 5000);

        // 3. 弹题检测 (每3秒)
        addTimer(skipQuestions, 3000);

        // 保留加载中/错误弹层，暂停自动操作，避免触发平台的退出回调。
        addTimer(clearBlankDialogs, 1000);

        // 4. 弹窗关闭 (每4秒)
        addTimer(closePopups, 4000);

        // 5. 人机验证检测 (每5秒)
        addTimer(checkVerify, 5000);

        // 6. 进度监控 & 自动切换 (每3秒)
        addTimer(checkLessonProgress, 3000);

        log.success('所有任务模块已启动');
    }

    async function waitForLearningResource(canContinue = () => true) {
        let retries = 0;
        while (!getLearningMedia() && !isConfirmedNonVideoLesson(getActiveLesson()) && retries < 30) {
            if (!canContinue() || isExamPage()) return;
            await sleep(1000);
            retries++;
        }
        if (!canContinue()) return;
        if (getLearningMedia() || isConfirmedNonVideoLesson(getActiveLesson())) {
            log.info('学习资源已就绪');
        } else {
            log.warn('未找到视频元素，部分功能可能不可用');
        }
    }

    // ===================== 油猴菜单命令 =====================
    GM_registerMenuCommand('⚡ 重新启动脚本', () => {
        // 安全提示仍在时保持停止；只有用户处理提示后明确重启才解除锁存。
        if (getBlockingPlatformDialog()) {
            checkPlatformDialogs();
            updatePanelStatus('⏹ 请先按平台提示处理，再手动重启');
            return;
        }
        platformSafetyStopped = false;
        stopAllTasks();
        const panel = document.getElementById('answer-helper-panel');
        if (panel) {
            delete panel.dataset.zhsBound;
            document.getElementById('av-floating-ball')?.remove();
        }
        createPanel();
        main();
    });

    GM_registerMenuCommand('⏹ 停止脚本', () => {
        stopAllTasks();
        clearMasteryFlowPending();
        updatePanelStatus('⏹ 脚本已停止');
        log.info('脚本已手动停止');
    });

    GM_registerMenuCommand('🔄 重置配置', () => {
        config = Object.assign({}, DEFAULT_CONFIG);
        saveConfig(config);
        log.info('配置已重置为默认值');
        location.reload();
    });

    // ===================== 启动 =====================
    main();

    }

    function initialize() {
        if (!IS_ZHS_PLATFORM) return;
        runAssistant();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
    else initialize();
})();

// ============================================================================
// 模块三：智慧树复制粘贴解锁器（原作者：Doubao，MIT）—— 仅在智慧树运行
// 来源：https://scriptcat.org/scripts/code/8002/
// ============================================================================


(function () {
    'use strict';
    // 融合后仅在智慧树 / Polymas 域名运行，学习通的粘贴解除由学习通模块提供
    if (!/(^|\.)zhihuishu\.com$/i.test(location.hostname) && !/(^|\.)polymas\.com$/i.test(location.hostname)) return;

    // ============================================================
    // 配置区
    // ============================================================
    const CONFIG = {
        // 需要解锁的事件类型
        blockedEvents: [
            'copy', 'cut', 'paste',
            'contextmenu',
            'selectstart', 'selectionchange',
            'dragstart', 'drag', 'dragend',
            'mousedown', 'mouseup', 'click',
            'keydown', 'keyup', 'keypress'
        ],
        // 需要移除的内联事件属性
        inlineHandlers: [
            'oncopy', 'oncut', 'onpaste',
            'oncontextmenu',
            'onselectstart', 'onselectionchange',
            'ondragstart', 'ondrag', 'ondragend',
            'onmousedown', 'onmouseup'
        ],
        // 轮询清理间隔（毫秒），应对微前端动态渲染
        cleanupInterval: 1500,
        // 是否在控制台输出日志
        debug: false
    };

    const ZHS_PASTE_UNLOCK_GM_KEY = 'zhs_paste_unlock_enabled';
    const PASTE_UNLOCK_LOCAL_KEY = 'cx_paste_unlock_enabled';
    // 统一侧边栏 DOM，不做任何清理/拦截，避免冲突
    const EXCLUDED_SELECTOR = '#answer-helper-panel, #cx-helper-root';

    // 运行态（支持动态关闭时停止轮询/观察器并撤销样式）
    let cleanupTimer = null;
    let mutationObserver = null;
    let runtimeStarted = false;
    let hashHandlerBound = false;

    // ============================================================
    // 工具函数
    // ============================================================
    function log(...args) {
        if (CONFIG.debug) {
            console.log('%c[智慧树解锁]', 'color:#2C59F3;font-weight:bold;', ...args);
        }
    }

    function parseBoolSetting(value) {
        return value === true || value === 1 || value === '1' || value === 'true';
    }

    // 动态读取开关：GM 共享键优先（zhihuishu / polymas 共用），其次 localStorage 迁移，默认开启
    function isZhsPasteUnlockEnabled() {
        try {
            if (typeof GM_getValue === 'function') {
                const shared = GM_getValue(ZHS_PASTE_UNLOCK_GM_KEY, undefined);
                if (shared !== undefined && shared !== null && shared !== '') {
                    return parseBoolSetting(shared);
                }
            }
        } catch (_) {}
        try {
            const raw = localStorage.getItem(PASTE_UNLOCK_LOCAL_KEY);
            if (raw != null && raw !== '') {
                const enabled = parseBoolSetting(raw);
                try {
                    if (typeof GM_setValue === 'function') {
                        GM_setValue(ZHS_PASTE_UNLOCK_GM_KEY, enabled ? '1' : '0');
                    }
                } catch (_) {}
                return enabled;
            }
        } catch (_) {}
        return true;
    }

    function isExcludedNode(node) {
        if (!node) return false;
        const el = node.nodeType === 1 ? node : node.parentElement;
        if (!el || typeof el.closest !== 'function') return false;
        try {
            return !!el.closest(EXCLUDED_SELECTOR);
        } catch (_) {
            return false;
        }
    }

    function isEditableTarget(target) {
        if (!target || target.nodeType !== 1) return false;
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return true;
        return !!target.isContentEditable;
    }

    // 判断是否为"阻断型"事件处理器（返回 false 或调用 preventDefault）
    // 我们在捕获阶段拦截，让事件正常冒泡到浏览器默认行为
    function isBlockingEvent(event) {
        // 只拦截与复制/选择/右键相关的快捷键和操作
        const type = event.type;

        // 右键菜单
        if (type === 'contextmenu') return true;

        // 复制/剪切/粘贴
        if (['copy', 'cut', 'paste'].includes(type)) return true;

        // 文本选择开始
        if (type === 'selectstart') return true;

        // 拖拽（可能被用于阻止选择）
        if (type === 'dragstart') return true;

        // 键盘事件：只拦截复制粘贴相关快捷键（输入框内不拦截）
        if (type === 'keydown' || type === 'keyup' || type === 'keypress') {
            if (isEditableTarget(event.target)) return false;
            const key = event.key?.toLowerCase();
            const ctrl = event.ctrlKey || event.metaKey;
            if (ctrl && ['c', 'x', 'v', 'a', 's', 'p', 'u', 'f', 'g', 'h', 'l', 'r', 't', 'w', 'n'].includes(key)) {
                return true;
            }
            // F12 开发者工具
            if (key === 'f12') return true;
            // Ctrl+Shift+I / J / C
            if (ctrl && event.shiftKey && ['i', 'j', 'c'].includes(key)) return true;
        }

        // 鼠标事件：只在非输入区域拦截 mousedown（防止禁止选择）
        if (type === 'mousedown') {
            const target = event.target;
            if (isEditableTarget(target)) {
                return false; // 输入框不拦截
            }
            // 只拦截中键和右键相关的 mousedown
            if (event.button === 1 || event.button === 2) return true;
        }

        return false;
    }

    // ============================================================
    // 核心：捕获阶段事件拦截
    // 在页面脚本之前拦截阻断型事件，阻止其调用 preventDefault
    // ============================================================
    function installCaptureInterceptors(target) {
        if (!target || target.__unlockInstalled) return;
        target.__unlockInstalled = true;

        CONFIG.blockedEvents.forEach(eventType => {
            target.addEventListener(eventType, function (event) {
                if (!isZhsPasteUnlockEnabled()) return;
                if (isExcludedNode(event.target)) return;
                if (isBlockingEvent(event)) {
                    // 停止事件继续传播到页面的阻断处理器
                    // 但不阻止浏览器默认行为（这样复制/右键菜单仍然有效）
                    event.stopImmediatePropagation();
                    log('拦截阻断事件:', eventType, event.target?.tagName);
                }
            }, true); // capture=true: 在捕获阶段拦截，先于页面处理器执行
        });

        log('已安装事件拦截器到:', target === window ? 'window' : target === document ? 'document' : target.tagName);
    }

    // ============================================================
    // CSS 注入：强制允许文本选择
    // ============================================================
    function injectAllowSelectCSS(targetDoc) {
        if (!targetDoc) targetDoc = document;
        if (targetDoc.getElementById && targetDoc.getElementById('zhihuishu-unlock-css')) return;
        const parent = targetDoc.head || targetDoc.documentElement;
        if (!parent) return;

        const css = `
            /* 强制允许所有元素的文本选择 */
            *, *::before, *::after {
                -webkit-user-select: text !important;
                -moz-user-select: text !important;
                -ms-user-select: text !important;
                user-select: text !important;
                -webkit-touch-callout: default !important;
            }

            /* 允许输入框和文本域的正常行为 */
            input, textarea {
                -webkit-user-select: text !important;
                user-select: text !important;
            }

            /* 恢复右键菜单 */
            body {
                -webkit-touch-callout: default !important;
            }

            /* 允许拖拽文本 */
            [draggable="false"] {
                draggable: auto;
            }
        `;

        const style = targetDoc.createElement('style');
        style.id = 'zhihuishu-unlock-css';
        style.textContent = css;
        parent.appendChild(style);
        log('CSS 已注入');
    }

    // ============================================================
    // 移除内联事件处理器
    // ============================================================
    function removeInlineHandlers(root) {
        if (!root || typeof root.querySelectorAll !== 'function') return;
        if (root.nodeType === 1 && isExcludedNode(root)) return;

        const cleanElement = (el) => {
            if (!el || el.nodeType !== 1 || isExcludedNode(el)) return;
            CONFIG.inlineHandlers.forEach(handler => {
                if (el.hasAttribute && el.hasAttribute(handler)) {
                    el.removeAttribute(handler);
                    log('移除内联属性:', handler, 'from', el.tagName);
                }
                if (el[handler]) {
                    el[handler] = null;
                }
            });
        };

        cleanElement(root);
        CONFIG.inlineHandlers.forEach(handler => {
            root.querySelectorAll(`[${handler}]`).forEach(cleanElement);
        });
        root.querySelectorAll('*').forEach(el => {
            if (isExcludedNode(el)) return;
            CONFIG.inlineHandlers.forEach(handler => {
                if (el[handler]) {
                    el[handler] = null;
                }
            });
        });
    }

    // ============================================================
    // 解除元素的 draggable=false
    // ============================================================
    function unlockDraggable(root) {
        if (!root || typeof root.querySelectorAll !== 'function') return;
        root.querySelectorAll('[draggable="false"]').forEach(el => {
            if (isExcludedNode(el)) return;
            el.removeAttribute('draggable');
        });
    }

    // ============================================================
    // 处理 iframe（智慧树微应用可能使用 iframe）
    // ============================================================
    function unlockIframes() {
        if (!document || typeof document.querySelectorAll !== 'function') return;
        const iframes = document.querySelectorAll('iframe');
        iframes.forEach(iframe => {
            if (isExcludedNode(iframe)) return;
            try {
                const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
                if (iframeDoc) {
                    installCaptureInterceptors(iframeDoc);
                    installCaptureInterceptors(iframe.contentWindow);
                    injectAllowSelectCSS(iframeDoc);
                    removeInlineHandlers(iframeDoc);
                    unlockDraggable(iframeDoc);
                    log('已解锁 iframe:', iframe.src?.substring(0, 80));
                }
            } catch (e) {
                // 跨域 iframe 无法访问，跳过
                log('跨域 iframe 跳过:', iframe.src?.substring(0, 80));
            }
        });
    }

    // ============================================================
    // Shadow DOM 支持：穿透 shadow root 解锁内部元素
    // ============================================================
    function unlockShadowDOM(root) {
        if (!root || typeof root.querySelectorAll !== 'function') return;

        const allElements = root.querySelectorAll('*');
        allElements.forEach(el => {
            if (isExcludedNode(el)) return;
            if (el.shadowRoot) {
                try {
                    installCaptureInterceptors(el.shadowRoot);
                    injectAllowSelectCSS(el.shadowRoot);
                    removeInlineHandlers(el.shadowRoot);
                    log('已解锁 Shadow DOM:', el.tagName);
                    // 递归处理 shadow DOM 内部的嵌套 shadow DOM
                    unlockShadowDOM(el.shadowRoot);
                } catch (e) {
                    log('Shadow DOM 解锁失败:', e.message);
                }
            }
        });
    }

    // ============================================================
    // 全面清理函数（应对 qiankun 微前端动态渲染）
    // ============================================================
    function fullCleanup() {
        if (!isZhsPasteUnlockEnabled()) return;
        removeInlineHandlers(document);
        unlockDraggable(document);
        unlockShadowDOM(document);
        unlockIframes();
    }

    // ============================================================
    // MutationObserver：监听 DOM 变化，自动解锁新添加的内容
    // ============================================================
    function installMutationObserver() {
        if (mutationObserver) return;
        if (!document.documentElement) return;

        mutationObserver = new MutationObserver((mutations) => {
            if (!isZhsPasteUnlockEnabled()) {
                stopRuntime();
                return;
            }
            let needsCleanup = false;
            for (const mutation of mutations) {
                if (isExcludedNode(mutation.target)) continue;
                if (!mutation.addedNodes || mutation.addedNodes.length === 0) continue;
                for (const node of mutation.addedNodes) {
                    if (node.nodeType === 1 && isExcludedNode(node)) continue;
                    needsCleanup = true;
                    break;
                }
                if (needsCleanup) break;
            }
            if (needsCleanup) {
                // 延迟执行，避免频繁调用
                clearTimeout(window.__unlockMutationTimer);
                window.__unlockMutationTimer = setTimeout(() => {
                    if (!isZhsPasteUnlockEnabled()) {
                        stopRuntime();
                        return;
                    }
                    fullCleanup();
                }, 300);
            }
        });

        mutationObserver.observe(document.documentElement, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: CONFIG.inlineHandlers.concat(['draggable', 'style'])
        });

        log('MutationObserver 已启动');
    }

    // ============================================================
    // 增强：重写 Event.prototype.preventDefault
    // 对于复制/右键相关事件，阻止页面调用 preventDefault
    // ============================================================
    function patchEventPreventDefault() {
        const patch = (proto, isPageProto) => {
            if (!proto || proto.__unlockPreventPatched) return;
            const originalPreventDefault = proto.preventDefault;
            const patched = function () {
                try {
                    if (this && isZhsPasteUnlockEnabled() && isBlockingEvent(this)) {
                        log('阻止页面调用 preventDefault:', this.type);
                        return; // 不执行真正的 preventDefault
                    }
                } catch (_) {}
                return originalPreventDefault.apply(this, arguments);
            };
            try {
                // 合并后脚本带有 @grant，处于沙箱环境；同时补丁页面上下文的 Event 原型
                proto.preventDefault = (isPageProto && typeof exportFunction === 'function')
                    ? exportFunction(patched, unsafeWindow)
                    : patched;
                proto.__unlockPreventPatched = true;
                log('Event.prototype.preventDefault 已补丁:', isPageProto ? 'page' : 'sandbox');
            } catch (e) {
                try {
                    proto.preventDefault = patched;
                    proto.__unlockPreventPatched = true;
                } catch (_) {}
            }
        };
        try { patch(Event.prototype, false); } catch (_) {}
        try {
            if (typeof unsafeWindow !== 'undefined' && unsafeWindow.Event && unsafeWindow.Event.prototype) {
                patch(unsafeWindow.Event.prototype, true);
            }
        } catch (_) {}
    }

    // ============================================================
    // 运行控制
    // ============================================================
    function stopRuntime() {
        runtimeStarted = false;
        if (cleanupTimer !== null) {
            clearInterval(cleanupTimer);
            cleanupTimer = null;
        }
        if (mutationObserver) {
            try { mutationObserver.disconnect(); } catch (_) {}
            mutationObserver = null;
        }
        try {
            const style = document.getElementById('zhihuishu-unlock-css');
            if (style) style.remove();
        } catch (_) {}
        log('已停止运行（开关关闭）');
    }

    function startRuntime() {
        if (!isZhsPasteUnlockEnabled()) {
            stopRuntime();
            return;
        }
        if (runtimeStarted) return;
        runtimeStarted = true;
        log('=== 智慧树复制粘贴解锁器启动 ===');
        log('当前 URL:', location.href);

        // 1. 安装事件拦截器（最核心）
        installCaptureInterceptors(window);
        installCaptureInterceptors(document);

        // 2. 补丁 Event.preventDefault
        patchEventPreventDefault();

        // 3. 注入 CSS
        injectAllowSelectCSS(document);

        // 4. 清理已有内联处理器
        fullCleanup();

        // 5. 启动 MutationObserver（应对动态内容）
        if (document.documentElement) {
            installMutationObserver();
        } else {
            document.addEventListener('DOMContentLoaded', () => {
                if (!isZhsPasteUnlockEnabled()) {
                    stopRuntime();
                    return;
                }
                installMutationObserver();
                fullCleanup();
            }, { once: true });
        }

        // 6. 定时全面清理（qiankun 微应用可能延迟加载）
        cleanupTimer = setInterval(() => {
            if (!isZhsPasteUnlockEnabled()) {
                stopRuntime();
                return;
            }
            fullCleanup();
        }, CONFIG.cleanupInterval);

        // 7. 页面加载完成后再做一次全面清理
        if (document.readyState === 'complete') {
            setTimeout(() => {
                if (isZhsPasteUnlockEnabled()) fullCleanup();
            }, 1000);
        } else {
            window.addEventListener('load', () => {
                setTimeout(() => {
                    if (isZhsPasteUnlockEnabled()) fullCleanup();
                }, 1000);
            }, { once: true });
        }

        // 8. 处理 hash 变化（SPA 路由）
        if (!hashHandlerBound) {
            hashHandlerBound = true;
            window.addEventListener('hashchange', () => {
                if (!isZhsPasteUnlockEnabled()) return;
                log('检测到 hash 变化，重新清理');
                setTimeout(() => {
                    if (isZhsPasteUnlockEnabled()) fullCleanup();
                }, 500);
            });
        }

        log('=== 初始化完成 ===');
    }

    // 立即执行（@run-at document-start 保证最早执行）
    if (isZhsPasteUnlockEnabled()) {
        if (document.readyState === 'loading') {
            // document-start 阶段先安装 window/document 级拦截器，body 就绪后再全面清理
            installCaptureInterceptors(window);
            installCaptureInterceptors(document);
            patchEventPreventDefault();
            document.addEventListener('DOMContentLoaded', startRuntime, { once: true });
        } else {
            startRuntime();
        }
    }

})();
