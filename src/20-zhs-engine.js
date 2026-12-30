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
