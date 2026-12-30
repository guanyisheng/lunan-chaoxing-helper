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
