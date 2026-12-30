// ==UserScript==
// @name         智慧树刷课助手
// @namespace    https://github.com/CXRunfree/Autovisor
// @version      1.7.8
// @description  支持智慧树共享课、AI课程和新版智慧慕课，自动播放视频/音频、切换资源，适配AI学伴内嵌陪练、助教弹题、多题作答与暂停继续。AI 搜题默认向脚本管理站自建题库提交文字题干、选项和题型，可在答题设置中关闭。
// @author       叶屿
// @license      GPL3
// @antifeature  payment 积分题库需付费积分码；免费题库按后台验证规则开放，自有AI配置与视频功能独立使用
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
// @grant        GM_registerMenuCommand
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_xmlhttpRequest
// @grant        GM_info
// @grant        GM_openInTab
// @grant        unsafeWindow
// @connect      103.236.88.53
// @connect      120.79.20.248
// @connect      *
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';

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
    if (isPolymasPreviewPage()) {
        startPolymasPreviewBridge();
        return;
    }

    // v1.7.5 (2026-12-01)：正式版本区分新版更新入口，面板可打开脚本猫或篡改猴的安装确认页。
    // v1.7.4 (2026-11-27)：整理面板与模型设置，补读题号、题目 ID、题型及可见选项一致的判断题题干。
    // v1.7.3 (2026-11-27)：修复窄屏面板布局，AI 答题支持验证码提速，填写 Key 后自动加载可用模型。
    // v1.7.2 (2026-11-27)：智慧树新版题页在可见题号与选项一致时，从页面已接收的渲染数据补读取文字题干。
    // v1.7.1 (2026-11-27)：修复作业列表面板缩窄与 API Key 粘贴，移除手动搜题，排除选项装饰图并改进可读题干识别。
    // v1.7.0 (2026-11-22)：提高顶部 QQ 群入口、复制及收起按钮的辨识度。
    // v1.6.9 (2026-11-22)：公告随面板宽度对齐，顶部提供 QQ 官方加群与复制入口，公告首次加载失败可重试。
    // v1.6.8 (2026-11-21)：修复沙箱点击事件、课时进度变更导致的切换误判与待播请求卡住；补齐 AI 助教弹窗边界、题图范围及答后续播，明确配置保存失败。
    // v1.6.7 (2026-11-16)：接入新版 Polymas 课程跨域播放器通信与目录切换，新增 exam-hub 自定义作业的题干读取和富文本填入。
    // v1.6.6 (2026-11-16)：补充实测的 Polymas 新版课程入口；面板可在课程主页、学习目录与资源详情加载，跨域资源暂保持待命并明确提示。
    // v1.6.5 (2026-11-16)：读取已开放的题干/选项及题图；区分作业列表与题页，恢复被页面移除的原面板，补充空题干诊断。
    // v1.6.4 (2026-11-15)：接入已同步版本检查、面板手动检查与脚本猫安装确认；保留原平台更新渠道。
    // v1.6.2 (2026-11-15)：精简积分阶梯，合并赠送及体验说明；公告改为紧凑样式、轻量刷新与加群入口。
    // v1.6.1 (2026-11-14)：接入当前后台的定向公告、图片与QQ群、验证码策略/真实会话、统一免费/积分题库及动态赞赏套餐。
    const SCRIPT_BASE = 'http://103.236.88.53:23123';
    const aiQuestionCollection = (() => {
      const preference = 'ai_question_collection_contributor_v1';
      const contributorPattern = /^[0-9a-f]{32}$/;
      const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
      function mount(input) {
        if (!input) return;
        function refresh() {
          const stored = GM_getValue(preference);
          input.checked = stored === undefined || contributorPattern.test(stored);
        }
        refresh();
        input.closest('details')?.addEventListener('toggle', refresh);
        input.addEventListener('change', () => {
          GM_setValue(preference, input.checked ? randomId() : '');
          for (const checkbox of input.ownerDocument.querySelectorAll('[data-ai-question-collection]')) {
            checkbox.checked = input.checked;
          }
        });
      }
      function submit(question, options, type, action) {
        try {
          // 旧版用空字符串记住手动关闭，未设置过的用户才使用新版默认值。
          let contributor = GM_getValue(preference);
          if (action.sent || (contributor !== undefined && !contributorPattern.test(contributor))) return;
          if (typeof question !== 'string' || !question.trim() || !Array.isArray(options) || options.length > 50) return;
          if (options.some(value => typeof value !== 'string')) return;
          if (/^(?:[\s（(]*(?:单选|多选|判断|填空|简答|问答)题[\s,，、:：\d.分）)]*)?标记[。.!！]?$/.test(question.trim())) return;
          if ([question, ...options].some(value => /https?:\/\/|(?:data|blob):|;base64,|<(?:img|svg)\b/i.test(value))) return;
          const bytes = new TextEncoder();
          if (bytes.encode(question).length > 20000 || options.some(value => bytes.encode(value).length > 8000)) return;
          if (contributor === undefined) {
            contributor = randomId();
            GM_setValue(preference, contributor);
          }
          action.sent = true;
          GM_xmlhttpRequest({
            method: 'POST', url: SCRIPT_BASE + '/index.php?s=/api/collect-ai-question',
            headers: { 'Content-Type': 'application/json' }, anonymous: true, timeout: 5000,
            data: JSON.stringify({ consent: true, contributor_id: contributor, event_id: randomId(), question, options, type: String(type) })
          });
        } catch (_) { /* 收录服务不可用时继续当前 AI 作答。 */ }
      }
      return { mount, submit };
    })();

    const SHOP_BASE = 'https://120.79.20.248:24443';
    const ANNOUNCEMENT_SCRIPT_SLUG = 'script-945b8ed56c';
    const SUPPORT_QQ_GROUP = '1134949719';
    const SUPPORT_QQ_INVITE = 'https://qm.qq.com/cgi-bin/qm/qr?k=ZxUq2_qbIvYH0M2BiTFiEtC8jF3-ChK4&jump_from=webapi&authKey=eRpp3saHu76t6l9v1am36TTTkV6Be7zNtvI8MkBwED+ba1lb5gacMhat9lcJYiPP';

    function scriptApiUrl(path) {
        const url = new URL('/index.php', SCRIPT_BASE);
        url.searchParams.set('s', path);
        return url.href;
    }

    // v1.6.0 (2026-11-14)：点击开始后自动搜题、填入并继续下一题；新页面不沿用上次运行开关。
    // 修复答案格式、手动选项对应、单题重查、余额与完成状态；停止时释放请求，AI Key 仅存脚本私有配置。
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
    // v1.4.8 (2026-10-18)：保留平台容器与主题按钮，题干按纯文本展示，公告隔离平台样式；
    // 正常课时链接保留原生路由兜底，避免切课后停在空壳；
    // 安全提示仅检查可见内容，不以隐藏模板或正文引用误停任务。
    // v1.4.7 (2026-10-18)：普通/AI 目录统一检查祖先首页及退出链接，识别非根路径 hash 首页；
    // 新版共享课按具体课时切换，取消额外鼠标事件和默认表单提交，保留正常 Vue 路由；
    // 保留时长/完成提醒，首页进入待命，切换未确认时暂停重试并记录目标课时。
    // v1.4.6 (2026-10-18)：学习/考试面板新增模型列表获取、名称与 ID 搜索、完整名称展示；
    // 支持题干及选项配图和图片能力检测，按来源、Key、接口与模型隔离能力状态；
    // 修复自动切集误触目录中的首页链接，优化模型选项对比度和窄屏布局。
    // v1.4.5 (2026-10-17)：公告请求按面板合并，替换显示并保留关闭状态，忽略已销毁面板的旧响应。
    // v1.4.4 (2026-10-17)：适配无标准弹窗类名的 AI 随堂练习及自定义选项；
    // 题后仅使用明确的继续学习操作，防止通用关闭图标/表单默认提交导致退出；
    // 当前视频未结束不按历史 100% 切课，安全提示出现后停止任务，停用合成鼠标事件。
    // v1.4.3 (2026-10-15)：助教随堂题可独立选择 AI、免费题库或付费题库；
    // 学习面板补齐验证码、付费激活及余额配置，不自动切换来源；
    // 请求期间持续校验免费有效期，同题重绘复用查询结果，换题/切换来源/停止取消旧流程。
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
    };

    // 从存储读取或使用默认配置
    function loadConfig() {
        const saved = GM_getValue('autovisor_config', null);
        if (saved) {
            const loaded = Object.assign({}, DEFAULT_CONFIG, saved);
            // 自动运行只由本次页面内的“开始答题”授权，不恢复上次保存的运行开关。
            loaded.autoExam = false;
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

    function getAICourseItemProgress(item) {
        if (!item) return 0;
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
        const aiExamRoute = /\/(?:studentReviewTestOrExam|examPreview|point)(?:\/|$)/i.test(path);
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
        const excluded = '.el-dialog, .ep-dialog, .el-message-box, .ep-message-box, [role="dialog"], [role="alertdialog"], .dialog-test, .ai-class-exercise-dialog, .training-custom-dialog, .to-answer-dialog, #autovisor-panel, #av-exam-panel, ' + EXAM_AUXILIARY_CONTEXT;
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
        if (/\/(?:studentReviewTestOrExam|examPreview|point)(?:\/|$)/i.test(path)) return true;
        // AI 课程把练习嵌在 singleCourse/knowledgeStudy 路由中，题目通常异步挂载。
        // 只有检测到题目容器时才切到 AI 答题模式，避免普通学习页误显示答题面板。
        return isAICourseClass() && hasStandaloneExamQuestion('.questionContent, .examPaper_subject, .questionBox, .ques-detail', true);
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
        const dialogs = Array.from(document.querySelectorAll('.el-dialog, .ep-dialog, .el-message-box, .ep-message-box, [role="dialog"], [role="alertdialog"], [role="alert"], .ant-modal'));
        let exercise;
        // 自定义提示只检查短文本叶节点；先排除祖先容器，避免读取整页
        // 聚合文本把隐藏警告或正文引用误当成可见安全提示。
        document.querySelectorAll('p, div, span').forEach(node => {
            if (node.children.length) return;
            const text = (node.textContent || '').replace(/\s+/g, '');
            if (text.length >= 200 || !PLATFORM_SAFETY_MESSAGE_PATTERN.test(text)) return;
            if (node.closest('#autovisor-panel, #av-exam-panel, .questionContent, .examPaper_subject, .questionBox, .ques-detail, .topic-title, .question-title') || !isPlatformNoticeVisible(node)) return;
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
            !video.closest('.el-dialog, .ep-dialog, .el-message-box, .ep-message-box, [role="dialog"], [role="alertdialog"], .ant-modal, .dialog-test, .ai-class-exercise-dialog, .training-custom-dialog'));
        return videos.find(video => video.id === 'vjs_container_html5_api') ||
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

    // --- 静音控制 ---
    function setMute() {
        if (!config.soundOff || platformSafetyStopped) return;
        const video = getLearningMedia();
        if (video && video.volume !== 0) {
            video.volume = 0;
            const volumeBox = $('.volumeBox');
            if (volumeBox) volumeBox.classList.add('volumeNone');
            log.info('已静音');
        }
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
        const mode = GM_getValue('av_study_answer_mode', 'ai');
        return ['ai', 'free', 'paid'].includes(mode) ? mode : 'ai';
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
        saveConfig(config);
        if (typeof refreshSkipAnswerUI === 'function') refreshSkipAnswerUI();
        updatePanelStatus(skip ? '自动切课将跳过作业/测试章节，随堂弹题仍按原设置处理' : '已关闭跳过答题章节');
        if (skip) skipCurrentQuestionResource();
        return skip;
    }


    function setStudyAnswerMode(mode) {
        if (!['ai', 'free', 'paid'].includes(mode)) return false;
        if (mode !== getStudyAnswerMode()) {
            GM_setValue('av_study_answer_mode', mode);
            invalidateStudyExerciseAnswer();
        }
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
            if (node.matches('.el-dialog__body, .el-dialog__header, .el-dialog__footer, .ep-dialog__body, .ep-dialog__header, .ep-dialog__footer, .el-dialog__wrapper, .ep-overlay-dialog')) return;
            if (!seen.has(node)) { seen.add(node); result.push(node); }
        }));
        // 某些版本的弹层没有 role 或固定类名。从准确的标题往上寻找
        // 同时容纳选项及操作按钮的最小容器，不能直接返回应用根节点。
        document.querySelectorAll('h1, h2, h3, h4, p, div, span').forEach(title => {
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

    function getStudyExerciseSourceIdentity(mode = getStudyAnswerMode()) {
        if (mode === 'ai') {
            const ai = loadExamAiConfig();
            return JSON.stringify([mode, aiConfigIdentity(ai), getAiModel(ai), ai.vision]);
        }
        return JSON.stringify([mode, mode === 'free' ? getVerifyState().validUntil : getDeviceId()]);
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
        if (mode === 'free') {
            const generation = taskGeneration;
            const access = await ensureFreeAnswerAccess({ requestGroup: 'study' });
            if (!canContinue() || generation !== taskGeneration || getStudyAnswerMode() !== mode) return false;
            if (!access.ok) {
                updatePanelStatus('⏸ ' + access.message);
                return false;
            }
        }
        const sourceIdentity = getStudyExerciseSourceIdentity(mode);
        const sourceName = { ai: 'AI', free: '免费题库', paid: '付费题库' }[mode];
        const canAnswer = () => canContinue() && getStudyExerciseSourceIdentity() === sourceIdentity &&
            (mode !== 'free' || isVerifyValid());
        if (mode === 'free' && !isVerifyValid()) {
            updatePanelStatus('⏸ 请在助教答题设置中验证免费题库验证码');
            return false;
        }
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
        // 提交未确认时复用本题答案；付费查询即便响应异常也不自动重复扣费。
        // 同题重绘只取消旧节点点击，仍保留结果；换题、停止或切换来源不缓存旧请求。
        if (!reusable && sameQuestionContent() && (mode === 'paid' || result?.answers?.length)) {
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

    function isCurrentLessonFinished() {
        if (isAICourseClass()) {
            const active = getActiveLesson();
            if (!active) return false;
            if (isConfirmedNonVideoLesson(active)) return isAICourseItemComplete(active);
            const video = getAICoursePlayback(active);
            if (video) return video.ended === true;
            // 视频尚未加载/仍是上一课的源时，不采用历史目录进度跳课。
            if (isAICourseVideoItem(active) || isAudioLesson(active) || getLearningMedia(active)) return false;
            return isAICourseItemComplete(active);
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
            // ID 可能挂在标题内层，active 挂在外层目录行。仅允许包含此
            // 唯一知识点的目录外壳提供活动状态，不能继承整章的 active。
            for (let wrapper = point.parentElement; wrapper; wrapper = wrapper.parentElement) {
                if (wrapper.matches('.section-item-collapse-info, .collapse-item-sub, [data-point-id], [data-knowledge-id]') &&
                    wrapper.matches(activeSelector) && !points.some(other => other !== point && wrapper.contains(other))) return true;
            }
            return false;
        });
        let activePoint = marked.length === 1 ? marked[0] : null;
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
            !hasUnsafeStudyLink(item) && !isLessonComplete(item) &&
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
        freeAnswerWatcherDispose?.();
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
    let mountedPanelShell = null;
    let panelMountObserver = null;

    // 仅恢复自己的原节点；保留输入草稿、已收起状态、卡片与运行中的请求引用。
    function watchPanelMount(panel, ball) {
        mountedPanelShell = panel;
        panel._avFloatingBall = ball;
        if (panelMountObserver || typeof MutationObserver !== 'function') return;
        let observedBody = null;
        panelMountObserver = new MutationObserver(() => {
            const shell = mountedPanelShell;
            if (!shell || shell._avDisposed || !config.showPanel || !document.body) return;
            if (observedBody !== document.body) {
                panelMountObserver.disconnect();
                panelMountObserver.observe(document.documentElement, { childList: true });
                panelMountObserver.observe(document.body, { childList: true });
                observedBody = document.body;
            }
            const floating = shell._avFloatingBall;
            let restored = false;
            if (!shell.isConnected) { document.body.appendChild(shell); restored = true; }
            if (floating && !floating.isConnected) { document.body.appendChild(floating); restored = true; }
            if (!restored) return;
            shell.querySelector('#av-exam-panel')?._avVerificationControls?.start();
            keepPanelInViewport(shell.hidden && floating ? floating : shell);
            refreshExamAnswerAction();
        });
        panelMountObserver.observe(document.documentElement, { childList: true });
        panelMountObserver.observe(document.body, { childList: true });
        observedBody = document.body;
        window.addEventListener('pagehide', event => {
            if (!event.persisted) panelMountObserver?.disconnect();
        });
    }

    function createPanel() {
        if (!config.showPanel) return;
        if ($('#autovisor-panel')) return;

        const panel = document.createElement('div');
        panel.id = 'autovisor-panel';
        panel.innerHTML = `
            <style>
                @keyframes avFadeIn { from{opacity:0;transform:translateY(-12px);} to{opacity:1;transform:translateY(0);} }
                @keyframes avPulse { 0%,100%{transform:scale(1);} 50%{transform:scale(1.2);} }
                @keyframes avGlow { 0%,100%{box-shadow:0 0 8px rgba(96,165,250,0.2);} 50%{box-shadow:0 0 20px rgba(96,165,250,0.4);} }
                @keyframes avProgress { from{background-position:200% 0;} to{background-position:-200% 0;} }

                #autovisor-panel {
                    position: fixed; top: max(12px, env(safe-area-inset-top)); right: max(12px, env(safe-area-inset-right)); z-index: 999999;
                    background: linear-gradient(145deg, rgba(15,23,42,0.95) 0%, rgba(30,41,59,0.95) 100%);
                    backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
                    color: #e2e8f0; border-radius: 16px; padding: 0;
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
                    font-size: 13px; width: 380px; max-width: calc(100vw - 24px);
                    max-height: calc(100vh - 24px);
                    max-height: min(680px, calc(100dvh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom)));
                    display: flex; flex-direction: column; box-sizing: border-box;
                    box-shadow: 0 8px 32px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.06);
                    user-select: none; animation: avFadeIn 0.4s ease;
                    overflow: hidden;
                }
                #autovisor-panel.collapsed { width: auto; min-width: 0; }
                #autovisor-panel *, #autovisor-panel *::before, #autovisor-panel *::after { box-sizing: border-box; }
                #autovisor-panel .av-header {
                    display: flex; align-items: center; justify-content: space-between; flex-shrink: 0;
                    padding: 10px 16px; cursor: move;
                    background: linear-gradient(135deg, rgba(96,165,250,0.12), rgba(139,92,246,0.08));
                    border-bottom: 1px solid rgba(255,255,255,0.06);
                }
                #autovisor-panel.collapsed .av-header { border-bottom: none; padding: 10px 14px; }
                #autovisor-panel .av-title-wrap { display:flex; align-items:center; gap:8px; }
                #autovisor-panel .av-title {
                    font-weight: 700; font-size: 14px;
                    background: linear-gradient(135deg, #60a5fa, #a78bfa);
                    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
                    background-clip: text;
                }
                #autovisor-panel .av-ver {
                    font-size: 10px; color: #64748b; background: rgba(100,116,139,0.15);
                    padding: 1px 6px; border-radius: 4px; font-weight: 500;
                }
                #autovisor-panel .av-body {
                    padding: 4px 0; min-height: 0; overflow-y: auto; overflow-x: hidden;
                    overscroll-behavior: contain; scrollbar-width: thin;
                    scrollbar-color: #475569 transparent;
                }
                #autovisor-panel.collapsed .av-body { display: none; }
                #autovisor-panel.collapsed .av-status-bar { display: none; }
                #autovisor-panel .av-notice {
                    width:100%; min-width:0;
                    padding:10px 12px; border-radius:6px;
                    font-size: 12px; line-height: 1.6; position: relative;
                    border: 1px solid #344259;
                    background: #172438;
                }
                #autovisor-panel .av-notice-title {
                    display:flex; flex-direction:row; align-items:center; justify-content:space-between; width:100%; min-width:0; gap:12px; margin:0 0 2px;
                }
                #autovisor-panel .av-notice-heading {
                    min-width:0; color:#e2e8f0; font-weight:600; font-size:12px; overflow-wrap:anywhere;
                }
                #autovisor-panel .av-notice-controls { display:flex; flex-direction:row; align-items:center; justify-content:flex-end; gap:8px; width:auto; max-width:100%; margin:0 0 0 auto; flex:0 0 auto; }
                #autovisor-panel .av-notice button { font:inherit; color:#a5b4cb; background:none; border:0; border-radius:4px; padding:2px 0; min-height:26px; cursor:pointer; }
                #autovisor-panel .av-notice button:hover { color:#e2e8f0; }
                #autovisor-panel .av-notice button:disabled { cursor:wait; opacity:.6; }
                #autovisor-panel .av-notice button.av-notice-close {
                    min-width:26px; font-size:18px; line-height:1;
                }
                #autovisor-panel .av-notice-body { color:#a5b4cb; font-size:12px; overflow-wrap:anywhere; word-break:break-word; }
                #autovisor-panel .av-notice-body p { margin: 4px 0; }
                #autovisor-panel .av-notice [data-notice-status]:empty { display:none; }
            #autovisor-panel .av-notice-retry { display:flex; align-items:center; justify-content:space-between; gap:8px; color:#a5b4cb; }
                #autovisor-panel .av-notice :is(button,a,input):focus-visible { outline:2px solid #93c5fd; outline-offset:3px; }
                #autovisor-panel .av-notice-body .av-notice-images { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:8px; margin-top:6px; }
                #autovisor-panel .av-notice-body .av-notice-image-link { display:block; min-width:0; max-width:100%; border-radius:6px; }
                #autovisor-panel .av-notice-body .av-notice-images img { display:block; width:auto; height:auto; max-width:100%; max-height:144px; object-fit:contain; border-radius:6px; border:1px solid rgba(148,163,184,0.22); background:#fff; cursor:zoom-in; }
                #autovisor-panel .av-notice-image-hint { text-align:center; margin-top:4px; color:#94a3b8; font-size:11px; }
                #autovisor-panel .av-notice-body .av-notice-image-fallback { color:#64748b; font-size:10px; margin-top:4px; }

                #autovisor-panel .av-section {
                    padding: 6px 16px;
                }
                #autovisor-panel .av-section-title {
                    font-size: 11px; color: #94a3b8; text-transform: uppercase;
                    letter-spacing: 1px; margin-bottom: 6px; font-weight: 600;
                }
                #autovisor-panel .av-row {
                    display: flex; flex-direction:row; align-items: center; justify-content: space-between;
                    width:100%; padding: 4px 0; margin:0; gap:8px; min-width:0;
                }
                #autovisor-panel .av-automation-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:2px 14px; }
                #autovisor-panel .av-ai-settings { border-top:1px solid rgba(255,255,255,0.06); margin-top:4px; }
                #autovisor-panel .av-ai-settings summary { cursor:pointer; padding:7px 0; color:#cbd5e1; font-size:12px; font-weight:600; }
                #autovisor-panel .av-ai-settings .av-row { display:grid; grid-template-columns:74px minmax(0,1fr); }
                #autovisor-panel .av-verification-entry { display:flex; flex-direction:row; align-items:center; gap:6px; width:100%; min-width:0; }
                #autovisor-panel .av-verification-entry > .av-ai-input { flex:1 1 0; width:0; }
                #autovisor-panel .av-verification-entry > .av-btn { flex:0 0 auto; margin:0; }
                #autovisor-panel .av-ai-input { width:100%; min-width:0; min-height:30px; border:1px solid #475569; border-radius:6px; padding:5px 7px; color:#e2e8f0; background:#172235; font:inherit; font-size:12px; user-select:text; }
                #autovisor-panel select.av-ai-input { color-scheme:dark; }
                #autovisor-panel select.av-ai-input option { color:#e2e8f0; background:#172235; }
                #autovisor-panel .av-ai-settings [hidden] { display:none; }
                #autovisor-panel .av-ai-help { color:#cbd5e1; font-size:11px; line-height:1.5; overflow-wrap:anywhere; margin:4px 0; }
                #autovisor-panel .av-ai-settings .av-btn { margin-top:4px; min-height:30px; }
                #autovisor-panel .av-ai-settings :is(summary,input,select,button,a):focus-visible { outline:2px solid #93c5fd; outline-offset:2px; }
                #autovisor-panel .av-ai-settings .av-btn:disabled { cursor:wait; opacity:0.65; transform:none; }
                #autovisor-panel .av-study-actions { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
                #autovisor-panel .av-study-qr { display:block; width:112px; margin:8px auto; color:#bfdbfe; text-align:center; font-size:11px; }
                #autovisor-panel .av-study-qr img { display:block; width:112px; height:112px; object-fit:contain; border-radius:6px; background:#fff; margin-bottom:4px; }
                #autovisor-panel .av-ai-input[aria-invalid="true"] { border-color:#fca5a5; }
                #autovisor-panel .av-label {
                    color: #94a3b8; font-size: 12px; display:flex; align-items:center; gap:6px;
                }
                #autovisor-panel .av-value {
                    color: #e2e8f0; font-weight: 600; font-size: 13px;
                }
                #autovisor-panel .av-btn {
                    background: rgba(96,165,250,0.1); border: 1px solid rgba(96,165,250,0.2);
                    color: #60a5fa; border-radius: 8px; padding: 4px 10px; min-height:28px; flex-shrink:0; white-space:nowrap;
                    cursor: pointer; font-size: 11px; transition: all 0.2s; font-weight: 500;
                }
                #autovisor-panel .av-btn:hover {
                    background: rgba(96,165,250,0.2); border-color: rgba(96,165,250,0.4);
                    transform: translateY(-1px);
                }
                #autovisor-panel .av-btn:active { transform: translateY(0); }
                #autovisor-panel .av-btn.av-on {
                    background: rgba(34,197,94,0.12); border-color: rgba(34,197,94,0.3); color: #4ade80;
                }
                #autovisor-panel .av-btn.av-off {
                    background: rgba(239,68,68,0.08); border-color: rgba(239,68,68,0.2); color: #f87171;
                }
                #autovisor-panel .av-toggle-btn {
                    cursor: pointer; color: #94a3b8; font-size: 14px; line-height: 1; border:0; background:transparent; flex-shrink:0;
                    width: 28px; height: 28px; display:flex; align-items:center; justify-content:center;
                    border-radius: 8px; transition: all 0.2s;
                }
                #autovisor-panel .av-toggle-btn:hover { background: rgba(255,255,255,0.06); color: #94a3b8; }
                #autovisor-panel .av-speed-ctrl {
                    display: flex; align-items: center; gap: 4px;
                    background: rgba(255,255,255,0.04); border-radius: 8px; padding: 2px;
                }
                #autovisor-panel .av-speed-ctrl .av-btn {
                    padding: 3px 10px; font-size: 14px; font-weight: 700;
                    border: none; border-radius: 6px;
                }
                #autovisor-panel .av-speed-val {
                    min-width: 38px; text-align: center; font-weight: 700;
                    font-size: 13px; color: #60a5fa; font-variant-numeric:tabular-nums;
                }
                #autovisor-panel .av-divider {
                    height: 1px; background: rgba(255,255,255,0.05); margin: 2px 16px;
                }
                #autovisor-panel .av-status-bar {
                    padding: 8px 16px; border-top: 1px solid rgba(255,255,255,0.05);
                    display: flex; align-items: center; gap: 8px; flex-shrink:0;
                }
                #autovisor-panel .av-status-dot {
                    width: 7px; height: 7px; flex-shrink:0; border-radius: 50%; background: #4ade80;
                    box-shadow: 0 0 8px rgba(74,222,128,0.5);
                    animation: avPulse 2s infinite;
                }
                #autovisor-panel .av-status-text {
                    font-size: 12px; color: #94a3b8; flex: 1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
                }
                #autovisor-panel .av-progress-text {
                    font-size: 11px; color: #60a5fa; font-weight: 600; flex-shrink:0; font-variant-numeric:tabular-nums;
                }
                #autovisor-panel button:focus-visible, #autovisor-panel a:focus-visible { outline:2px solid #60a5fa; outline-offset:2px; }
                @media (max-width: 399px) {
                    #autovisor-panel .av-automation-grid { grid-template-columns:minmax(0, 1fr); }
                }
            </style>
            <div class="av-header" id="av-drag-handle">
                <div class="av-title-wrap">
                    <span class="av-brand-mark" aria-hidden="true">智</span>
                    <div><div class="av-title">智慧树助手 <span class="av-ver">v1.7.8</span></div><div class="av-context" id="av-context-label">等待进入课程</div></div>
                </div>
                <div class="av-header-qq">
                    <span class="av-header-qq-label">QQ群聊</span>
                    <a id="av-qq-link" href="${SUPPORT_QQ_INVITE}" target="_blank" rel="noopener noreferrer" title="点击群号打开 QQ 官方加群页" aria-label="加入QQ群 ${SUPPORT_QQ_GROUP}">${SUPPORT_QQ_GROUP}</a>
                    <button type="button" id="av-qq-copy" aria-label="复制QQ群号">复制</button>
                    <span class="av-qq-feedback" id="av-qq-feedback" role="status"></span>
                </div>
                <button type="button" class="av-toggle-btn" id="av-collapse" title="收起为悬浮球，任务继续运行" aria-label="收起为悬浮球" aria-controls="av-workspace">−</button>
            </div>
            <div class="av-tabs" role="tablist" aria-label="助手功能">
                <button type="button" id="av-tab-study" role="tab" aria-selected="true" aria-controls="av-study-pane" tabindex="0">视频学习</button>
                <button type="button" id="av-tab-exam" role="tab" aria-selected="false" aria-controls="av-exam-panel" tabindex="-1">自动答题</button>
            </div>
            <div class="av-skip-control">
                <label for="av-skip-answer"><input type="checkbox" id="av-skip-answer" aria-describedby="av-skip-help">跳过答题</label>
                <span id="av-skip-help">自动切课时略过作业/测试章节；随堂弹题按原设置处理。</span>
            </div>
            <div id="av-workspace">
            <section id="av-study-pane" role="tabpanel" aria-labelledby="av-tab-study" tabindex="0">
            <div class="av-body" id="av-panel-body">
                <div id="av-notice-area"></div>
                <div class="av-section av-playback-section">
                    <div class="av-section-title">播放设置</div>
                    <div class="av-row">
                        <span class="av-label">播放倍速</span>
                        <div class="av-speed-ctrl">
                            <button class="av-btn" id="av-speed-down" type="button" aria-label="降低播放倍速">−</button>
                            <span class="av-speed-val" id="av-speed-val">${config.playbackSpeed}x</span>
                            <button class="av-btn" id="av-speed-up" type="button" aria-label="提高播放倍速">+</button>
                        </div>
                    </div>
                    <div class="av-row">
                        <span class="av-label">静音</span>
                        <button class="av-btn ${config.soundOff ? 'av-on' : 'av-off'}" id="av-mute-btn" type="button">${config.soundOff ? '已静音' : '有声音'}</button>
                    </div>
                </div>
                <div class="av-divider"></div>
                <div class="av-section av-automation-section">
                    <div class="av-section-title">自动学习</div>
                    <div class="av-automation-grid">
                    <div class="av-row">
                        <span class="av-label">自动播放</span>
                        <button class="av-btn ${config.autoPlay ? 'av-on' : 'av-off'}" id="av-autoplay-btn" type="button">${config.autoPlay ? '已开启' : '已关闭'}</button>
                    </div>
                    <div class="av-row">
                        <span class="av-label">自动下一集</span>
                        <button class="av-btn ${config.autoNext ? 'av-on' : 'av-off'}" id="av-autonext-btn" type="button">${config.autoNext ? '已开启' : '已关闭'}</button>
                    </div>
                    <div class="av-row">
                        <span class="av-label">随堂题作答</span>
                        <button class="av-btn ${config.autoAnswer ? 'av-on' : 'av-off'}" id="av-autoanswer-btn" type="button">${config.autoAnswer ? '已开启' : '已关闭'}</button>
                    </div>
                    </div>
                </div>
            </div>
            </section>
            </div>
                <div class="av-status-bar">
                    <div class="av-status-dot"></div>
                    <span class="av-status-text" id="av-status" role="status" aria-live="polite">等待课程就绪</span>
                    <span class="av-progress-text" id="av-progress">--</span>
                    <button type="button" class="av-update-check" data-script-panel-update-check="945b8ed56c77cb1e0b439cdd" aria-label="检查脚本更新" title="检查后台已同步的新版本">检查更新</button>
                </div>
        `;
        document.body.appendChild(panel);
        createStudyAiSettings(panel);

        panelStatusEl = $('#av-status');
        panelProgressEl = $('#av-progress');

        initializeUnifiedPanel(panel);

        // 倍速控制
        $('#av-speed-down').addEventListener('click', () => {
            config.playbackSpeed = Math.max(0.5, +(config.playbackSpeed - 0.25).toFixed(2));
            saveConfig(config);
            setSpeed();
            syncPolymasRuntimeConfig();
            $('#av-speed-val').textContent = config.playbackSpeed + 'x';
        });
        $('#av-speed-up').addEventListener('click', () => {
            config.playbackSpeed = Math.min(1.8, +(config.playbackSpeed + 0.25).toFixed(2));
            saveConfig(config);
            setSpeed();
            syncPolymasRuntimeConfig();
            $('#av-speed-val').textContent = config.playbackSpeed + 'x';
        });

        // 静音切换
        $('#av-mute-btn').addEventListener('click', () => {
            config.soundOff = !config.soundOff;
            saveConfig(config);
            const video = getLearningMedia();
            if (video) {
                video.volume = config.soundOff ? 0 : 0.5;
                const volumeBox = $('.volumeBox');
                if (volumeBox) {
                    if (config.soundOff) volumeBox.classList.add('volumeNone');
                    else volumeBox.classList.remove('volumeNone');
                }
            }
            const muteBtn = $('#av-mute-btn');
            muteBtn.textContent = config.soundOff ? '已静音' : '有声音';
            muteBtn.className = 'av-btn ' + (config.soundOff ? 'av-on' : 'av-off');
            syncPolymasRuntimeConfig();
        });

        // 开关切换
        function toggleBtn(key, btnId) {
            $(btnId).addEventListener('click', () => {
                config[key] = !config[key];
                saveConfig(config);
                const btn = $(btnId);
                btn.textContent = config[key] ? '已开启' : '已关闭';
                btn.className = 'av-btn ' + (config[key] ? 'av-on' : 'av-off');
                if (key === 'autoPlay') {
                    if (!config.autoPlay) cancelPendingPlaybackAttempts();
                    else { const media = getLearningMedia(); if (media) playbackAttemptStates.delete(media); }
                }
                syncPolymasRuntimeConfig();
            });
        }
        toggleBtn('autoPlay', '#av-autoplay-btn');
        toggleBtn('autoNext', '#av-autonext-btn');
        toggleBtn('autoAnswer', '#av-autoanswer-btn');

        createExamPanel();
        refreshSkipAnswerUI();
        syncRuntimePanels(getRuntimePageMode());
    }

    // 这里只读取公开套餐；邮箱验证、报价和支付继续由 HTTPS 赞赏页处理。
    const mountZhihuishuCommerce = (() => {
        const installations = new WeakMap();
        const maxAgeMs = 60000;
        let cached = null;
        let pending = null;

        function endpoints() {
            const shop = new URL('/index.php', SHOP_BASE);
            if (shop.protocol !== 'https:' || shop.username || shop.password) throw new Error('赞赏地址无效');
            shop.searchParams.set('r', 'shop');
            shop.searchParams.set('kind', 'question_bank');
            const products = new URL('/index.php', SHOP_BASE);
            products.searchParams.set('r', 'api/shop/products');
            return { shop: shop.href, products: products.href };
        }

        function safeInteger(value, minimum, maximum) {
            if (typeof value === 'string' && !/^\d+$/.test(value)) return null;
            if (typeof value !== 'string' && typeof value !== 'number') return null;
            const number = Number(value);
            return Number.isSafeInteger(number) && number >= minimum && number <= maximum ? number : null;
        }

        function readProducts(raw) {
            if (raw?.code !== 1 || !Array.isArray(raw.data?.items) || raw.data.items.length > 1000) throw new Error('套餐响应无效');
            const items = [], seen = new Set();
            for (const row of raw.data.items) {
                // 无法从公开数字 script_id 确认适用范围，只展示通用题库积分。
                if (!row || row.kind !== 'question_bank' || row.script_id != null) continue;
                const id = safeInteger(row.id, 1, 2147483647);
                const price = safeInteger(row.price_cents, 1, 100000000);
                const credits = safeInteger(row.credits, 1, 1000000000);
                const bonus = safeInteger(row.bonus_credits ?? 0, 0, 1000000000);
                const days = safeInteger(row.duration_days, 0, 36500);
                const devices = safeInteger(row.device_limit, 0, 10000);
                if ([id, price, credits, bonus, days, devices].some(value => value === null) || bonus >= credits || seen.has(id)) continue;
                if (row.base_credits !== undefined && safeInteger(row.base_credits, 1, 1000000000) !== credits - bonus) continue;
                seen.add(id);
                items.push(Object.freeze({ id, price, credits, bonus, days, devices,
                    name: typeof row.name === 'string' ? row.name.trim().slice(0, 80) : '',
                    trial: row.purchase_limit_key === 'trial_credits',
                    limited: typeof row.purchase_limit_key === 'string' && Boolean(row.purchase_limit_key) }));
            }
            items.sort((a, b) => a.price - b.price || a.credits - b.credits || a.id - b.id);
            const custom = raw.data.custom_credits;
            const minimum = safeInteger(custom?.min_credits, 1, 1000000000);
            const maximum = safeInteger(custom?.max_credits, 1, 1000000000);
            return Object.freeze({ items: Object.freeze(items), paymentEnabled: raw.data.payment_enabled === true,
                custom: custom?.enabled === true && minimum !== null && maximum !== null && minimum <= maximum ?
                    Object.freeze({ minimum, maximum }) : null });
        }

        function getProducts(url, force) {
            const age = cached ? Date.now() - cached.at : -1;
            if (!force && cached && age >= 0 && age < maxAgeMs) return Promise.resolve(cached.value);
            if (pending) return pending;
            const request = new Promise((resolve, reject) => {
                let settled = false, handle = null;
                const finish = (error, value) => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(watchdog);
                    if (error) reject(error);
                    else { cached = { at: Date.now(), value }; resolve(value); }
                };
                const watchdog = setTimeout(() => {
                    finish(new Error('套餐读取超时'));
                    try { handle?.abort?.(); } catch (_) { }
                }, 14000);
                try {
                    if (typeof GM_xmlhttpRequest !== 'function') throw new Error('跨域请求不可用');
                    handle = GM_xmlhttpRequest({
                        method: 'GET', url, anonymous: true, timeout: 12000, headers: { Accept: 'application/json' },
                        onload(response) {
                            try {
                                if (Number(response.status) !== 200 || typeof response.responseText !== 'string' || response.responseText.length > 1048576) throw new Error('套餐读取失败');
                                if (response.finalUrl && new URL(response.finalUrl).href !== url) throw new Error('套餐来源不符');
                                finish(null, readProducts(JSON.parse(response.responseText)));
                            } catch (error) { finish(error); }
                        },
                        onerror: () => finish(new Error('套餐网络错误')),
                        ontimeout: () => finish(new Error('套餐读取超时')),
                        onabort: () => finish(new Error('套餐请求已取消'))
                    });
                } catch (error) { finish(error); }
            });
            pending = request;
            request.then(() => { if (pending === request) pending = null; }, () => { if (pending === request) pending = null; });
            return request;
        }

        return function mountZhihuishuCommerce(container) {
            if (!container) return { refresh: () => Promise.resolve(false), dispose() { } };
            const installed = installations.get(container);
            if (installed) return installed;
            const doc = container.ownerDocument;
            const root = doc.createElement('div');
            root.className = 'av-commerce';
            let urls;
            try { urls = endpoints(); }
            catch (_) { root.textContent = '赞赏入口暂不可用。'; container.appendChild(root); return { refresh: () => Promise.resolve(false), dispose: () => root.remove() }; }
            if (!doc.getElementById('av-commerce-style')) {
                const style = doc.createElement('style');
                style.id = 'av-commerce-style';
                style.textContent = `
                    .av-commerce{margin-top:10px;padding-top:10px;border-top:1px solid #344259;color:#cbd5e1;font-size:12px;line-height:1.6;overflow-wrap:anywhere}
                    .av-commerce .av-commerce-link{display:flex;align-items:center;justify-content:center;min-height:42px;width:100%;padding:8px 12px;border:1px solid #4d7fbd;border-radius:6px;background:#203550;color:#bfdbfe;font-size:13px;font-weight:600;text-decoration:none}
                    .av-commerce .av-commerce-header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:10px 0 2px}
                    .av-commerce .av-commerce-header h4{margin:0;color:#a5b4cb;font-size:12px;font-weight:500}
                    .av-commerce .av-commerce-status,.av-commerce .av-commerce-help{margin:5px 0 0;color:#a5b4cb;font-size:11px;line-height:1.6}
                    .av-commerce .av-commerce-status:empty,.av-commerce .av-commerce-help:empty{display:none}
                    .av-commerce ul{list-style:none;padding:0;margin:0}
                    .av-commerce li{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;padding:4px 0;font-variant-numeric:tabular-nums}
                    .av-commerce .av-plan-price{min-width:48px;color:#e2e8f0;font-weight:500}
                    .av-commerce .av-plan-credits{color:#cbd5e1}
                    .av-commerce .av-plan-note{color:#a5b4cb;font-size:11px}
                    .av-commerce .av-plan-limits{flex-basis:100%;color:#a5b4cb;font-size:11px}
                    .av-commerce button{font:inherit;color:#93c5fd;background:none;border:0;border-radius:4px;padding:3px 0;min-height:28px;cursor:pointer}
                    .av-commerce button:disabled{cursor:wait;opacity:.6}
                    .av-commerce :is(a,button):focus-visible{outline:2px solid #93c5fd;outline-offset:3px}
                `;
                (doc.head || doc.documentElement).appendChild(style);
            }
            const link = doc.createElement('a');
            link.className = 'av-commerce-link';
            link.href = urls.shop; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.referrerPolicy = 'no-referrer';
            link.textContent = '🎁 去赞赏，领积分';
            link.setAttribute('aria-label', '去赞赏，领积分（在新标签页打开）');
            const status = doc.createElement('p');
            status.className = 'av-commerce-status';
            status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.setAttribute('aria-atomic', 'true');
            status.textContent = '';
            const content = doc.createElement('div');
            const refreshButton = doc.createElement('button');
            refreshButton.type = 'button'; refreshButton.textContent = '刷新';
            refreshButton.setAttribute('aria-label', '刷新积分套餐');
            const header = doc.createElement('div');
            header.className = 'av-commerce-header';
            const heading = doc.createElement('h4');
            heading.textContent = '打赏阶梯';
            header.append(heading, refreshButton);
            const help = doc.createElement('p');
            help.className = 'av-commerce-help';
            root.append(link, header, status, content, help);
            container.appendChild(root);
            let disposed = false, currentLoad = null;
            const isCurrent = () => !disposed && root.isConnected && installations.get(container) === controller;
            async function refresh(force = false) {
                if (currentLoad) return currentLoad;
                if (!isCurrent()) return false;
                refreshButton.disabled = true;
                root.setAttribute('aria-busy', 'true');
                status.textContent = '正在读取套餐…';
                currentLoad = (async () => {
                    try {
                        const result = await getProducts(urls.products, force);
                        if (!isCurrent()) return false;
                        content.replaceChildren();
                        if (result.items.length) {
                            const list = doc.createElement('ul');
                            for (const item of result.items.slice(0, 8)) {
                                const row = doc.createElement('li');
                                const amount = (item.price / 100).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
                                const price = doc.createElement('span');
                                price.className = 'av-plan-price';
                                price.textContent = `¥${amount}`;
                                const credits = doc.createElement('span');
                                credits.className = 'av-plan-credits';
                                credits.textContent = `${item.credits} 积分`;
                                row.append(price, credits);
                                const notes = [item.bonus ? `赠${item.bonus}` : '', item.trial ? '体验' : item.limited ? '限购' : ''].filter(Boolean);
                                if (notes.length) {
                                    const note = doc.createElement('span');
                                    note.className = 'av-plan-note';
                                    note.textContent = `（${notes.join(' · ')}）`;
                                    row.appendChild(note);
                                }
                                const restrictions = [item.days ? `${item.days}天有效` : '', item.devices ? `限${item.devices}台设备` : ''].filter(Boolean);
                                if (restrictions.length) {
                                    const limits = doc.createElement('span');
                                    limits.className = 'av-plan-limits';
                                    limits.textContent = restrictions.join(' · ');
                                    row.appendChild(limits);
                                }
                                list.appendChild(row);
                            }
                            content.appendChild(list);
                        }
                        help.textContent = [result.custom ? `自选 ${result.custom.minimum}～${result.custom.maximum} 基础积分` : '',
                            result.items.some(item => item.trial) ? '体验限领规则以赞赏页为准' : '',
                            result.items.length > 8 ? '更多套餐见赞赏页' : ''].filter(Boolean).join('；');
                        status.textContent = !result.paymentEnabled ? '赞赏暂不可用，请稍后再试。' :
                            !result.items.length && !result.custom ? '暂无套餐，请到赞赏页查看。' : '';
                        return true;
                    } catch (_) {
                        if (isCurrent()) status.textContent = '暂未获取套餐，请重试或前往赞赏页查看。';
                        return false;
                    } finally {
                        if (isCurrent()) { refreshButton.disabled = false; root.setAttribute('aria-busy', 'false'); }
                    }
                })();
                try { return await currentLoad; }
                finally { currentLoad = null; }
            }
            const onRefresh = () => { void refresh(true); };
            refreshButton.addEventListener('click', onRefresh);
            const controller = { refresh, dispose() {
                if (disposed) return;
                disposed = true;
                refreshButton.removeEventListener('click', onRefresh);
                if (installations.get(container) === controller) installations.delete(container);
                if (container._avCommerce === controller) delete container._avCommerce;
                root.remove();
            } };
            installations.set(container, controller);
            container._avCommerce = controller;
            return controller;
        };
    })();

    function createStudyAiSettings(panel) {
        if (!panel || panel.querySelector('#av-ai-settings')) return;
        const body = panel.querySelector('#av-panel-body');
        if (!body) return;
        const settings = document.createElement('details');
        settings.id = 'av-ai-settings';
        settings.className = 'av-section av-ai-settings';
        settings.innerHTML = `
            <summary>随堂答题设置</summary>
            <div class="av-row"><label class="av-label" for="av-study-answer-mode">答题来源</label><select class="av-ai-input" id="av-study-answer-mode" aria-describedby="av-study-mode-help"><option value="ai">AI 答题</option><option value="free">免费题库</option><option value="paid">付费题库</option></select></div>
            <p class="av-ai-help av-settings-intro" id="av-study-mode-help">用于视频中的随堂题；与自动答题分别选择来源。</p>
            <div id="av-study-area-ai">
            ${aiUnlockControlsMarkup('av')}
            <p class="av-ai-help av-settings-intro" id="av-ai-help">模型配置与自动答题共用，保存后生效。</p>
            <div class="av-row"><label class="av-label" for="av-ai-provider">AI 来源</label><select class="av-ai-input" id="av-ai-provider" aria-describedby="av-ai-help av-ai-hint"></select></div>
            <div class="av-row"><label class="av-label" for="av-ai-key">API Key</label><div class="av-key-controls"><input class="av-ai-input" id="av-ai-key" type="password" required autocomplete="off" aria-describedby="av-ai-help av-ai-msg"><button class="av-btn" id="av-ai-paste-key" type="button">粘贴 Key</button></div></div>
            <div class="av-row" id="av-ai-url-row" hidden><label class="av-label" for="av-ai-url">接口地址</label><input class="av-ai-input" id="av-ai-url" type="url" placeholder="https://…/v1" autocomplete="off" spellcheck="false" aria-describedby="av-ai-hint av-ai-msg"></div>
            <div class="av-row av-model-picker"><label class="av-label" for="av-ai-model-list">可用模型</label><select class="av-ai-input" id="av-ai-model-list" aria-describedby="av-ai-model-status"></select><button class="av-btn" id="av-ai-fetch-models" type="button">获取模型</button></div>
            <p class="av-model-status" id="av-ai-model-status" role="status" aria-live="polite"></p>
            <details class="av-advanced-settings" id="av-ai-model-manual">
            <summary>高级模型设置</summary>
            <div class="av-row"><label class="av-label" for="av-ai-model-search">筛选列表</label><input class="av-ai-input" id="av-ai-model-search" type="search" placeholder="名称或 ID" autocomplete="off" spellcheck="false"></div>
            <div class="av-row" id="av-ai-model-row"><label class="av-label" for="av-ai-model">模型 ID</label><input class="av-ai-input" id="av-ai-model" type="text" placeholder="也可手动填写模型 ID" autocomplete="off" spellcheck="false" aria-describedby="av-ai-hint av-ai-msg"></div>
            <div class="av-model-info" id="av-ai-model-current"><strong id="av-ai-model-name">未选择</strong><span id="av-ai-model-id"></span><span id="av-ai-model-capability"></span></div>
            <div class="av-row"><button class="av-btn" id="av-ai-check-vision" type="button">检测图片能力</button><span class="av-model-status" id="av-ai-vision-status" role="status" aria-live="polite"></span></div>
            <p class="av-model-status" id="av-ai-hint"></p>
            </details>
            <div class="av-settings-actions"><button class="av-btn" id="av-ai-save" type="button">保存 AI 配置</button><p class="av-model-status" id="av-ai-msg" role="status" aria-live="polite" aria-atomic="true"></p></div>
            </div>
            <div id="av-study-area-free" data-free-answer-verification hidden>
            <div data-free-answer-inputs>
            <a class="av-study-qr" data-free-answer-qr-link target="_blank" rel="noopener noreferrer"><img id="av-study-verify-qr" data-free-answer-qr alt="扫码获取免费题库验证码" loading="lazy">打开二维码原图</a>
            <p class="av-ai-help" data-free-answer-qr-hint role="status"></p>
            <p class="av-ai-help" id="av-study-verify-help">扫码获取验证码；到期后可重新验证。</p>
            <div class="av-row"><label class="av-label" for="av-study-verify-code">验证码</label><div class="av-verification-entry"><input class="av-ai-input" id="av-study-verify-code" data-free-answer-code type="text" inputmode="numeric" maxlength="4" autocomplete="one-time-code" aria-describedby="av-study-verify-help av-study-verify-status av-study-verify-msg"><button class="av-btn" id="av-study-verify-btn" data-free-answer-verify-button type="button">验证</button></div></div>
            </div>
            <p class="av-ai-help" id="av-study-verify-status" data-free-answer-status role="status" aria-live="polite" aria-atomic="true"></p>
            <p class="av-ai-help" id="av-study-verify-msg" role="status" aria-live="polite" aria-atomic="true"></p>
            </div>
            <div id="av-study-area-paid" hidden>
            <p class="av-ai-help" id="av-study-paid-help">查询答案会按服务端规则消耗积分。期限与设备限制以套餐为准，刷新余额不会查询题目。</p>
            <div class="av-row"><label class="av-label" for="av-study-device-id">当前设备</label><input class="av-ai-input" id="av-study-device-id" type="text" readonly aria-describedby="av-study-paid-help"></div>
            <div class="av-row"><label class="av-label" for="av-study-paid-code">激活码</label><input class="av-ai-input" id="av-study-paid-code" type="text" placeholder="16 位大小写字母数字或旧版激活码" autocomplete="off" spellcheck="false" aria-describedby="av-study-paid-help av-study-paid-msg"></div>
            <div class="av-study-actions"><button class="av-btn" id="av-study-activate-btn" type="button">激活</button><button class="av-btn" id="av-study-credits-btn" type="button">刷新余额</button><span class="av-ai-help">剩余积分：<output id="av-study-credits" aria-label="剩余积分">--</output></span></div>
            <p class="av-ai-help" id="av-study-paid-msg" role="status" aria-live="polite" aria-atomic="true"></p>
            </div>`;
        body.appendChild(settings);
        const find = selector => settings.querySelector(selector);
        const commerce = mountZhihuishuCommerce(find('#av-study-area-paid'));
        mountCreditHistory(find('#av-study-area-paid'));
        const modeInput = find('#av-study-answer-mode');
        const verifyInput = find('#av-study-verify-code');
        const verifyButton = find('#av-study-verify-btn');
        const verifyMessage = find('#av-study-verify-msg');
        const paidInput = find('#av-study-paid-code');
        const activateButton = find('#av-study-activate-btn');
        const creditsButton = find('#av-study-credits-btn');
        const paidMessage = find('#av-study-paid-msg');
        let uiGeneration = 0;
        let verifyPending = false;
        let paidPending = false;
        let verifyExpiryTimer = null;
        settings._avVerifyDispose = () => { clearTimeout(verifyExpiryTimer); verifyExpiryTimer = null; };
        const isCurrentView = (generation, mode) => settings.isConnected && generation === uiGeneration && modeInput.value === mode;
        const showMessage = (element, text, error = false) => {
            element.textContent = text;
            element.style.color = error ? '#fca5a5' : '#86efac';
        };
        const refreshVerification = () => {
            clearTimeout(verifyExpiryTimer);
            if (!settings.isConnected || modeInput.value !== 'free') return;
            const validUntil = Number(getVerifyState()?.validUntil || 0);
            const valid = Boolean(isVerifyValid());
            find('#av-study-area-free').dataset.freeAnswerPending = String(verifyPending);
            refreshFreeAnswerVerificationUI();
            if (valid && freeAnswerVerificationRequired() && validUntil > 0) verifyExpiryTimer = setTimeout(refreshVerification, Math.min(Math.max(validUntil * 1000 - Date.now() + 50, 100), 2147483647));
        };
        const syncMode = () => {
            ['ai', 'free', 'paid'].forEach(mode => { find(`#av-study-area-${mode}`).hidden = modeInput.value !== mode; });
            if (modeInput.value === 'free') {
                refreshVerification();
                ensureFreeAnswerAccess().then(() => { if (settings.isConnected) refreshVerification(); });
            } else clearTimeout(verifyExpiryTimer);
            if (modeInput.value === 'paid') {
                find('#av-study-device-id').value = getDeviceId();
                void commerce.refresh();
            }
            keepPanelInViewport(panel);
        };
        modeInput.value = getStudyAnswerMode();
        modeInput.addEventListener('change', () => {
            uiGeneration++;
            setStudyAnswerMode(modeInput.value);
            verifyMessage.textContent = '';
            paidMessage.textContent = '';
            syncMode();
        });
        settings.addEventListener('toggle', () => { if (settings.open) syncMode(); });
        find('#av-study-verify-qr').addEventListener('error', event => { event.target.hidden = true; });
        mountAiModelControls(settings, 'av', {
            canSave: () => modeInput.value === 'ai',
            onSave: () => invalidateStudyExerciseAnswer(),
            onLayout: () => keepPanelInViewport(panel)
        });
        mountAiUnlock(settings);
        syncMode();
        verifyInput.addEventListener('input', () => verifyInput.removeAttribute('aria-invalid'));
        paidInput.addEventListener('input', () => paidInput.removeAttribute('aria-invalid'));
        verifyInput.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); verifyButton.click(); } });
        paidInput.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); activateButton.click(); } });
        verifyButton.addEventListener('click', async () => {
            if (verifyPending || modeInput.value !== 'free') return;
            const code = verifyInput.value.trim();
            if (!/^\d{4}$/.test(code)) {
                verifyInput.setAttribute('aria-invalid', 'true');
                showMessage(verifyMessage, '请输入4位验证码。', true);
                verifyInput.focus();
                return;
            }
            const generation = uiGeneration;
            verifyPending = true;
            find('#av-study-area-free').dataset.freeAnswerPending = 'true';
            verifyInput.disabled = verifyButton.disabled = true;
            verifyButton.textContent = '验证中…';
            find('#av-study-area-free').setAttribute('aria-busy', 'true');
            showMessage(verifyMessage, '正在验证，请稍候。');
            try {
                const result = await verifyCode(code);
                if (!isCurrentView(generation, 'free')) return;
                showMessage(verifyMessage, result?.msg || '验证失败，请重试。', !result?.ok);
                if (result?.ok) {
                    verifyInput.value = '';
                    invalidateStudyExerciseAnswer();
                } else verifyInput.setAttribute('aria-invalid', 'true');
            } catch (_) {
                if (isCurrentView(generation, 'free')) showMessage(verifyMessage, '验证请求失败，请重试。', true);
            } finally {
                verifyPending = false;
                find('#av-study-area-free').dataset.freeAnswerPending = 'false';
                verifyInput.disabled = verifyButton.disabled = false;
                verifyButton.textContent = '验证';
                find('#av-study-area-free').removeAttribute('aria-busy');
                refreshVerification();
            }
        });
        const runPaidAction = async activate => {
            if (paidPending || modeInput.value !== 'paid') return;
            const code = paidInput.value.trim();
            if (activate && !code) {
                paidInput.setAttribute('aria-invalid', 'true');
                showMessage(paidMessage, '请输入激活码。', true);
                paidInput.focus();
                return;
            }
            const generation = uiGeneration;
            paidPending = true;
            paidInput.disabled = activateButton.disabled = creditsButton.disabled = true;
            find('#av-study-area-paid').setAttribute('aria-busy', 'true');
            showMessage(paidMessage, activate ? '正在激活，请稍候。' : '正在刷新余额，请稍候。');
            try {
                if (activate) {
                    const result = await activateCode(code);
                    if (!isCurrentView(generation, 'paid')) return;
                    showMessage(paidMessage, result?.msg || (result?.ok ? '激活成功，正在刷新余额。' : '激活失败，请重试。'), !result?.ok);
                    if (!result?.ok) { paidInput.setAttribute('aria-invalid', 'true'); return; }
                    paidInput.value = '';
                    invalidateStudyExerciseAnswer();
                    refreshOpenCreditHistories();
                }
                const credits = await queryCredits();
                if (!isCurrentView(generation, 'paid')) return;
                if (!credits.ok) {
                    showMessage(paidMessage, activate ? `激活成功，${credits.msg}` : credits.msg, true);
                    return;
                }
                updateCreditsDisplay(credits.credits);
                showMessage(paidMessage, activate ? '激活成功，余额已刷新。' : '余额已刷新。');
            } catch (_) {
                if (isCurrentView(generation, 'paid')) showMessage(paidMessage, '请求失败，请重试。', true);
            } finally {
                paidPending = false;
                paidInput.disabled = activateButton.disabled = creditsButton.disabled = false;
                find('#av-study-area-paid').removeAttribute('aria-busy');
            }
        };
        activateButton.addEventListener('click', () => runPaidAction(true));
        creditsButton.addEventListener('click', () => runPaidAction(false));
    }

    // 面板与悬浮球共用一份开闭/位置状态，切换标签和收起不影响任务。
    const savedPanelUi = GM_getValue('av_panel_ui', {});
    const panelUi = savedPanelUi && typeof savedPanelUi === 'object' ? savedPanelUi : {};

    function savePanelUi() { GM_setValue('av_panel_ui', panelUi); }

    function restorePanelPosition(element, position) {
        if (!position || !Number.isFinite(position.left) || !Number.isFinite(position.top)) return;
        element.style.left = position.left + 'px';
        element.style.top = position.top + 'px';
        element.style.right = 'auto';
        element.style.bottom = 'auto';
    }

    function rememberPanelPosition(element, key) {
        const rect = element.getBoundingClientRect();
        panelUi[key] = { left: rect.left, top: rect.top };
        savePanelUi();
    }

    function setPanelMinimized(minimized, moveFocus = true) {
        const panel = $('#autovisor-panel'), ball = $('#av-floating-ball');
        if (!panel || !ball) return;
        panelUi.minimized = Boolean(minimized);
        panel.hidden = panelUi.minimized;
        ball.hidden = !panelUi.minimized;
        ball.setAttribute('aria-expanded', String(!panelUi.minimized));
        const visible = panelUi.minimized ? ball : panel;
        keepPanelInViewport(visible);
        if (moveFocus) (panelUi.minimized ? ball : panel.querySelector('[role="tab"][aria-selected="true"]')).focus({ preventScroll: true });
        savePanelUi();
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
        const paidArea = panel.querySelector(study ? '#av-study-area-paid' : '#ae-area-paid');
        if ((study ? getStudyAnswerMode() : examMode) === 'paid') void paidArea?._avCommerce?.refresh();
        if (!panel.hidden) keepPanelInViewport(panel);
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
            button.textContent = config.autoAnswer ? '已开启' : '已关闭';
            button.className = 'av-btn ' + (config.autoAnswer ? 'av-on' : 'av-off');
        }
        if (config.skipAnswer) updateExamAutomationStatus('已开启跳过答题章节。目录可定位时自动进入后续学习资源；无课程目录时保留本页，请手动返回课程。');
        refreshExamAnswerAction();
    }

    function initializeUnifiedPanel(panel) {
        panel.setAttribute('role', 'region');
        panel.setAttribute('aria-label', '智慧树助手');
        const controller = new AbortController();
        let disposed = false;
        panel._avController = controller;
        const style = document.createElement('style');
        style.textContent = `
            #autovisor-panel { --av-panel-inset:16px; width:400px; min-width:0; height:auto; min-height:0; margin:0; align-items:stretch; justify-content:flex-start; text-align:left; line-height:1.5; white-space:normal; background:#111c2e; border:1px solid #344259; border-radius:14px; backdrop-filter:none; -webkit-backdrop-filter:none; box-shadow:0 12px 36px #02061740; animation:none; color-scheme:dark; }
            #autovisor-panel[hidden], #autovisor-panel [hidden], #av-floating-ball[hidden] { display:none !important; }
            #autovisor-panel .av-header { display:grid; grid-template-columns:minmax(0,1fr) auto auto; gap:8px; padding:12px var(--av-panel-inset); border:0; background:none; touch-action:none; }
            #autovisor-panel .av-title-wrap { min-width:0; }
            #autovisor-panel .av-brand-mark { display:grid; place-items:center; width:34px; height:34px; flex-shrink:0; background:#2563eb; color:#fff; border-radius:10px; font-size:16px; font-weight:700; }
            #autovisor-panel .av-title { background:none; -webkit-text-fill-color:currentColor; color:#f1f5f9; font-size:14px; line-height:21px; }
            #autovisor-panel .av-ver { color:#9aacc5; background:none; padding:0 0 0 4px; font-size:10px; font-weight:400; }
            #autovisor-panel .av-context { color:#a5b4cb; font-size:11px; line-height:16px; }
            #autovisor-panel .av-toggle-btn { width:34px; height:34px; font-size:22px; font-weight:700; color:#dbeafe; background:#1e3a5f; border:1px solid #4b78ad; }
            #autovisor-panel .av-toggle-btn:hover { color:#eff6ff; background:#254d7a; border-color:#93c5fd; }
            #autovisor-panel .av-header-qq { position:relative; display:flex; flex-wrap:wrap; align-items:center; gap:2px 6px; font:inherit; font-size:11px; }
            #autovisor-panel .av-header-qq-label { color:#cbd5e1; white-space:nowrap; }
            #autovisor-panel .av-header-qq a { color:#bfdbfe; font-weight:600; text-decoration:underline; text-underline-offset:2px; font-variant-numeric:tabular-nums; user-select:text; }
            #autovisor-panel .av-header-qq a:hover { color:#eff6ff; }
            #autovisor-panel .av-header-qq button { color:#eff6ff; border:1px solid #4b78ad; background:#1e3a5f; border-radius:5px; padding:2px 5px; min-height:24px; font:inherit; cursor:pointer; }
            #autovisor-panel .av-header-qq button:hover { background:#254d7a; border-color:#93c5fd; }
            #autovisor-panel .av-header-qq a:focus-visible { outline:2px solid #93c5fd; outline-offset:2px; }
            #autovisor-panel .av-qq-feedback { position:absolute; z-index:1; right:0; top:calc(100% + 4px); padding:3px 6px; border:1px solid #344259; border-radius:4px; background:#172438; color:#e2e8f0; white-space:nowrap; pointer-events:none; }
            #autovisor-panel .av-qq-feedback:empty { display:none; }
            #autovisor-panel .av-tabs { display:flex; gap:3px; padding:3px; margin:0 var(--av-panel-inset); border:1px solid #29374d; border-radius:8px; background:#0d1727; flex-shrink:0; }
            #autovisor-panel .av-tabs button { flex:1; min-width:0; min-height:34px; border:0; border-radius:5px; background:none; color:#a5b4cb; font:inherit; font-weight:600; cursor:pointer; }
            #autovisor-panel .av-tabs button[aria-selected="true"] { color:#bfdbfe; background:#233c60; }
            #autovisor-panel .av-tabs button:hover { background:#1c2b42; }
            #autovisor-panel .av-skip-control { display:flex; gap:10px; align-items:center; padding:6px var(--av-panel-inset); border-bottom:1px solid #29374d; flex-shrink:0; }
            #autovisor-panel .av-skip-control label { display:flex; gap:8px; align-items:center; min-height:28px; flex-shrink:0; cursor:pointer; font-size:12px; font-weight:600; color:#e2e8f0; }
            #autovisor-panel .av-skip-control input { width:16px; height:16px; margin:0; accent-color:#60a5fa; }
            #autovisor-panel #av-skip-help { color:#a5b4cb; font-size:11px; line-height:1.6; }
            /* 隔离宿主的居中 flex 规则，主体、标签页和底栏各自占满浮层。 */
            #autovisor-panel #av-workspace { display:flex; flex-direction:column; align-items:stretch; align-self:stretch; width:100%; min-width:0; min-height:0; margin:0; overflow:hidden; flex:1 1 auto; }
            #autovisor-panel #av-study-pane { display:flex; flex-direction:column; align-items:stretch; align-self:stretch; width:100%; min-width:0; min-height:0; margin:0; overflow:hidden; flex:1 1 auto; }
            #autovisor-panel .av-body { display:block; align-self:stretch; width:100%; min-width:0; margin:0; padding:8px 0 12px; flex:1 1 auto; }
            #autovisor-panel #av-notice-area { width:100%; min-width:0; margin:0; padding:8px var(--av-panel-inset) 4px; }
            #autovisor-panel #av-notice-area:empty { display:none; }
            #autovisor-panel .av-section { width:100%; min-width:0; margin-inline:0; padding:8px var(--av-panel-inset); }
            #autovisor-panel .av-divider { margin-inline:var(--av-panel-inset); }
            #autovisor-panel .av-section-title { font-size:12px; color:#cbd5e1; letter-spacing:0; margin-bottom:8px; }
            #autovisor-panel .av-automation-grid { width:100%; min-width:0; margin:0; grid-template-columns:minmax(0,1fr); justify-items:stretch; gap:3px; }
            #autovisor-panel .av-row { min-height:34px; }
            #autovisor-panel .av-row > .av-label { flex:0 1 auto; min-width:0; margin:0; }
            #autovisor-panel .av-row > .av-btn, #autovisor-panel .av-speed-ctrl { margin:0; flex-shrink:0; }
            #autovisor-panel .av-key-controls { display:flex; flex-direction:row; align-items:center; width:100%; max-width:100%; margin:0; gap:6px; min-width:0; }
            #autovisor-panel .av-key-controls .av-ai-input { flex:1 1 0; width:0; max-width:100%; }
            #autovisor-panel .av-key-controls .av-btn, #autovisor-panel #ae-ai-paste-key { flex:none; margin:0; white-space:nowrap; }
            #autovisor-panel .av-btn { min-height:30px; transition:background-color .15s; }
            #autovisor-panel .av-btn:hover { transform:none; }
            #autovisor-panel button:disabled { cursor:default; opacity:.55; transform:none; }
            #autovisor-panel .av-label, #autovisor-panel .av-ai-help { color:#a5b4cb; }
            #autovisor-panel .av-status-bar { align-self:stretch; width:100%; min-width:0; min-height:42px; margin:0; flex-direction:row; justify-content:flex-start; padding:9px var(--av-panel-inset); background:#142136; border-color:#29374d; }
            #autovisor-panel .av-update-check { flex:0 0 auto; margin-left:8px; padding:3px 0; min-height:26px; border:0; border-radius:4px; background:none; color:#93c5fd; font-family:inherit; font-size:11px; line-height:1.6; white-space:nowrap; cursor:pointer; }
            #autovisor-panel .av-update-check:disabled { color:#a5b4cb; cursor:wait; }
            #autovisor-panel .av-status-dot { box-shadow:none; animation:none; }
            #autovisor-panel .av-status-text { color:#cbd5e1; font-size:11px; }
            #autovisor-panel #av-exam-panel { position:static; inset:auto; z-index:auto; width:100%; max-width:none; max-height:none; min-height:0; padding:0 var(--av-panel-inset) 12px; flex:1 1 auto; overflow-y:auto; overflow-x:hidden; overscroll-behavior:contain; border:0; border-radius:0; background:none; box-shadow:none; backdrop-filter:none; -webkit-backdrop-filter:none; animation:none; }
            #autovisor-panel #av-exam-panel .ae-body, #autovisor-panel #av-exam-panel .ae-config-settings, #autovisor-panel #av-exam-panel [data-free-answer-inputs] { display:block; width:100%; min-width:0; max-width:100%; margin-inline:0; }
            #autovisor-panel #av-exam-panel .ae-section { width:100%; min-width:0; max-width:100%; padding:10px 0; margin:0; background:none; border-radius:0; border-bottom:1px solid #29374d; }
            #autovisor-panel #av-exam-panel .ae-row { display:flex; flex-direction:row; justify-content:space-between; width:100%; max-width:100%; min-width:0; margin:4px 0; gap:8px; min-height:32px; }
            #autovisor-panel #av-exam-panel .ae-label { color:#a5b4cb; }
            #autovisor-panel #av-exam-panel .ae-input { min-width:0; max-width:100%; min-height:32px; border-radius:6px; color:#e2e8f0; border-color:#475569; background:#172235; font:inherit; font-size:12px; }
            #autovisor-panel #av-exam-panel .ae-row > .ae-input { flex:1 1 0; }
            #autovisor-panel #av-exam-panel .ae-row > .ae-label { min-width:0; margin:0; flex:0 0 auto; }
            #autovisor-panel #av-exam-panel .ae-btn { min-height:32px; max-width:100%; border-radius:6px; }
            #autovisor-panel #av-exam-panel .ae-row > .ae-btn { flex:0 0 auto; white-space:nowrap; margin:0; }
            #autovisor-panel #av-exam-panel .ae-exam-overview { position:sticky; top:0; z-index:2; width:100%; padding:12px 0 8px; background:#111c2e; border-bottom:1px solid #344259; }
            #autovisor-panel #av-exam-panel .ae-auto-controls { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:10px; }
            #autovisor-panel #av-exam-panel .ae-auto-option { min-height:34px; font-size:12px; white-space:nowrap; }
            #autovisor-panel #av-exam-panel .ae-auto-status { margin:6px 0 0; color:#b9cae1; }
            #autovisor-panel #av-exam-panel .ae-answer-action { width:100%; min-height:38px; margin:0; padding:7px 10px; border:1px solid #60a5fa; border-radius:7px; background:#2563eb; color:#fff; font-family:inherit; font-size:13px; font-weight:600; line-height:1.5; cursor:pointer; }
            #autovisor-panel #av-exam-panel .ae-answer-action:hover { background:#1d4ed8; }
            #autovisor-panel #av-exam-panel .ae-answer-action[data-state="running"] { background:#25364e; border-color:#64748b; color:#e2e8f0; }
            #autovisor-panel #av-exam-panel .ae-answer-action[data-state="completed"] { background:#153d38; border-color:#3d786a; color:#a7f3d0; }
            #autovisor-panel #av-exam-panel .ae-answer-action:disabled { opacity:.55; cursor:default; }
            #autovisor-panel #av-exam-panel .ae-answer-action[data-state="completed"]:disabled { opacity:1; }
            #autovisor-panel #av-exam-panel .ae-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:4px; margin-top:7px; padding:7px 4px; border-radius:6px; background:#18263a; text-align:center; color:#b9cae1; font-size:11px; }
            #autovisor-panel #av-exam-panel .ae-stats b { color:#e2e8f0; font-size:12px; font-variant-numeric:tabular-nums; }
            #autovisor-panel #ae-found { color:#86efac; }
            #autovisor-panel #ae-notfound { color:#fca5a5; }
            #autovisor-panel #av-exam-panel .ae-config-settings { padding:4px 0 0; border-bottom:1px solid #29374d; }
            #autovisor-panel #av-exam-panel .ae-config-settings > summary { padding:8px 0; color:#d3dfed; font-size:12px; font-weight:600; cursor:pointer; }
            #autovisor-panel .av-model-picker, #autovisor-panel #av-exam-panel .av-model-picker { display:grid; grid-template-columns:auto minmax(0,1fr) auto; align-items:center; width:100%; gap:6px; }
            #autovisor-panel .av-model-picker select { width:100%; min-width:0; }
            #autovisor-panel .av-model-picker button { margin:0; padding-inline:7px; white-space:nowrap; }
            #autovisor-panel .av-model-status { min-width:0; margin:4px 0; color:#a5b4cb; font-size:11px; line-height:1.55; overflow-wrap:anywhere; }
            #autovisor-panel .av-model-status:empty { display:none; }
            #autovisor-panel .av-model-info { display:grid; gap:3px; padding:6px 8px; margin:6px 0; border-radius:6px; background:#172235; color:#cbd5e1; font-size:11px; overflow-wrap:anywhere; }
            #autovisor-panel .av-advanced-settings { width:100%; margin:8px 0; padding:0 8px; border:1px solid #344259; border-radius:7px; }
            #autovisor-panel .av-advanced-settings > summary { padding:7px 0; color:#b9cae1; font-size:12px; cursor:pointer; }
            #autovisor-panel .av-advanced-settings[open] { padding-bottom:6px; }
            #autovisor-panel .av-settings-actions { display:grid; justify-items:stretch; width:100%; gap:3px; margin-top:8px; }
            #autovisor-panel .av-settings-actions > button, #autovisor-panel #av-exam-panel .av-settings-actions > button { margin:0; min-height:34px; border-color:#48638a; background:#223b5d; color:#dbeafe; font-weight:600; }
            #autovisor-panel .av-settings-actions > button:hover, #autovisor-panel #av-exam-panel .av-settings-actions > button:hover { background:#2b4b74; }
            #autovisor-panel .av-ai-unlock { display:block; width:100%; min-width:0; margin:8px 0 0; padding:4px 8px; border:1px solid #3b4d66; border-radius:8px; background:#172235; }
            #autovisor-panel .av-ai-unlock summary { display:block; width:100%; margin:0; padding:7px 0; color:#e2e8f0; font-size:12px; cursor:pointer; }
            #autovisor-panel .av-ai-unlock summary::before { content:'▸'; margin-right:6px; color:#a5b4cb; }
            #autovisor-panel .av-ai-unlock[open] summary::before { content:'▾'; }
            #autovisor-panel [data-ai-unlock-badge] { margin-left:4px; padding:2px 6px; border-radius:4px; background:#452b12; color:#fcd34d; font-size:11px; white-space:nowrap; }
            #autovisor-panel [data-ai-unlock-badge][data-unlocked="true"] { background:#143d32; color:#86efac; }
            #autovisor-panel .av-ai-unlock p { width:100%; margin:3px 0 7px; color:#cbd5e1; font-size:11px; line-height:1.6; overflow-wrap:anywhere; }
            #autovisor-panel .av-ai-unlock [data-free-answer-inputs][hidden] { display:none !important; }
            #autovisor-panel .av-ai-unlock img { display:block; width:110px; max-width:100%; height:auto; margin:6px 0; border-radius:4px; }
            #autovisor-panel .av-ai-unlock img[hidden] { display:none; }
            #autovisor-panel .av-ai-unlock-fields { display:flex; align-items:center; width:100%; min-width:0; gap:6px; margin:5px 0; }
            #autovisor-panel .av-ai-unlock-fields input { flex:1 1 0; width:0; min-width:0; margin:0; }
            #autovisor-panel .av-ai-unlock-fields button { flex:none; margin:0; white-space:nowrap; }
            #autovisor-panel #av-exam-panel .ae-mode-options { display:flex; flex-direction:row; width:100%; max-width:100%; min-width:0; margin:0; }
            #autovisor-panel #av-exam-panel .ae-mode-tab { position:relative; min-width:0; margin:0; flex:1 1 0; white-space:nowrap; }
            #autovisor-panel #av-exam-panel .ae-mode-tab:has(input:focus-visible) { outline:2px solid #93c5fd; outline-offset:-2px; }
            #autovisor-panel #av-exam-panel #ae-question-list:not(:empty) { margin-top:10px; }
            #av-floating-ball { position:fixed; right:18px; bottom:100px; z-index:999999; display:grid; place-items:center; width:52px; height:52px; padding:0; border:1px solid #93c5fd; border-radius:50%; background:#2563eb; color:#fff; box-shadow:0 4px 16px #02061738; font:700 20px 'Microsoft YaHei',sans-serif; cursor:pointer; touch-action:none; user-select:none; }
            #av-floating-ball::after { content:''; position:absolute; right:1px; bottom:2px; width:9px; height:9px; border:2px solid #111c2e; border-radius:50%; background:#4ade80; }
            #av-floating-ball:focus-visible, #autovisor-panel :is(button,input,[role="tabpanel"]):focus-visible { outline:2px solid #93c5fd; outline-offset:2px; }
            @media (max-width:399px) {
                #autovisor-panel { --av-panel-inset:12px; }
                #autovisor-panel .av-header { grid-template-columns:minmax(0,1fr) auto; padding:12px var(--av-panel-inset); }
                #autovisor-panel .av-header-qq { grid-column:1 / -1; grid-row:2; }
                #autovisor-panel .av-qq-feedback { right:auto; left:0; }
                #autovisor-panel .av-skip-control { gap:8px; }
                #autovisor-panel .av-model-picker, #autovisor-panel #av-exam-panel .av-model-picker { grid-template-columns:minmax(0,1fr) auto; }
                #autovisor-panel .av-model-picker > label { grid-column:1 / -1; }
            }
            @media (max-height:540px) { #autovisor-panel #av-exam-panel .ae-exam-overview { position:static; } }
            @media (prefers-reduced-motion:reduce) { #autovisor-panel *, #autovisor-panel *::before, #autovisor-panel *::after { animation:none !important; transition:none !important; } }
        `;
        panel.appendChild(style);
        // 重建时先清理旧入口，监听随 shell 一起释放。
        $('#av-floating-ball')?.remove();
        const ball = document.createElement('button');
        ball.id = 'av-floating-ball'; ball.type = 'button'; ball.textContent = '智';
        ball.setAttribute('aria-label', '展开智慧树助手');
        ball.setAttribute('aria-controls', 'autovisor-panel');
        ball.title = '智慧树助手 · 点击展开，拖动调整位置';
        document.body.appendChild(ball);
        restorePanelPosition(panel, panelUi.panelPosition);
        restorePanelPosition(ball, panelUi.ballPosition);
        let draggedBall = false;
        ball.addEventListener('pointerdown', () => { draggedBall = false; });
        ball.addEventListener('click', event => {
            if (draggedBall && event.detail !== 0) { draggedBall = false; return; }
            draggedBall = false;
            setPanelMinimized(false);
        });
        $('#av-collapse').addEventListener('click', () => setPanelMinimized(true));
        $('#av-skip-answer').addEventListener('change', event => setSkipAnswer(event.target.checked));
        for (const name of ['study', 'exam']) {
            const tab = $('#av-tab-' + name);
            tab.addEventListener('click', () => selectPanelTab(name));
            tab.addEventListener('keydown', event => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                event.preventDefault();
                selectPanelTab(event.key === 'Home' ? 'study' : event.key === 'End' ? 'exam' : name === 'study' ? 'exam' : 'study', true);
            });
        }
        panel.addEventListener('keydown', event => {
            if (event.key === 'Escape') { event.preventDefault(); setPanelMinimized(true); }
        });
        const qqLink = panel.querySelector('#av-qq-link');
        const qqCopy = panel.querySelector('#av-qq-copy');
        const qqFeedback = panel.querySelector('#av-qq-feedback');
        let qqFeedbackTimer;
        qqCopy.addEventListener('click', async () => {
            clearTimeout(qqFeedbackTimer);
            qqCopy.disabled = true;
            try {
                await navigator.clipboard.writeText(SUPPORT_QQ_GROUP);
                if (disposed || !panel.isConnected) return;
                qqFeedback.textContent = '群号已复制';
            } catch (_) {
                if (disposed || !panel.isConnected) return;
                const selection = window.getSelection();
                const range = document.createRange();
                range.selectNodeContents(qqLink);
                selection?.removeAllRanges();
                selection?.addRange(range);
                qqFeedback.textContent = '请按 Ctrl+C 复制群号';
            } finally {
                qqCopy.disabled = false;
                if (!disposed) qqFeedbackTimer = setTimeout(() => { qqFeedback.textContent = ''; }, 3500);
            }
        }, { signal: controller.signal });
        makeDraggable(panel, $('#av-drag-handle'), { constrainToViewport: true, onDragEnd: () => rememberPanelPosition(panel, 'panelPosition') });
        makeDraggable(ball, ball, { constrainToViewport: true, allowInteractiveHandle: true, onDragEnd: () => {
            draggedBall = true; rememberPanelPosition(ball, 'ballPosition');
        } });
        const onResize = () => {
            if (!panel.isConnected) return;
            keepPanelInViewport(panel.hidden ? ball : panel);
        };
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null;
        observer?.observe(panel);
        window.addEventListener('resize', onResize, { signal: controller.signal });
        panel._avDispose = () => {
            if (disposed) return;
            disposed = true;
            panel._avDisposed = true;
            clearTimeout(qqFeedbackTimer);
            if (mountedPanelShell === panel) mountedPanelShell = null;
            controller.abort(); observer?.disconnect();
            ball.remove();
            for (const area of panel.querySelectorAll('#av-study-area-paid, #ae-area-paid')) {
                area._avCommerce?.dispose();
                area._avCreditHistory?.dispose();
            }
            const studySettings = panel.querySelector('#av-ai-settings');
            studySettings?._avAiControls?.dispose();
            studySettings?._avVerifyDispose?.();
            const examPanel = panel.querySelector('#av-exam-panel');
            examPanel?._avAiControls?.dispose();
            examPanel?._avVerificationControls?.dispose();
            disposeAnnouncement(panel.querySelector('#av-notice-area'));
            for (const image of panel.querySelectorAll('img[data-free-answer-qr]')) releaseFreeAnswerQr(image);
        };
        setPanelMinimized(Boolean(panelUi.minimized), false);
        watchPanelMount(panel, ball);
    }

    function keepPanelInViewport(el) {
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

    function makeDraggable(el, handle, { constrainToViewport = false, allowInteractiveHandle = false, onDragEnd } = {}) {
        let drag = null;
        handle.addEventListener('pointerdown', event => {
            if (event.button !== 0 || !allowInteractiveHandle && event.target.closest('button, a, input, select, textarea')) return;
            const rect = el.getBoundingClientRect();
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, moved: false };
            handle.setPointerCapture?.(event.pointerId);
        });
        handle.addEventListener('pointermove', event => {
            if (!drag || event.pointerId !== drag.id) return;
            const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
            if (!drag.moved && Math.hypot(dx, dy) < 5) return;
            drag.moved = true;
            event.preventDefault();
            el.style.left = drag.left + dx + 'px';
            el.style.top = drag.top + dy + 'px';
            el.style.right = 'auto'; el.style.bottom = 'auto';
            if (constrainToViewport) keepPanelInViewport(el);
        });
        const finish = event => {
            if (!drag || event.pointerId !== drag.id) return;
            const moved = drag.moved;
            drag = null;
            if (handle.hasPointerCapture?.(event.pointerId)) handle.releasePointerCapture(event.pointerId);
            if (moved && event.type === 'pointerup') onDragEnd?.();
        };
        handle.addEventListener('pointerup', finish);
        handle.addEventListener('pointercancel', finish);
        handle.addEventListener('lostpointercapture', finish);
    }

    function updatePanelStatus(text) {
        if (panelStatusEl) { panelStatusEl.textContent = text; panelStatusEl.title = text; }
        const ball = $('#av-floating-ball');
        if (ball) {
            ball.title = '智慧树助手 · ' + text;
            ball.setAttribute('aria-label', '展开智慧树助手，' + text);
        }
    }

    function updatePanelProgress(text) {
        if (panelProgressEl) panelProgressEl.textContent = text;
    }

    // ===================== 考试答题模块 =====================
    // 按用户勾选启动自动作答；AI 使用 OpenAI 兼容接口，题库来源分别配置。

    const AI_PROVIDERS = {
        zhipu: {
            name: '智谱 AI', model: 'glm-4-flash',
            url: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
            desc: '智谱 AI，中文题目适配较好'
        },
        doubao: {
            name: '豆包', model: 'doubao-lite-32k',
            url: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
            desc: '火山引擎豆包模型（模型名可按控制台配置修改）'
        },
        deepseek: {
            name: 'DeepSeek', model: 'deepseek-flash',
            url: 'https://api.deepseek.com/chat/completions', thinking: 'disabled',
            desc: 'DeepSeek 官方接口'
        }
    };

    function normalizeAiProvider(provider) {
        return provider === 'deepseek_v4' ? 'deepseek' : provider;
    }

    function migrateLegacyDeepSeekConfig(value) {
        const own = value && typeof value === 'object' && !Array.isArray(value) ? { ...value } : {};
        const selectedLegacy = own.provider === 'deepseek_v4';
        const previousCanonical = own.providerConfigs?.deepseek;
        const legacy = own.providerConfigs?.deepseek_v4 || (selectedLegacy ? own : null);
        const convert = profile => ({ ...profile, provider: 'deepseek',
            model: profile.model || profile.customModel || 'deepseek-v4-pro' });
        if (legacy && (selectedLegacy || !own.providerConfigs?.deepseek && own.provider !== 'deepseek')) {
            own.providerConfigs = { ...(own.providerConfigs || {}), deepseek: convert(legacy) };
        }
        const profiles = { ...(own.aiProfiles || {}) }, catalogs = { ...(own.modelCatalogs || {}) };
        if (previousCanonical && !profiles[aiConfigIdentity(previousCanonical)]) {
            profiles[aiConfigIdentity(previousCanonical)] = { ...previousCanonical, provider: 'deepseek' };
        }
        const selectedCanonicalIdentity = own.provider === 'deepseek' ? aiConfigIdentity(own.providerConfigs?.deepseek || own) : '';
        for (const [identity, profile] of Object.entries(profiles)) {
            try {
                const parts = JSON.parse(identity);
                if (!Array.isArray(parts) || parts[0] !== 'deepseek_v4') continue;
                parts[0] = 'deepseek';
                const target = JSON.stringify(parts);
                if (!profiles[target] && target !== selectedCanonicalIdentity) profiles[target] = convert(profile);
            } catch (_) {}
        }
        for (const [identity, catalog] of Object.entries(catalogs)) {
            try {
                const parts = JSON.parse(identity);
                if (!Array.isArray(parts) || parts[0] !== 'deepseek_v4') continue;
                parts[0] = 'deepseek';
                const target = JSON.stringify(parts);
                if (!catalogs[target]) catalogs[target] = catalog;
            } catch (_) {}
        }
        if (selectedLegacy) {
            const active = convert(legacy || own);
            Object.assign(own, active);
            profiles[aiConfigIdentity(active)] = active;
        }
        own.aiProfiles = profiles;
        own.modelCatalogs = catalogs;
        return own;
    }

    // 模型发现与能力状态：目录、草稿、异步回包均按来源 + Key + 接口地址隔离。
    function aiConfigIdentity(config) {
        const provider = normalizeAiProvider(String(config?.provider || '').trim());
        const url = String(provider === 'custom' ? config?.customUrl || config?.url || '' : AI_PROVIDERS[provider]?.url || '').trim();
        const key = String(config?.apiKey || '').trim();
        return JSON.stringify([provider, url, key]);
    }

    function normalizeModelSearch(value) {
        return String(value || '').normalize('NFKC').toLocaleLowerCase().trim();
    }

    function modelVisionMetadata(entry) {
        const flags = [entry?.supports_vision, entry?.supports_image_input, entry?.vision,
            entry?.capabilities?.vision, entry?.capabilities?.image_input];
        if (flags.some(value => value === true || value === 'true')) return 'supported';
        if (flags.some(value => value === false || value === 'false')) return 'unsupported';
        const modalities = [entry?.input_modalities, entry?.supported_input_modalities,
            entry?.modalities?.input, entry?.architecture?.input_modalities, entry?.capabilities?.input_modalities]
            .flatMap(value => Array.isArray(value) ? value : value ? [value] : []);
        if (modalities.some(value => /^(?:image|images|vision)$/i.test(String(value).trim()))) return 'supported';
        if (modalities.length && modalities.every(value => /^(?:text|audio)$/i.test(String(value).trim()))) return 'unsupported';
        return 'unknown';
    }

    function modelDiscoveryRequest(url, apiKey) {
        return new Promise((resolve, reject) => {
            if (typeof GM_xmlhttpRequest !== 'function') return reject(new Error('无法获取模型，请用 Tampermonkey 运行脚本；也可手动填写模型 ID'));
            let settled = false, handle = null;
            const timer = setTimeout(() => finish(reject, new Error('获取模型超时；可手动填写模型 ID'), true), 16000);
            const finish = (fn, value, abort = false) => {
                if (settled) return;
                settled = true; clearTimeout(timer);
                if (abort) { try { handle?.abort(); } catch (_) {} }
                fn(value);
            };
            try {
                handle = GM_xmlhttpRequest({ method: 'GET', url, timeout: 15000, anonymous: true,
                    headers: { Authorization: `Bearer ${apiKey}` },
                    onload: response => {
                        const status = Number(response.status) || 0;
                        if (status < 200 || status >= 300) {
                            const hints = { 401: 'API Key 无效或已过期', 403: '当前 Key 没有获取列表的权限', 404: '该服务未提供标准模型列表接口', 405: '该服务不支持获取模型列表', 429: '请求过于频繁或配额不足' };
                            return finish(reject, new Error(`HTTP ${status} · ${hints[status] || '获取模型列表失败'}；可手动填写模型 ID`));
                        }
                        if (typeof response.responseText !== 'string' || response.responseText.length > 2 * 1024 * 1024) return finish(reject, new Error('模型列表响应过大或无效，请手动填写模型 ID'));
                        try { finish(resolve, JSON.parse(response.responseText)); }
                        catch (_) { finish(reject, new Error('模型列表不是有效 JSON，请手动填写模型 ID')); }
                    },
                    onerror: () => finish(reject, new Error('获取模型列表失败，请检查网络和脚本跨域授权；可手动填写模型 ID')),
                    ontimeout: () => finish(reject, new Error('获取模型超时；可手动填写模型 ID')),
                    onabort: () => finish(reject, new Error('获取模型已取消；可手动填写模型 ID')),
                });
            } catch (_) { finish(reject, new Error('无法发出模型列表请求，请检查接口和脚本跨域授权')); }
        });
    }

    const aiModelDiscoveryStates = new Map();
    const AI_MODEL_CATALOG_TTL = 5 * 60 * 1000;

    async function listAvailableModels(config, { force = false } = {}) {
        const identity = aiConfigIdentity(config), now = Date.now();
        const previous = aiModelDiscoveryStates.get(identity);
        if (previous?.pending) return previous.pending;
        if (!force && previous?.until > now) {
            if (previous.error) throw previous.error;
            return previous.result;
        }
        const stored = getStoredAiCatalogState(config);
        if (!force && !previous && stored.updatedAt > now - AI_MODEL_CATALOG_TTL && stored.updatedAt <= now) {
            return { models: stored.models, message: '已显示当前配置缓存的模型列表，可点击重新获取。' };
        }
        const state = { pending: null, until: 0 };
        const pending = requestAvailableModels(config).then(result => {
            saveModelCatalog(config, result.models);
            Object.assign(state, { pending: null, result, until: Date.now() + AI_MODEL_CATALOG_TTL });
            return result;
        }, error => {
            Object.assign(state, { pending: null, error, until: Date.now() + 30000 });
            throw error;
        });
        state.pending = pending;
        aiModelDiscoveryStates.set(identity, state);
        if (aiModelDiscoveryStates.size > 50) {
            for (const [key, item] of aiModelDiscoveryStates) {
                if (key !== identity && !item.pending) { aiModelDiscoveryStates.delete(key); break; }
            }
        }
        return pending;
    }

    async function requestAvailableModels(config) {
        const endpoint = getAiEndpoint(config);
        if (!endpoint || !String(config?.apiKey || '').trim()) throw new Error('请先填写 API Key 和接口配置');
        let url;
        try { url = new URL(endpoint); url.pathname = url.pathname.replace(/\/chat\/completions\/?$/i, '/models'); url.search = ''; }
        catch (_) { throw new Error('接口地址无效，请检查配置'); }
        const raw = await modelDiscoveryRequest(url.href, String(config.apiKey).trim());
        const entries = Array.isArray(raw?.data) ? raw.data : Array.isArray(raw?.models) ? raw.models : Array.isArray(raw) ? raw : null;
        if (!entries) throw new Error('未识别到标准模型列表，请手动填写模型 ID');
        const models = [], seen = new Set();
        for (const entry of entries) {
            if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
            const id = String(entry.id || entry.model || '').trim();
            if (!id || id.length > 200 || /[\s\u0000-\u001f\u007f<>"']/i.test(id) || seen.has(id)) continue;
            seen.add(id);
            const name = String(entry.name || entry.display_name || id).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 160) || id;
            models.push({ id, name, vision: modelVisionMetadata(entry) });
            if (models.length >= 300) break;
        }
        return { models, message: models.length ? '列表不代表当前 Key 一定有调用权限；图片能力需单独检测。' : '接口未返回可选模型，仍可手动填写模型 ID。' };
    }

    function getStoredAiProfile(config, own = {}) {
        const profiles = own && own.aiProfiles && typeof own.aiProfiles === 'object' ? own.aiProfiles : {};
        const profile = profiles[aiConfigIdentity(config)];
        return profile && typeof profile === 'object' ? profile : {};
    }

    function saveModelCatalog(config, models) {
        let own = {};
        try { own = GM_getValue('av_ai_config', {}) || {}; } catch (_) {}
        if (typeof own === 'string') { try { own = JSON.parse(own); } catch (_) { own = {}; } }
        own = migrateLegacyDeepSeekConfig(own);
        const identity = aiConfigIdentity(config);
        own.modelCatalogs = { ...(own.modelCatalogs || {}), [identity]: { models, updatedAt: Date.now() } };
        try { GM_setValue('av_ai_config', own); } catch (_) {}
    }

    function getStoredAiCatalog(config) {
        return getStoredAiCatalogState(config).models;
    }

    function getStoredAiCatalogState(config) {
        let own = {};
        try { own = GM_getValue('av_ai_config', {}) || {}; } catch (_) {}
        if (typeof own === 'string') { try { own = JSON.parse(own); } catch (_) { own = {}; } }
        own = migrateLegacyDeepSeekConfig(own);
        const item = own?.modelCatalogs?.[aiConfigIdentity(config)];
        return { models: Array.isArray(item?.models) ? item.models : [], updatedAt: Number(item?.updatedAt) || 0 };
    }

    async function checkAiVision(config) {
        const endpoint = getAiEndpoint(config);
        const model = getAiModel(config);
        if (!endpoint || !config?.apiKey || !model) throw new Error('请先填写 API Key 和模型 ID');
        const challenge = String(1000 + Math.floor(Math.random() * 9000));
        let image;
        try {
            const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 100;
            const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 320, 100);
            ctx.fillStyle = '#111'; ctx.font = 'bold 56px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(challenge, 160, 50);
            image = canvas.toDataURL('image/png');
        } catch (_) { throw new Error('浏览器无法生成检测图片'); }
        const payload = { model, temperature: 0, max_tokens: 32, stream: false,
            messages: [{ role: 'user', content: [{ type: 'text', text: '请读取图片中央的四位数字，只输出数字。' }, { type: 'image_url', image_url: { url: image } }] }] };
        const res = await gmRequest({ method: 'POST', url: endpoint, anonymous: true, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` }, data: JSON.stringify(payload), timeout: 30000 });
        if (!res || res.status < 200 || res.status >= 300) throw new Error('检测请求失败，图片能力尚未确认');
        let json; try { json = JSON.parse(res.responseText || '{}'); } catch (_) { throw new Error('检测响应不是有效 JSON'); }
        const text = parseAiResponseText(json).replace(/[^0-9]/g, '');
        const status = text === challenge ? 'supported' : 'unknown';
        const message = status === 'supported' ? '检测通过：当前模型可以读取图片。' : '模型未正确读出检测图片，图片题将暂停。';
        return { status, message };
    }

    // 学习页与考试页共用模型控件；所有草稿与检测状态只属于对应配置。
    function mountAiModelControls(root, prefix, options = {}) {
        const get = suffix => root.querySelector(`#${prefix}-ai-${suffix}`);
        const provider = get('provider'), apiKey = get('key'), url = get('url'), model = get('model');
        const search = get('model-search'), list = get('model-list'), fetchButton = get('fetch-models');
        const status = get('model-status'), name = get('model-name'), modelId = get('model-id');
        const capability = get('model-capability'), visionButton = get('check-vision'), visionStatus = get('vision-status');
        const hint = get('hint'), message = get('msg'), saveButton = get('save');
        const pasteKey = get('paste-key');
        const urlRow = get('url-row') || get('custom-row');
        provider.replaceChildren();
        Object.entries(AI_PROVIDERS).forEach(([key, info]) => { const option = document.createElement('option'); option.value = key; option.textContent = info.name; provider.appendChild(option); });
        const custom = document.createElement('option'); custom.value = 'custom'; custom.textContent = '自定义接口'; provider.appendChild(custom);
        const initial = loadExamAiConfig();
        const providerDrafts = new Map(), contextDrafts = new Map(), catalogs = new Map(), checks = new Map();
        const pendingLists = new Map(), pendingVision = new Map(), listFeedback = new Map();
        let activeProvider = initial.provider, revision = 0, disposed = false, autoListTimer = null;
        const isLive = () => !disposed && root.isConnected;
        const configKey = config => JSON.stringify([aiConfigIdentity(config), String(config.model || config.customModel || '').trim()]);
        const providerDefault = selected => String(AI_PROVIDERS[selected]?.model || '');
        const cloneDraft = value => ({ provider: value.provider, apiKey: String(value.apiKey || '').trim(),
            customUrl: value.provider === 'custom' ? String(value.customUrl || '').trim() : '',
            customModel: String(value.model || value.customModel || providerDefault(value.provider)).trim(),
            model: String(value.model || value.customModel || providerDefault(value.provider)).trim(),
            vision: ['supported', 'unsupported'].includes(value.vision) ? value.vision : 'unknown' });
        const read = () => ({ provider: provider.value, apiKey: apiKey.value.trim(), customUrl: provider.value === 'custom' ? url.value.trim() : '',
            customModel: model.value.trim(), model: model.value.trim(), vision: 'unknown' });
        const storedProfile = config => {
            let own = {};
            try { own = GM_getValue('av_ai_config', {}) || {}; if (typeof own === 'string') own = JSON.parse(own); } catch (_) {}
            own = migrateLegacyDeepSeekConfig(own);
            const saved = own.aiProfiles?.[aiConfigIdentity(config)];
            return saved && typeof saved === 'object' ? cloneDraft(saved) : null;
        };
        const remember = config => {
            const draft = cloneDraft(config);
            contextDrafts.set(aiConfigIdentity(draft), draft); providerDrafts.set(draft.provider, draft);
        };
        const noteCapability = config => {
            if (['supported', 'unsupported'].includes(config.vision)) checks.set(configKey(config), { status: config.vision,
                message: config.vision === 'supported' ? '已确认当前配置支持图片输入。' : '当前配置明确不支持图片输入。' });
        };
        const currentCatalog = () => {
            const current = read(), identity = aiConfigIdentity(current);
            if (!catalogs.has(identity)) catalogs.set(identity, getStoredAiCatalog(current));
            return catalogs.get(identity) || [];
        };
        const currentCapability = () => {
            const current = read();
            const checked = checks.get(configKey(current));
            if (checked) return checked;
            const metadata = currentCatalog().find(item => item.id === current.model)?.vision;
            return { status: metadata === 'unsupported' ? 'unsupported' : 'unknown', message: metadata === 'supported'
                ? '接口标注支持图片；请检测当前模型后用于图片题。'
                : metadata === 'unsupported' ? '接口标注不支持图片输入，可更换模型或检测确认。' : '当前模型图片能力尚未确认。' };
        };
        const liveDraft = () => ({ ...read(), vision: currentCapability().status });
        const notify = (text, error = false) => { message.textContent = text; message.style.color = error ? '#fca5a5' : '#86efac'; };
        const validate = (config, requireModel = true) => {
            if (!config.apiKey) return { element: apiKey, text: '请填写当前来源的 API Key。' };
            if (/\s|[\u0000-\u001f\u007f]/.test(config.apiKey)) return { element: apiKey, text: 'API Key 不能包含空格或换行。' };
            if (config.provider === 'custom') {
                if (!getAiEndpoint(config)) return { element: url, text: '公网接口请使用 HTTPS；HTTP 仅支持 localhost、127.0.0.1 或 [::1]，地址不能包含账号密码。' };
            }
            if (requireModel && (!config.model || config.model.length > 200 || /\s|[\u0000-\u001f\u007f]/.test(config.model))) return { element: model, text: '请填写有效的完整模型 ID，不能包含空格或换行。' };
            return null;
        };
        const showValidation = invalid => {
            if (!invalid) return false;
            invalid.element.setAttribute('aria-invalid', 'true');
            if (invalid.element === model) {
                for (let details = model.closest('details'); details && root.contains(details); details = details.parentElement?.closest('details')) {
                    details.open = true;
                }
            }
            notify(invalid.text, true); invalid.element.focus(); return true;
        };
        const updateDetails = () => {
            const current = read(), selected = currentCatalog().find(item => item.id === current.model);
            name.textContent = selected?.name || current.model || '未选择';
            modelId.textContent = current.model ? `模型 ID：${current.model}` : '模型 ID：未填写';
            const result = currentCapability(), key = configKey(current);
            capability.textContent = result.status === 'supported' ? '图片能力：已检测支持' : result.status === 'unsupported' ? '图片能力：不支持' : '图片能力：尚未确认';
            capability.style.color = result.status === 'supported' ? '#86efac' : result.status === 'unsupported' ? '#fca5a5' : '#94a3b8';
            visionButton.disabled = pendingVision.has(key); visionButton.textContent = visionButton.disabled ? '检测中…' : '检测图片能力';
            visionStatus.textContent = visionButton.disabled ? '正在验证当前模型能否读取图片…' : result.message;
            visionStatus.style.color = result.status === 'supported' ? '#86efac' : result.status === 'unsupported' ? '#fca5a5' : '#94a3b8';
        };
        const render = () => {
            const current = read(), catalog = currentCatalog(), tokens = normalizeModelSearch(search.value).split(/\s+/).filter(Boolean);
            const filtered = catalog.filter(item => { const value = normalizeModelSearch(`${item.name} ${item.id}`); return tokens.every(token => value.includes(token)); });
            list.replaceChildren();
            filtered.forEach(item => { const option = document.createElement('option'); option.value = item.id; option.textContent = item.name === item.id ? item.id : `${item.name}（${item.id}）`; list.appendChild(option); });
            if (current.model && !filtered.some(item => item.id === current.model)) {
                const option = document.createElement('option'); option.value = current.model;
                option.textContent = `${current.model}（当前选择${tokens.length ? '，不在筛选结果中' : ''}）`; list.appendChild(option);
            }
            if (!current.model || !list.options.length) { const option = document.createElement('option'); option.value = ''; option.textContent = '请选择模型或手动填写 ID'; list.prepend(option); }
            list.value = current.model;
            const identity = aiConfigIdentity(current);
            const feedback = listFeedback.get(identity);
            fetchButton.disabled = pendingLists.has(identity); fetchButton.textContent = fetchButton.disabled ? '获取中…' : feedback?.error ? '重试获取' : '重新获取';
            const summary = catalog.length ? `匹配 ${filtered.length} / 共 ${catalog.length} 个模型；未找到时可手动填写 ID。` : '填入 Key 后自动获取模型，也可手动填写模型 ID。';
            status.textContent = fetchButton.disabled ? '正在获取当前 Key 的模型列表…' : feedback ? `${summary} ${feedback.message}` : summary;
            status.style.color = feedback?.error && !fetchButton.disabled ? '#fca5a5' : '#94a3b8';
            updateDetails(); options.onLayout?.();
        };
        const requestCatalog = async (manual = false) => {
            if (!isLive()) return;
            const config = read(), identity = aiConfigIdentity(config), invalid = validate(config, false);
            if (invalid) { if (manual) showValidation(invalid); return; }
            if (pendingLists.has(identity)) return pendingLists.get(identity);
            const pending = listAvailableModels(config, { force: manual });
            pendingLists.set(identity, pending); listFeedback.delete(identity); render();
            try {
                const result = await pending;
                catalogs.set(identity, result.models);
                listFeedback.set(identity, { message: result.message, error: false });
            } catch (error) {
                listFeedback.set(identity, { message: error.message || '获取模型失败，可手动填写模型 ID 或重试。', error: true });
            } finally {
                if (pendingLists.get(identity) === pending) pendingLists.delete(identity);
                // 列表仅属于该 Key 与接口；回包不修改用户当前选择的模型或其他来源。
                if (isLive() && identity === aiConfigIdentity(read())) render();
            }
        };
        const queueModelDiscovery = () => {
            clearTimeout(autoListTimer);
            const config = read(), identity = aiConfigIdentity(config);
            if (validate(config, false)) return;
            autoListTimer = setTimeout(() => {
                autoListTimer = null;
                if (isLive() && identity === aiConfigIdentity(read())) requestCatalog();
            }, 600);
        };
        const apply = config => {
            const draft = cloneDraft(config);
            activeProvider = draft.provider; provider.value = draft.provider; apiKey.value = draft.apiKey;
            url.value = draft.customUrl; model.value = draft.model; search.value = '';
            if (urlRow) { urlRow.hidden = draft.provider !== 'custom'; urlRow.style.display = draft.provider === 'custom' ? '' : 'none'; }
            hint.textContent = (AI_PROVIDERS[draft.provider]?.desc || 'OpenAI 兼容接口：从模型列表选择或手动填写模型 ID。') + ' 填入 Key 后自动获取列表，保存后用于答题。模型列表不保证调用权限；检测图片能力会发送小测试图，可能产生少量费用。';
            noteCapability(draft); remember(draft); render(); queueModelDiscovery();
        };
        const draftKey = value => JSON.stringify([configKey(value),
            ['supported', 'unsupported'].includes(value.vision) ? value.vision : 'unknown']);
        let lastDraft = cloneDraft(initial), committedKey = draftKey(initial);
        apply(initial);
        provider.addEventListener('change', () => {
            remember(lastDraft);
            revision++;
            const target = provider.value;
            const next = providerDrafts.get(target) || loadExamAiConfig(target);
            apply(next); lastDraft = liveDraft(); notify('已切换来源，确认配置后保存。');
        });
        const updateCredentials = input => {
            remember(lastDraft); revision++;
            const credentials = read(), identity = aiConfigIdentity(credentials);
            const prior = contextDrafts.get(identity) || storedProfile(credentials);
            // 补填 Key 或接口地址不清空已选择的模型；新凭据的图片能力仍单独检测。
            model.value = prior?.model || model.value || providerDefault(credentials.provider);
            if (prior) noteCapability(prior);
            search.value = ''; lastDraft = liveDraft(); remember(lastDraft);
            input.removeAttribute('aria-invalid'); render(); queueModelDiscovery(); notify('配置已修改，保存后用于答题。');
        };
        [apiKey, url].forEach(input => input.addEventListener('input', () => updateCredentials(input)));
        // 输入框仍使用浏览器默认的键盘编辑和粘贴，避免事件继续进入课程页的快捷键处理。
        for (const type of ['keydown', 'keypress', 'keyup', 'paste', 'beforeinput', 'input']) {
            apiKey.addEventListener(type, event => event.stopPropagation());
        }
        pasteKey.addEventListener('click', async () => {
            const generation = revision;
            pasteKey.disabled = true;
            try {
                const value = (await navigator.clipboard.readText()).trim();
                if (!isLive() || generation !== revision || options.canSave && !options.canSave()) return;
                if (!value || /\s|[\u0000-\u001f\u007f]/.test(value)) {
                    notify('剪贴板中没有可用的 API Key，请复制完整 Key 后重试。', true);
                    return;
                }
                apiKey.value = value;
                updateCredentials(apiKey);
            } catch (_) {
                if (isLive() && generation === revision) notify('浏览器未允许读取剪贴板，请在 API Key 输入框中粘贴。', true);
            } finally {
                pasteKey.disabled = false;
            }
        });
        model.addEventListener('input', () => { revision++; model.removeAttribute('aria-invalid'); lastDraft = liveDraft(); remember(lastDraft); render(); notify('模型已修改，保存后用于答题。'); });
        list.addEventListener('change', () => { model.value = list.value; revision++; lastDraft = liveDraft(); remember(lastDraft); render(); notify('模型已选择，保存后用于答题。'); });
        search.addEventListener('input', render);
        fetchButton.addEventListener('click', () => { clearTimeout(autoListTimer); autoListTimer = null; requestCatalog(true); });
        visionButton.addEventListener('click', async () => {
            const config = read(), identity = configKey(config);
            if (showValidation(validate(config)) || pendingVision.has(identity)) return;
            const generation = revision, pending = checkAiVision(config); pendingVision.set(identity, pending); updateDetails();
            try {
                const result = await pending; pendingVision.delete(identity); checks.set(identity, result);
                if (!isLive() || generation !== revision || identity !== configKey(read())) return;
                updateDetails(); lastDraft = liveDraft(); remember(lastDraft); notify('图片能力检测已完成；保存后用于答题。');
            } catch (error) {
                if (isLive() && generation === revision && identity === configKey(read())) { visionStatus.textContent = error.message || '检测未完成，请检查配置后重试。'; visionStatus.style.color = '#fca5a5'; }
            } finally {
                pendingVision.delete(identity);
                if (isLive() && identity === configKey(read())) { visionButton.disabled = false; visionButton.textContent = '检测图片能力'; }
            }
        });
        saveButton.addEventListener('click', () => {
            if (options.canSave && !options.canSave()) return;
            const config = liveDraft();
            if (showValidation(validate(config))) return;
            let saved;
            try { saved = saveExamAiConfig(config); }
            catch (_) { notify('AI 配置保存失败，请检查脚本管理器存储后重试；当前仍使用上次保存的配置。', true); return; }
            lastDraft = cloneDraft(saved); committedKey = draftKey(saved); remember(saved); options.onSave?.(saved);
            notify('AI 配置已保存，答题将使用当前来源和模型。'); render();
        });
        notify(initial.apiKey ? '已载入本脚本保存的 AI 配置，模型列表将自动获取。' : '请填写当前来源的 API Key，模型列表将自动获取，选择后保存。');
        const controls = {
            read: liveDraft,
            refresh: () => {
                if (!isLive()) return;
                const saved = loadExamAiConfig();
                if (draftKey(saved) === committedKey) return;
                if (draftKey(liveDraft()) !== committedKey) {
                    notify('另一标签已保存 AI 配置；此处保留未保存的修改，保存后将覆盖共用配置。');
                    return;
                }
                revision++;
                catalogs.set(aiConfigIdentity(saved), getStoredAiCatalog(saved));
                apply(saved); lastDraft = cloneDraft(saved); committedKey = draftKey(saved);
                notify('已同步另一标签保存的 AI 配置。');
            },
            dispose: () => { disposed = true; revision++; clearTimeout(autoListTimer); autoListTimer = null; },
        };
        root._avAiControls = controls;
        return controls;
    }

    function readSharedAiConfig() {
        let raw = null;
        try { raw = GM_getValue('cx_answer_config', null); } catch (_) {}
        if (typeof raw === 'string') {
            try { raw = JSON.parse(raw); } catch (_) { raw = null; }
        }
        const shared = raw && typeof raw === 'object' ? raw : {};
        // 仅兼容本脚本历史存储；同名 GM 键不代表能跨其他脚本共享。
        // 各课程域名的页面旧 Key 分别只迁移一次，写入 GM 后才移除网页副本。
        try {
            let own = GM_getValue('av_ai_config', {}) || {};
            if (typeof own === 'string') own = JSON.parse(own);
            if (!own || typeof own !== 'object' || Array.isArray(own)) own = {};
            own = migrateLegacyDeepSeekConfig(own);
            const pageOrigin = window.location.origin;
            const migratedOrigins = own.pageAiKeyMigrationOrigins || {};
            if (migratedOrigins[pageOrigin] !== 1) {
                const previousProvider = localStorage.getItem('ykt_ai_provider') || shared.aiProvider || '';
                const provider = normalizeAiProvider(previousProvider);
                const apiKey = String(localStorage.getItem('ykt_ai_api_key') || '').trim();
                const customUrl = String(localStorage.getItem('ykt_ai_custom_url') || '').trim();
                const customModel = String(localStorage.getItem('ykt_ai_custom_model') || '').trim();
                const next = { ...own, pageAiKeyMigrationOrigins: { ...migratedOrigins, [pageOrigin]: 1 } };
                if (apiKey) next.legacyPageAiConfigs = { ...(own.legacyPageAiConfigs || {}),
                    [pageOrigin]: { provider, apiKey, customUrl, customModel } };
                if (apiKey && (AI_PROVIDERS[provider] || provider === 'custom')) {
                    const saved = own.providerConfigs?.[provider];
                    const existingKey = saved?.apiKey || (own.provider === provider ? own.apiKey : '');
                    if (!existingKey) {
                        const migrated = { provider, apiKey, customUrl: provider === 'custom' ? customUrl : '',
                            customModel: provider === 'custom' ? customModel : '',
                            model: provider === 'custom' ? customModel : previousProvider === 'deepseek_v4' ? 'deepseek-v4-pro' : AI_PROVIDERS[provider].model, vision: 'unknown' };
                        next.providerConfigs = { ...(own.providerConfigs || {}), [provider]: migrated };
                        if (!own.provider && !own.apiKey) Object.assign(next, migrated);
                    }
                }
                GM_setValue('av_ai_config', next);
                localStorage.removeItem('ykt_ai_api_key');
            }
        } catch (_) {}
        return shared;
    }

    function loadExamAiConfig(requestedProvider) {
        const shared = readSharedAiConfig();
        let own = {};
        try { own = GM_getValue('av_ai_config', {}) || {}; } catch (_) {}
        if (typeof own === 'string') { try { own = JSON.parse(own); } catch (_) { own = {}; } }
        own = migrateLegacyDeepSeekConfig(own);
        const rawProvider = normalizeAiProvider(String(own.provider || shared.aiProvider || (isAiExamHost() ? 'deepseek' : 'zhipu')));
        const selectedProvider = (AI_PROVIDERS[rawProvider] || rawProvider === 'custom') ? rawProvider : 'deepseek';
        requestedProvider = normalizeAiProvider(requestedProvider);
        const provider = requestedProvider && (AI_PROVIDERS[requestedProvider] || requestedProvider === 'custom') ? requestedProvider : selectedProvider;
        const legacyApplies = provider === selectedProvider;
        const saved = own.providerConfigs?.[provider];
        const sharedProfile = provider === 'deepseek' && shared.aiProvider === 'deepseek_v4' ?
            shared.aiProviderConfigs?.deepseek_v4 || shared.aiProviderConfigs?.deepseek :
            shared.aiProviderConfigs?.[provider] || (provider === 'deepseek' ? shared.aiProviderConfigs?.deepseek_v4 : null);
        const active = saved && typeof saved === 'object' ? saved : legacyApplies ? own : {};
        const sharedApplies = provider === normalizeAiProvider(shared.aiProvider);
        const base = {
            provider,
            apiKey: String(active.apiKey ?? sharedProfile?.apiKey ?? (sharedApplies ? shared.aiApiKey : '') ?? '').trim(),
            customUrl: String(active.customUrl ?? sharedProfile?.url ?? (provider === 'custom' && sharedApplies ? shared.aiCustomUrl : '') ?? '').trim(),
            customModel: String(active.customModel ?? sharedProfile?.model ?? (provider === 'custom' && sharedApplies ? shared.aiCustomModel : '') ?? '').trim(),
            model: String(active.model ?? sharedProfile?.model ?? (provider === 'custom' ? active.customModel || (sharedApplies ? shared.aiCustomModel : '') :
                provider === 'deepseek' && shared.aiProvider === 'deepseek_v4' ? 'deepseek-v4-pro' : AI_PROVIDERS[provider]?.model) ?? '').trim(),
            vision: active.vision || 'unknown'
        };
        const profile = getStoredAiProfile(base, own);
        return { ...base, ...profile, provider };
    }

    function saveExamAiConfig(config) {
        const clean = {
            provider: normalizeAiProvider(String(config.provider || 'deepseek')),
            apiKey: String(config.apiKey || '').trim(),
            customUrl: String(config.customUrl || '').trim(),
            customModel: String(config.customModel || '').trim(),
            model: String(config.model || (config.provider === 'deepseek_v4' ? config.customModel || 'deepseek-v4-pro' : '')).trim(),
            vision: ['supported', 'unsupported', 'unknown'].includes(config.vision) ? config.vision : 'unknown'
        };
        const previous = loadExamAiConfig();
        let own = {};
        try { own = GM_getValue('av_ai_config', {}) || {}; } catch (_) {}
        if (typeof own === 'string') { try { own = JSON.parse(own); } catch (_) { own = {}; } }
        own = migrateLegacyDeepSeekConfig(own);
        const identity = aiConfigIdentity(clean);
        const previousIdentity = aiConfigIdentity(previous);
        // 首次从旧版全局配置升级时，先记住原来源，避免保存另一来源后丢失旧 Key。
        own = { ...own, ...clean,
            aiProfiles: { [previousIdentity]: previous, ...(own.aiProfiles || {}), [identity]: clean },
            providerConfigs: { [previous.provider]: previous, ...(own.providerConfigs || {}), [clean.provider]: clean } };
        try { GM_setValue('av_ai_config', own); }
        catch (_) { throw new Error('AI 配置写入失败'); }
        // 学习面板与考试面板共用本脚本的 GM 私有配置，不向课程网页写入 Key。
        cancelGmRequests('exam');
        cancelGmRequests('study');
        cancelGmRequests('manual');
        return clean;
    }

    function getAiEndpoint(ai) {
        const raw = String(ai?.provider === 'custom' ? ai.customUrl || '' : AI_PROVIDERS[normalizeAiProvider(ai?.provider)]?.url || '').trim();
        if (!raw) return '';
        try {
            const endpoint = new URL(raw);
            if (!/^https?:$/.test(endpoint.protocol) || endpoint.username || endpoint.password) return '';
            if (endpoint.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname.toLowerCase())) return '';
            if (ai?.provider !== 'custom') return endpoint.href;
            let path = endpoint.pathname.replace(/\/+$/, '');
            if (!/\/chat\/completions$/i.test(path)) path += /\/(?:v\d+|api\/paas\/v\d+)$/i.test(path) ? '/chat/completions' : '/v1/chat/completions';
            endpoint.pathname = path; endpoint.hash = '';
            return endpoint.href;
        } catch (_) { return ''; }
    }

    function getAiModel(ai) {
        if (ai.provider === 'custom') return String(ai.customModel || '').trim();
        return String(ai.model || (ai.provider === 'deepseek_v4' ? 'deepseek-v4-pro' : AI_PROVIDERS[ai.provider]?.model) || '').trim();
    }

    function parseAiResponseText(json) {
        const choice = json && Array.isArray(json.choices) ? json.choices[0] : null;
        const finishReason = String(choice?.finish_reason || '').toLowerCase();
        if (['length', 'content_filter', 'tool_calls', 'aborted'].includes(finishReason)) {
            return '';
        }
        let content = choice && choice.message ? choice.message.content : (choice && choice.text);
        if (Array.isArray(content)) content = content.map(x => typeof x === 'string' ? x : (x && x.text || '')).join('');
        return String(content || '').trim();
    }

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
                if (/^(?:[A-H]+|[A-H](?:\s*(?:\|\||[,，、;；|/&和与及或]|and|or|\s+)\s*[A-H])+)$/i.test(labels)) {
                    parsed.push(...(labels.replace(/and|or/gi, ' ').match(/[A-H]/gi) || []).map(letter => letter.toUpperCase()));
                } else {
                    const pieces = value.split(/\s*\|\|\s*/).map(piece => piece.trim());
                    if (pieces.some(piece => !piece)) return [];
                    if (type === 3 && /^(?:true|false|正确|错误|对|错|是|否|√|✓|×|✗|t|f)(?:\s*[,，、;；/和与及或]\s*(?:true|false|正确|错误|对|错|是|否|√|✓|×|✗|t|f))+$/i.test(value)) {
                        parsed.push(...value.split(/\s*[,，、;；/和与及或]\s*/));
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
        const provider = AI_PROVIDERS[ai?.provider];
        const value = ai?.vision ?? ai?.visionStatus ?? provider?.vision;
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
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('题图地址不受支持');
        const res = await gmRequest({ method: 'GET', url: url.href, responseType: 'arraybuffer', timeout: 15000, ...answerRequestOptions(requestContext) });
        if (!res || res.status < 200 || res.status >= 300 || !res.response) throw new Error('题图读取失败');
        return imageBytesToDataURL(new Uint8Array(res.response));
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
            const dataURL = await loadQuestionImage(source, requestContext);
            total += Math.ceil(dataURL.length * 3 / 4);
            if (total > 12 * 1024 * 1024) throw new Error('题目图片合计超过 12 MB');
            const labels = [...new Set(descriptors.map(descriptor => {
                const role = descriptor?.role === 'option' && Number.isInteger(descriptor.optionIndex) ? `选项 ${String.fromCharCode(65 + descriptor.optionIndex)}` : '题干';
                const alt = String(descriptor?.alt || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 120);
                return role + (alt ? '：' + alt : '');
            }))];
            parts.push({ type: 'text', text: `图片 ${++index}（${labels.join('；')}）` });
            parts.push({ type: 'image_url', image_url: { url: dataURL } });
        }
        return parts;
    }

    function answerFailure(errorCode, message) {
        // 只返回预设的可操作提示，接口原文可能含密钥、题库 token 或服务端路径。
        log.warn(`[考试] ${message}`);
        return { answers: [], errorCode, message };
    }

    function answerHttpFailure(source, res) {
        if (res?.cancelled) return cancelledAnswer();
        if (!res || !res.status) return answerFailure('NETWORK_ERROR', `${source}请求超时或网络连接失败，本次结果未知。请先检查网络；自动答题请点击本题“重新查询本题”，重新请求可能再次消耗额度。`);
        const status = Number(res.status);
        if (source !== 'AI') {
            const advice = status === 401 || status === 403 ? '题库服务授权异常，请联系管理员。' :
                status === 404 ? '题库服务地址不可用，请联系管理员。' : status === 429 ? '题库服务请求过于频繁，请稍后重试。' :
                status >= 500 ? '题库服务暂时不可用，请稍后重试或联系管理员。' : '请检查题库服务状态或联系管理员。';
            return answerFailure('HTTP_ERROR', `${source}请求失败（HTTP ${status}），${advice}`);
        }
        const advice = status === 401 ? '请检查 API Key 或接口授权。' : status === 403 ? '当前配置无访问权限，请检查授权。' :
            status === 404 ? '请检查接口地址和模型名称。' : status === 429 ? '请求过于频繁或额度不足，请检查额度后稍后重试。' :
            status >= 500 ? '服务暂时不可用，请稍后重试。' : '请检查接口配置与当前模型支持的请求格式。';
        return answerFailure('HTTP_ERROR', `${source}请求失败（HTTP ${status}），${advice}`);
    }

    function answerServiceFailure(source, value) {
        const detail = String(value?.msg || value?.message || value?.error?.message || value?.error || '');
        if (/系统.*(?:积分|配置)|积分池|管理员|upstream|上游/i.test(detail)) return answerFailure('SERVICE_UNAVAILABLE', `${source}服务配置或上游额度异常，请联系管理员。`);
        if (/积分不足|余额不足|need.?recharge|insufficient.*(?:credit|balance)/i.test(detail) || value?.data?.need_recharge) return answerFailure('CREDITS_REQUIRED', `${source}积分不足，请先检查设备余额或激活码。`);
        if (/验证码|verify|验证.*(?:失效|过期|无效)/i.test(detail)) return answerFailure('VERIFY_REQUIRED', `${source}验证已失效，请重新验证后继续答题。`);
        if (/激活|设备.*(?:不存在|无效|未绑定|标识)/i.test(detail)) return answerFailure('ACTIVATION_REQUIRED', `${source}设备或激活状态无效，请检查激活码与设备绑定。`);
        if (/未找到|无答案|暂无答案|未匹配|no\s+answer|not\s+found/i.test(detail)) return answerFailure('ANSWER_NOT_FOUND', `${source}未找到本题答案，已暂停。`);
        return answerFailure('QUERY_REJECTED', `${source}拒绝了本次查询，请检查服务状态或联系管理员。`);
    }

    async function askAiAPI(question, options, type, images = [], requestContext = {}) {
        if (!isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
        const ai = loadExamAiConfig();
        const endpoint = getAiEndpoint(ai);
        const model = getAiModel(ai);
        if (!endpoint || !ai.apiKey || !model) {
            return answerFailure('AI_CONFIG_MISSING', 'AI 配置不完整，请在答案来源与模型设置中填写接口、API Key 和模型名称。');
        }
        const typeName = TYPE_NAMES[type] || '未知题型';
        const reviewHomework = type >= 4 && Boolean(getPolymasHomeworkQuestion());
        const optionLines = (options || []).map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join('\n');
        const hasImages = Array.isArray(images) && images.length > 0;
        if (hasImages) {
            const capability = aiVisionCapability(ai);
            if (capability !== 'supported') {
                return answerFailure(capability === 'unsupported' ? 'VISION_UNSUPPORTED' : 'VISION_UNKNOWN', capability === 'unsupported' ?
                    '当前模型不支持图片输入，请选择支持图片的模型并保存配置后继续答题。' :
                    '当前模型的图片能力尚未确认，请在模型设置中点击“检测图片能力”，通过后保存配置并继续答题。');
            }
        }
        const prompt = [
            reviewHomework ? '你是学习写作辅助助手。请提供供用户审阅的作业提纲和参考草稿。不得声称用户已完成未提供证据的活动，不得编造本人经历、讲座参与、实地调研、数据或附件；缺少的事实必须明确标记为【请补充本人真实信息】。如果任务要求附件或实践证据，列明待用户自行完成和提供的项目，不得假称已上传或已完成。' : '你是学习辅助答题助手。根据题干和选项给出最可能正确的答案。',
            '只输出 JSON，不要解释：单选/判断返回 {"answer":"A"}，只能有一个选项；多选返回 {"answers":["A","C"]}；填空按空格顺序返回 {"answers":["第一空答案","第二空答案"]}；简答返回 {"answer":"答案文本"}。',
            type === 2 && requestContext.blankCount > 0 ? `本题有 ${requestContext.blankCount} 个填空，answers 数组必须恰好包含 ${requestContext.blankCount} 项，每项对应一个空。` : '',
            `题型：${typeName}`, `题干：${formatString(question)}`,
            optionLines ? `选项：\n${optionLines}` : '该题没有显式选项。',
            hasImages ? '题目包含附图，请结合附图作答；无法看清或信息不足时不要猜测。' : ''
        ].join('\n');
        let imageParts = [];
        if (hasImages) {
            try { imageParts = await prepareQuestionImages(images, requestContext); }
            catch (error) {
                if (!isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
                const detail = String(error?.message || '');
                const reason = /超过|为空/.test(detail) ? '题图数量或大小超出限制' : /格式|编码/.test(detail) ? '题图格式或编码不受支持' :
                    /地址/.test(detail) ? '题图地址缺失或不受支持' : '题图读取失败，请检查图片是否加载或登录是否有效';
                return answerFailure('IMAGE_LOAD_FAILED', `${reason}，已暂停本题，未向模型发送不完整的图片题。`);
            }
        }
        if (!isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
        const userContent = hasImages ? [{ type: 'text', text: prompt }, ...imageParts] : prompt;
        const payload = {
            model, temperature: 0.1, max_tokens: type >= 4 ? 800 : 256, stream: false,
            messages: [{ role: 'system', content: '只返回可解析的 JSON，不要输出 Markdown 或解释。' }, { role: 'user', content: userContent }]
        };
        if (AI_PROVIDERS[ai.provider]?.thinking) payload.thinking = { type: AI_PROVIDERS[ai.provider].thinking };
        const canSend = () => {
            if (!isAnswerRequestCurrent(requestContext) || platformSafetyStopped || isVerificationVisible() || hasBlockingPlatformDialog()) return false;
            const selected = loadExamAiConfig();
            return aiConfigIdentity(selected) === aiConfigIdentity(ai) && getAiModel(selected) === model && selected.vision === ai.vision;
        };
        if (!await waitForAiAnswerInterval(canSend) || !canSend()) return cancelledAnswer();
        if (!hasImages && !reviewHomework) aiQuestionCollection.submit(question, options, type, {});
        const res = await gmRequest({
            method: 'POST', url: endpoint,
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${ai.apiKey}` },
            data: JSON.stringify(payload), timeout: 60000, ...answerRequestOptions(requestContext)
        });
        if (!res || res.status < 200 || res.status >= 300) {
            return answerHttpFailure('AI', res);
        }
        try {
            const json = JSON.parse(res.responseText || '{}');
            if (json.error) return answerFailure('AI_API_ERROR', 'AI 接口返回错误，请检查 API Key、模型权限和接口额度后继续答题。');
            const finishReason = String(json?.choices?.[0]?.finish_reason || '').toLowerCase();
            if (finishReason === 'length') return answerFailure('AI_RESPONSE_TRUNCATED', 'AI 输出被长度限制截断，未获得完整答案，请检查模型输出设置或更换模型。');
            if (finishReason === 'content_filter') return answerFailure('AI_RESPONSE_BLOCKED', 'AI 接口过滤了本题输出，未返回可用答案。');
            if (['tool_calls', 'aborted'].includes(finishReason)) return answerFailure('INVALID_RESPONSE', 'AI 未返回完整的文字答案，请检查模型与接口兼容性。');
            const content = parseAiResponseText(json);
            if (!content) return answerFailure('INVALID_RESPONSE', 'AI 接口未返回可读取的答案内容，请检查模型与接口兼容性。');
            const answers = parseAiAnswers(content, { type });
            return answers.length ? { answers, remaining: -1, source: `AI·${AI_PROVIDERS[ai.provider]?.name || '自定义接口'}` } :
                answerFailure('ANSWER_NOT_FOUND', 'AI 未提供有效答案，已暂停本题。');
        } catch (e) {
            return answerFailure('INVALID_RESPONSE', 'AI 接口响应不是有效的答案格式，请检查接口是否兼容 OpenAI 聊天格式。');
        }
    }

    // --- 设备ID ---
    function getDeviceId() {
        let id = GM_getValue('av_device_id', '');
        if (!id) {
            id = 'av_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            GM_setValue('av_device_id', id);
        }
        return id;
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
                checked: '.is-checked, .is-checked input:checked, input:checked',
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

        const ignoredContent = '#autovisor-panel, #av-exam-panel, #av-trial-modal, .to-answer-dialog, .answer-analysis, .analysis, .answer-result, .subject_node, .nodeLab, .optionUl, .el-radio-group, .el-checkbox-group, .radio-view, .checkbox-view, .checkbox-views, .option-list, .option-item, .topic-item, nav, [role="navigation"], button, [role="button"], script, style, template, ' + EXAM_AUXILIARY_CONTEXT;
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
                // 题型
                const typeEl = Array.from(container.querySelectorAll(activeLayout.type)).find(usableContent);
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

                // 将图片限定在正文、正文容器或选项内，排除题号与操作区的装饰图。
                const stemScopes = new Set(qEls);
                if (stemRoot) stemScopes.add(stemRoot);
                const images = extractQuestionImages(container, $optEls, image =>
                    $optEls.some(option => examComposedContains(option, image)) ||
                    !examComposedClosest(image, excludedContent) &&
                    Array.from(stemScopes).some(stem => examComposedContains(stem, image)));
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
        return { answers: [], errorCode: 'REQUEST_CANCELLED', message: '本次查询已取消。若结果尚未返回，请点击“重新查询本题”；重新请求可能再次消耗积分。' };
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

    // 通用答案数组解析
    function parseAnswersFromResult(resultObj, options) {
        if (resultObj?.success !== true || !Array.isArray(resultObj.answers)) return [];
        const raw = resultObj.answers.flat(1);
        if (!raw.length) return [];
        // 越界索引、对象及混合类型不能猜成答案；多空相同答案保留原顺序。
        if (raw.every(value => typeof value === 'number')) {
            if (!Array.isArray(options) || !raw.every(index => Number.isSafeInteger(index) && index >= 0 && index < options.length)) return [];
            return raw.map(index => String(options[index]).trim()).filter(Boolean);
        }
        return raw.every(value => typeof value === 'string' && value.trim()) ? raw.map(value => value.trim()) : [];
    }

    // 本站付费题库：失败和限流均不自动重试，避免重复消耗积分。
    async function askPaidAPI(question, options, type, requestContext = {}) {
        if (!isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
        const deviceId = getDeviceId();
        log.info(`[考试] 发送题目: "${question.slice(0, 40)}..." 选项:${options.length}个`);
        const res = await gmRequest({
            method: 'POST',
            url: scriptApiUrl('/api/question_bank/answer'),
            headers: { 'Content-Type': 'application/json' },
            data: JSON.stringify({
                device_id: deviceId,
                question: question,
                options: options,
                type: String(type),
                location: '智慧树'
            }),
            timeout: 12000,
            ...answerRequestOptions(requestContext),
        });
        if (!isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
        if (!res || res.status !== 200) return answerHttpFailure('付费题库', res);
        try {
            const json = JSON.parse(res.responseText);
            if (!json || typeof json !== 'object') return answerFailure('INVALID_RESPONSE', '付费题库响应格式异常，请联系管理员。');
            if (json.code !== 1) return answerServiceFailure('付费题库', json);
            const result = json.data?.result;
            if (!result || typeof result.success !== 'boolean' || !Array.isArray(result.answers)) return answerFailure('INVALID_RESPONSE', '付费题库响应缺少有效答案字段，请联系管理员。');
            if (!result.success) return answerFailure('ANSWER_NOT_FOUND', '付费题库未找到本题答案，已暂停。');
            const answers = parseAnswersFromResult(result, options);
            if (!answers.length) return answerFailure('INVALID_RESPONSE', '付费题库未返回完整有效答案，已暂停，请检查本题。');
            return { answers, remaining: normalizeCreditBalance(json.data.remaining_credits), source: '付费题库' };
        } catch (e) { return answerFailure('INVALID_RESPONSE', '付费题库响应无法解析，请检查服务状态或联系管理员。'); }
    }

    // 免费题库由本站校验策略与真实会话，不消耗用户题库码积分。
    async function askFreeAPI(question, options, type, requestContext = {}) {
        if (!isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
        const access = await ensureFreeAnswerAccess({ requestGroup: requestContext.group || 'free-answer-access', signal: requestContext.signal });
        if (access.cancelled || !isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
        if (!access.ok) return answerFailure(access.errorCode || 'VERIFY_REQUIRED', access.message || '请先完成免费题库验证。');
        const payload = { device_id: getDeviceId(), question, options, type: String(type), location: '智慧树' };
        if (access.verificationRequired) payload.session_token = getVerifyState().sessionToken;
        const res = await gmRequest({
            method: 'POST',
            url: scriptApiUrl('/api/code/free_answer'),
            headers: { 'Content-Type': 'application/json' },
            data: JSON.stringify(payload),
            timeout: 15000,
            ...answerRequestOptions(requestContext),
        });
        if (res?.cancelled || !isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
        if (res?.status === 401 || res?.status === 403) invalidateFreeAnswerAccess('免费验证已失效，请重新验证后继续。', true);
        if (!res || res.status !== 200) return answerHttpFailure('免费题库', res);
        try {
            const json = JSON.parse(res.responseText);
            if (!json || typeof json !== 'object' || Array.isArray(json)) return answerFailure('INVALID_RESPONSE', '免费题库响应格式异常，请稍后重试。');
            if (json.code !== 1) {
                const failure = answerServiceFailure('免费题库', json);
                if (failure.errorCode === 'VERIFY_REQUIRED') invalidateFreeAnswerAccess('免费验证已失效，请重新验证后继续。', true);
                return failure;
            }
            const result = json.data?.result;
            if (!result || typeof result.success !== 'boolean' || !Array.isArray(result.answers)) return answerFailure('INVALID_RESPONSE', '免费题库响应缺少有效答案结果，请联系管理员。');
            if (!result.success) return answerFailure('ANSWER_NOT_FOUND', '免费题库未找到本题答案，已暂停。');
            const answers = parseAnswersFromResult(result, options);
            if (answers.length > 0) {
                return { answers, remaining: -1, source: '免费题库' };
            }
            return answerFailure('ANSWER_NOT_FOUND', '免费题库未找到本题答案，已暂停。');
        } catch (e) { return answerFailure('INVALID_RESPONSE', '免费题库响应无法解析，请检查服务状态后重试。'); }
    }

    // --- 当前题库模式: 'free' 或 'paid' ---
    let examMode = GM_getValue('av_exam_mode', isAiExamHost() ? 'ai' : 'free');
    if (!['free', 'paid', 'ai'].includes(examMode)) examMode = isAiExamHost() ? 'ai' : 'free';

    function setExamMode(mode) {
        if (!['ai', 'free', 'paid'].includes(mode)) return;
        if (examMode !== mode && examRun) {
            stopExamAutomation('答题来源已切换，请点击开始答题');
            config.autoExam = false;
            saveConfig(config);
        }
        examMode = mode;
        GM_setValue('av_exam_mode', mode);
    }

    // --- 免费验证码相关 ---
    let freeAnswerPolicy = { required: true, aiRequired: true, qrcodeUrl: '', expiresAt: 0, known: false };
    let freeAnswerAccess = { allowed: false, required: true, expiresAt: 0, identity: '', message: '' };
    let freeAnswerPolicyPending = null, freeAnswerCheckSerial = 0, freeAnswerVerifyPending = false;
    let freeAnswerWatcherDispose = null;
    const freeAnswerChecks = new Map();
    const freeAnswerQrStates = new Map();

    function freeAnswerDeadline(value) {
        if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) return 0;
        const until = Number(value);
        return Number.isSafeInteger(until) && until > Date.now() / 1000 ? until : 0;
    }

    function getVerifyState() {
        const empty = { schemaVersion: 2, scope: 'free-answer', deviceId: getDeviceId(), sessionToken: '', validUntil: 0 };
        const raw = GM_getValue('av_verify_state', null);
        // 原稿只有本地倒计时，不能把它当成本站真实会话；设备ID和其他配置保留。
        if (!raw || raw.schemaVersion !== 2) {
            try { GM_setValue('av_verify_state', empty); } catch (_) {}
            return empty;
        }
        if (raw.scope !== 'free-answer' || raw.deviceId !== empty.deviceId || typeof raw.sessionToken !== 'string' ||
            !raw.sessionToken || raw.sessionToken.length > 4096 || !Number.isSafeInteger(raw.validUntil)) return empty;
        return { ...empty, sessionToken: raw.sessionToken, validUntil: raw.validUntil };
    }
    function setVerifyState(state) {
        const token = typeof state?.sessionToken === 'string' ? state.sessionToken.trim() : '';
        const until = freeAnswerDeadline(state?.validUntil);
        GM_setValue('av_verify_state', { schemaVersion: 2, scope: 'free-answer', deviceId: getDeviceId(),
            sessionToken: token && token.length <= 4096 && until ? token : '', validUntil: token && token.length <= 4096 && until ? until : 0 });
    }

    function freeAnswerSessionIdentity() {
        const state = getVerifyState();
        return JSON.stringify([getDeviceId(), state.sessionToken, state.validUntil]);
    }

    function freeAnswerVerificationRequired() {
        return !(freeAnswerPolicy.known && freeAnswerPolicy.expiresAt > Date.now() && freeAnswerPolicy.required === false);
    }

    function isVerifyValid() {
        const state = getVerifyState();
        const required = freeAnswerVerificationRequired();
        return freeAnswerPolicy.expiresAt > Date.now() && freeAnswerAccess.allowed && freeAnswerAccess.expiresAt > Date.now() &&
            freeAnswerAccess.required === required && (!required || freeAnswerAccess.identity === freeAnswerSessionIdentity() &&
                Boolean(state.sessionToken) && state.validUntil > Date.now() / 1000);
    }

    function invalidateFreeAnswerAccess(message, clearSession = false) {
        const wasAllowed = freeAnswerAccess.allowed;
        freeAnswerAccess = { allowed: false, required: true, expiresAt: 0, identity: '', message };
        if (clearSession) { try { setVerifyState({}); } catch (_) {} }
        if (wasAllowed) {
            if (getStudyAnswerMode() === 'free') invalidateStudyExerciseAnswer();
            if (examMode === 'free' && examRun) {
                config.autoExam = false;
                saveConfig(config);
                stopExamAutomation(message, { preserveProgress: true });
            }
        }
        refreshFreeAnswerVerificationUI();
    }

    function freeAnswerSafeQrUrl(value) {
        if (typeof value !== 'string' || !value || value.length > 2048 || /[\u0000-\u0020\u007f\\]/.test(value)) return '';
        try {
            const url = new URL(value, SCRIPT_BASE + '/');
            return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url.href : '';
        } catch (_) { return ''; }
    }

    async function refreshFreeAnswerPolicy(force = false) {
        if (freeAnswerPolicyPending) return freeAnswerPolicyPending;
        if (!force && freeAnswerPolicy.expiresAt > Date.now()) return freeAnswerPolicy;
        const request = (async () => {
            const response = await gmRequest({ method: 'GET', url: scriptApiUrl('/api/code/config'), timeout: 8000,
                anonymous: true, requestGroup: 'free-answer-policy', headers: { Accept: 'application/json' } });
            if (response?.cancelled) return { ...freeAnswerPolicy, cancelled: true };
            let next = { required: true, aiRequired: true, qrcodeUrl: '', expiresAt: Date.now() + 10000, known: false };
            try {
                const json = JSON.parse(response?.responseText || '');
                const data = json?.data;
                if (response?.status === 200 && json.code === 1 && data?.scopes && typeof data.scopes === 'object' && !Array.isArray(data.scopes)) {
                    const seconds = typeof data.refresh_after === 'number' && Number.isFinite(data.refresh_after) ? Math.min(60, Math.max(1, data.refresh_after)) : 60;
                    next = { required: data.scopes['free-answer'] !== false, aiRequired: data.scopes['ai-unlock'] !== false, qrcodeUrl: freeAnswerSafeQrUrl(data.qrcode_url),
                        expiresAt: Date.now() + seconds * 1000, known: true };
                }
            } catch (_) {}
            freeAnswerPolicy = next;
            refreshFreeAnswerVerificationUI();
            refreshAiUnlockUI();
            return next;
        })();
        freeAnswerPolicyPending = request;
        try { return await request; }
        finally { if (freeAnswerPolicyPending === request) freeAnswerPolicyPending = null; }
    }

    async function ensureFreeAnswerAccess({ force = false, requestGroup = 'free-answer-access', signal } = {}) {
        const cancelled = () => ({ ok: false, verificationRequired: true, cancelled: true, message: '验证检查已取消。' });
        if (signal?.aborted) return cancelled();
        const policy = await refreshFreeAnswerPolicy(force);
        if (policy.cancelled || signal?.aborted) return cancelled();
        if (!force && isVerifyValid()) return { ok: true, verificationRequired: freeAnswerAccess.required };
        const state = getVerifyState();
        if (freeAnswerVerificationRequired() && (!state.sessionToken || !freeAnswerDeadline(state.validUntil))) {
            const message = '免费题库需要验证，请输入当前小程序的4位验证码。';
            invalidateFreeAnswerAccess(message);
            return { ok: false, verificationRequired: true, errorCode: 'VERIFY_REQUIRED', message };
        }
        const identity = freeAnswerSessionIdentity();
        const key = identity;
        if (freeAnswerChecks.has(key)) {
            const result = await freeAnswerChecks.get(key);
            return signal?.aborted ? cancelled() : result;
        }
        const serial = ++freeAnswerCheckSerial;
        const request = (async () => {
            const payload = { scope: 'free-answer', device_id: getDeviceId() };
            if (state.sessionToken) payload.session_token = state.sessionToken;
            const response = await gmRequest({ method: 'POST', url: scriptApiUrl('/api/code/check_session'),
                headers: { 'Content-Type': 'application/json' }, data: JSON.stringify(payload), timeout: 10000, requestGroup: 'free-answer-policy' });
            if (response?.cancelled || serial !== freeAnswerCheckSerial || identity !== freeAnswerSessionIdentity()) return cancelled();
            if (response?.status === 401 || response?.status === 403) {
                const message = '免费验证已失效，请重新验证后继续。';
                invalidateFreeAnswerAccess(message, true);
                return { ok: false, verificationRequired: true, errorCode: 'VERIFY_REQUIRED', message };
            }
            try {
                const json = JSON.parse(response?.responseText || '');
                const data = json?.data;
                if (response?.status === 200 && json.code === 1 && data?.valid === true && data.scope === 'free-answer') {
                    const required = data.verification_required;
                    const until = required === true ? Math.min(state.validUntil, freeAnswerDeadline(data.valid_until)) : 0;
                    if (required === false || required === true && state.sessionToken && until > Date.now() / 1000) {
                        if (required && until !== state.validUntil) setVerifyState({ sessionToken: state.sessionToken, validUntil: until });
                        freeAnswerPolicy = { ...freeAnswerPolicy, required, known: true,
                            expiresAt: Math.min(freeAnswerPolicy.expiresAt, Date.now() + 60000) };
                        freeAnswerAccess = { allowed: true, required, identity: freeAnswerSessionIdentity(), message: '',
                            expiresAt: Math.min(freeAnswerPolicy.expiresAt, Date.now() + 60000, required ? until * 1000 : Infinity) };
                        refreshFreeAnswerVerificationUI();
                        return { ok: true, verificationRequired: required };
                    }
                }
                const rejected = response?.status === 200 && (json?.code === 0 || data?.valid === false);
                const message = rejected ? '免费验证已失效，请重新验证后继续。' : '免费验证检查失败，请检查网络后重试。';
                invalidateFreeAnswerAccess(message, rejected);
                return { ok: false, verificationRequired: freeAnswerVerificationRequired(), errorCode: rejected ? 'VERIFY_REQUIRED' : 'NETWORK_ERROR', message };
            } catch (_) {
                const message = '免费验证检查失败，请检查网络后重试。';
                invalidateFreeAnswerAccess(message);
                return { ok: false, verificationRequired: freeAnswerVerificationRequired(), errorCode: 'NETWORK_ERROR', message };
            }
        })();
        freeAnswerChecks.set(key, request);
        try {
            const result = await request;
            return signal?.aborted ? cancelled() : result;
        }
        finally { if (freeAnswerChecks.get(key) === request) freeAnswerChecks.delete(key); }
    }

    async function verifyCode(code) {
        if (!/^\d{4}$/.test(String(code || ''))) return { ok: false, msg: '请输入4位数字验证码。' };
        if (freeAnswerVerifyPending) return { ok: false, msg: '正在验证，请稍候。' };
        freeAnswerVerifyPending = true;
        try {
            const policy = await refreshFreeAnswerPolicy();
            if (policy.cancelled) return { ok: false, msg: '验证已取消，请重新开始后操作。' };
            const res = await gmRequest({ method: 'POST', url: scriptApiUrl('/api/code/verify'),
                headers: { 'Content-Type': 'application/json' },
                data: JSON.stringify({ code: String(code), scope: 'free-answer', device_id: getDeviceId() }),
                timeout: 10000, requestGroup: 'free-answer-verification' });
            if (res?.cancelled) return { ok: false, msg: '验证已取消；验证码可能已使用，请先重新检查会话。' };
            if (!res || res.status !== 200) return { ok: false, msg: '验证请求失败；验证码可能已使用，请稍后检查会话，不自动重复提交。' };
            const json = JSON.parse(res.responseText);
            const data = json?.data;
            const until = freeAnswerDeadline(data?.valid_until);
            if (json.code === 1 && data?.valid === true && data.scope === 'free-answer' && data.verification_required === true &&
                typeof data.session_token === 'string' && data.session_token.trim() && data.session_token.length <= 4096 && until) {
                setVerifyState({ sessionToken: data.session_token, validUntil: until });
                freeAnswerCheckSerial++;
                const required = freeAnswerVerificationRequired();
                freeAnswerAccess = { allowed: true, required, identity: freeAnswerSessionIdentity(), message: '',
                    expiresAt: Math.min(freeAnswerPolicy.expiresAt, Date.now() + 60000, required ? until * 1000 : Infinity) };
                refreshFreeAnswerVerificationUI();
                return { ok: true, msg: `验证成功，有效期至 ${new Date(until * 1000).toLocaleString()}` };
            }
            return { ok: false, msg: json.code === 1 ? '验证响应缺少真实会话或有效期限，请联系管理员。' : '验证码无效、已使用或已过期，请重新获取。' };
        } catch { return { ok: false, msg: '验证响应无效或无法保存，请稍后重试。' }; }
        finally { freeAnswerVerifyPending = false; }
    }

    const aiUnlockStorageKey = 'av_ai_unlock_session';
    const aiAnswerLastCallKey = 'av_ai_last_answer_at';
    const aiLockedInterval = 35000;
    const aiUnlockedInterval = 1500;
    let aiUnlockChecked = null;
    let aiUnlockCheck = null;
    let aiUnlockVerifying = false;
    let aiUnlockNotice = '';
    let lastAiAnswerAt = 0;

    function aiUnlockControlsMarkup(prefix) {
        const buttonClass = prefix === 'ae' ? 'ae-btn' : 'av-btn';
        const inputClass = prefix === 'ae' ? 'ae-input' : 'av-ai-input';
        return `<label><input type="checkbox" data-ai-question-collection> 收录 AI 搜题题目</label><p class="av-model-status">默认开启。使用 AI 搜题时，会将文字题干、选项和题型提交到脚本管理站的自建题库。取消勾选即可关闭。</p><details class="av-ai-unlock" data-ai-unlock>
            <summary>AI 限速验证 <span data-ai-unlock-badge></span></summary>
            <p data-ai-unlock-status role="status"></p>
            <div data-free-answer-inputs>
                <a data-free-answer-qr-link target="_blank" rel="noopener noreferrer"><img data-free-answer-qr alt="扫码获取验证码" hidden loading="lazy"></a>
                <p data-free-answer-qr-hint role="status"></p>
                <div class="av-ai-unlock-fields">
                    <input class="${inputClass}" type="text" data-ai-unlock-code aria-label="AI 限速验证码" inputmode="numeric" placeholder="输入 4 位验证码" maxlength="4" autocomplete="one-time-code">
                    <button class="${buttonClass}" type="button" data-ai-unlock-button>验证</button>
                </div>
            </div>
        </details>`;
    }

    function getAiUnlockSession() {
        const session = GM_getValue(aiUnlockStorageKey, null);
        if (!session || session.device !== getDeviceId() || !freeAnswerDeadline(session.until) ||
            typeof session.token !== 'string' || !session.token || session.token.length > 4096) return null;
        return session;
    }

    function isAiUnlockActive() {
        if (!freeAnswerPolicy.known || freeAnswerPolicy.expiresAt <= Date.now()) return false;
        if (!freeAnswerPolicy.aiRequired) return true;
        const session = getAiUnlockSession();
        return !!session && aiUnlockChecked?.token === session.token && aiUnlockChecked.device === session.device &&
            aiUnlockChecked.until > Date.now() / 1000 && aiUnlockChecked.expiresAt > Date.now();
    }

    async function refreshAiUnlock() {
        const policy = await refreshFreeAnswerPolicy();
        if (policy.cancelled || isAiUnlockActive()) return;
        const session = getAiUnlockSession();
        if (!policy.known || !session) return;
        if (aiUnlockCheck?.token === session.token && aiUnlockCheck.device === session.device) return aiUnlockCheck.promise;
        const check = { token: session.token, device: session.device, promise: null };
        aiUnlockCheck = check;
        aiUnlockChecked = null;
        check.promise = (async () => {
            const response = await gmRequest({ method: 'POST', url: scriptApiUrl('/api/code/check_session'),
                headers: { 'Content-Type': 'application/json' },
                data: JSON.stringify({ scope: 'ai-unlock', device_id: session.device, session_token: session.token }),
                timeout: 8000, requestGroup: 'free-answer-policy' });
            const current = getAiUnlockSession();
            if (aiUnlockCheck !== check || response?.cancelled || current?.token !== session.token || current?.device !== session.device) return;
            try {
                const denied = response?.status === 401 || response?.status === 403;
                const result = response?.status === 200 ? JSON.parse(response.responseText || 'null') : null;
                const data = result?.data;
                const until = freeAnswerDeadline(data?.valid_until);
                if (result?.code === 1 && data?.valid === true &&
                    data.scope === 'ai-unlock' && data.verification_required === true && until) {
                    aiUnlockChecked = { ...session, until: Math.min(session.until, until),
                        expiresAt: Math.min(policy.expiresAt, session.until * 1000, until * 1000, Date.now() + 30000) };
                    aiUnlockNotice = '';
                } else if (denied || data?.valid === false) {
                    GM_setValue(aiUnlockStorageKey, null);
                    aiUnlockNotice = '验证会话已失效，请重新验证。';
                }
            } catch (_) {
                // 网络或格式异常保持限速，下一次刷新时复核。
            }
        })();
        try { await check.promise; }
        finally {
            if (aiUnlockCheck === check) aiUnlockCheck = null;
            refreshAiUnlockUI();
        }
    }

    function refreshAiUnlockUI() {
        const unlocked = isAiUnlockActive();
        const policyKnown = freeAnswerPolicy.known && freeAnswerPolicy.expiresAt > Date.now();
        for (const panel of document.querySelectorAll('[data-ai-unlock]')) {
            const badge = panel.querySelector('[data-ai-unlock-badge]');
            badge.textContent = unlocked ? (freeAnswerPolicy.aiRequired ? '已解锁' : '免验证') : '限速中';
            badge.dataset.unlocked = String(unlocked);
            panel.querySelector('[data-ai-unlock-status]').textContent = unlocked ? 'AI 答题请求至少间隔 1.5 秒。' :
                (aiUnlockNotice || 'AI 答题请求至少间隔 35 秒，验证后可加速。');
            panel.querySelector('[data-free-answer-inputs]').hidden = unlocked;
            panel.querySelector('[data-ai-unlock-button]').disabled = aiUnlockVerifying || unlocked;
            panel.querySelector('[data-ai-unlock-code]').disabled = aiUnlockVerifying || unlocked;
            const image = panel.querySelector('[data-free-answer-qr]');
            if (panel.open && !panel.closest('[hidden]') && !unlocked) {
                paintFreeAnswerQr(image, policyKnown ? freeAnswerPolicy.qrcodeUrl : '');
            }
        }
    }

    function mountAiUnlock(root) {
        aiQuestionCollection.mount(root.querySelector('[data-ai-question-collection]'));
        const panel = root.querySelector('[data-ai-unlock]');
        if (!panel) return;
        const input = panel.querySelector('[data-ai-unlock-code]');
        const button = panel.querySelector('[data-ai-unlock-button]');
        panel.addEventListener('toggle', async () => {
            if (!panel.open) return;
            await refreshAiUnlock();
            refreshAiUnlockUI();
        });
        input.addEventListener('keydown', event => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            button.click();
        });
        button.addEventListener('click', async () => {
            if (aiUnlockVerifying || isAiUnlockActive()) return;
            const code = input.value.trim();
            if (!/^\d{4}$/.test(code)) {
                aiUnlockNotice = '请输入 4 位数字验证码。';
                refreshAiUnlockUI();
                input.focus();
                return;
            }
            aiUnlockVerifying = true;
            aiUnlockNotice = '正在验证…';
            refreshAiUnlockUI();
            try {
                const device = getDeviceId();
                const policy = await refreshFreeAnswerPolicy();
                if (policy.cancelled) throw new Error();
                if (isAiUnlockActive()) {
                    aiUnlockNotice = '';
                    return;
                }
                const response = await gmRequest({ method: 'POST', url: scriptApiUrl('/api/code/verify'),
                    headers: { 'Content-Type': 'application/json' },
                    data: JSON.stringify({ code, device_id: device, scope: 'ai-unlock' }),
                    timeout: 10000, requestGroup: 'ai-unlock-verification' });
                const result = JSON.parse(response?.responseText || 'null');
                const data = result?.data;
                const until = freeAnswerDeadline(data?.valid_until);
                const token = typeof data?.session_token === 'string' ? data.session_token.trim() : '';
                if (response?.status === 200 && result?.code === 1 && data?.valid === true &&
                    data.scope === 'ai-unlock' && data.verification_required === true && token && token.length <= 4096 && until) {
                    const session = { device, token, until };
                    GM_setValue(aiUnlockStorageKey, session);
                    aiUnlockChecked = { ...session, expiresAt: Math.min(policy.expiresAt, until * 1000, Date.now() + 30000) };
                    input.value = '';
                    aiUnlockNotice = '';
                } else {
                    aiUnlockNotice = response?.status === 400 || response?.status === 200
                        ? '验证码无效、已用过或已过期，请重新获取。' : '暂时无法验证，AI 答题仍处于限速状态。';
                }
            } catch (_) {
                aiUnlockNotice = '暂时无法验证，AI 答题仍处于限速状态。';
            } finally {
                aiUnlockVerifying = false;
                refreshAiUnlockUI();
            }
        });
        refreshAiUnlockUI();
        if (getAiUnlockSession()) void refreshAiUnlock();
    }

    async function waitForAiAnswerInterval(canSend) {
        if (!canSend()) return false;
        let lastSeconds = -1;
        await refreshAiUnlock();
        while (canSend()) {
            if (freeAnswerPolicy.expiresAt <= Date.now() ||
                getAiUnlockSession() && aiUnlockChecked?.expiresAt > 0 && aiUnlockChecked.expiresAt <= Date.now()) {
                await refreshAiUnlock();
                if (!canSend()) return false;
            }
            const unlocked = isAiUnlockActive();
            const now = Date.now();
            const savedLast = Number(GM_getValue(aiAnswerLastCallKey, 0)) || 0;
            if (lastAiAnswerAt > now) lastAiAnswerAt = now;
            const lastAt = Math.max(lastAiAnswerAt, savedLast <= now ? savedLast : 0);
            const waitMs = lastAt ? lastAt + (unlocked ? aiUnlockedInterval : aiLockedInterval) - now : 0;
            if (waitMs <= 0) {
                lastAiAnswerAt = now;
                try { GM_setValue(aiAnswerLastCallKey, now); } catch (_) {}
                return true;
            }
            const seconds = Math.ceil(waitMs / 1000);
            if (lastSeconds !== seconds) {
                lastSeconds = seconds;
                const message = unlocked ? `AI 冷却中，${seconds} 秒后继续` : `AI 限速中，${seconds} 秒后继续（验证后加速）`;
                updatePanelStatus(message);
                if (getRuntimePageMode() === 'exam' && $('#ae-auto-status')) $('#ae-auto-status').textContent = message;
            }
            await sleep(Math.min(250, waitMs));
        }
        return false;
    }

    function releaseFreeAnswerQr(image) {
        const state = freeAnswerQrStates.get(image);
        if (state?.objectUrl) URL.revokeObjectURL(state.objectUrl);
        freeAnswerQrStates.delete(image);
        image.removeAttribute('src');
        image.hidden = true;
        image.closest('a[data-free-answer-qr-link]')?.removeAttribute('href');
    }

    async function paintFreeAnswerQr(image, url) {
        const previous = freeAnswerQrStates.get(image);
        if (previous?.url === url && (!previous.retryAt || previous.retryAt > Date.now())) return;
        releaseFreeAnswerQr(image);
        const state = { url, objectUrl: '', retryAt: 0 };
        freeAnswerQrStates.set(image, state);
        const box = image.closest('[data-free-answer-inputs]');
        const hint = box?.querySelector('[data-free-answer-qr-hint]');
        const fail = text => {
            if (freeAnswerQrStates.get(image) !== state) return;
            image.hidden = true;
            state.retryAt = Date.now() + 30000;
            if (hint) hint.textContent = text;
        };
        if (!url) { if (hint) hint.textContent = '小程序码尚未配置，请联系管理员获取验证码。'; return; }
        if (hint) hint.textContent = '正在读取小程序码…';
        const source = new URL(url);
        if (source.protocol === 'http:' && source.origin !== new URL(SCRIPT_BASE).origin) {
            fail('小程序码需使用本站上传图片或 HTTPS 地址。');
            return;
        }
        const response = await gmRequest({ method: 'GET', url, responseType: 'blob', timeout: 15000,
            anonymous: true, requestGroup: 'free-answer-policy' });
        if (!image.isConnected || freeAnswerQrStates.get(image) !== state) return;
        if (response?.cancelled) { freeAnswerQrStates.delete(image); return; }
        const blob = response?.response;
        const finalUrl = freeAnswerSafeQrUrl(response?.finalUrl || url);
        const mime = String(blob?.type || '').split(';')[0].toLowerCase();
        if (response?.status !== 200 || !finalUrl || source.protocol === 'http:' && new URL(finalUrl).origin !== source.origin ||
            !blob || !['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(mime) || !Number.isFinite(blob.size) || blob.size < 1 || blob.size > 5 * 1024 * 1024) {
            fail('小程序码加载失败，请稍后重试或联系管理员。');
            return;
        }
        try {
            state.objectUrl = URL.createObjectURL(blob);
            image.src = state.objectUrl;
            image.hidden = false;
            const link = image.closest('a[data-free-answer-qr-link]');
            if (link) link.href = state.objectUrl;
            if (hint) hint.textContent = '扫码按小程序提示获取4位验证码。';
            image.addEventListener('error', () => fail('小程序码无法显示，请联系管理员。'), { once: true });
        } catch (_) { fail('小程序码无法显示，请联系管理员。'); }
    }

    function refreshFreeAnswerVerificationUI() {
        const required = freeAnswerVerificationRequired();
        const valid = isVerifyValid();
        const state = getVerifyState();
        const status = !required ? valid ? '当前免费题库无需四位验证码。' : freeAnswerAccess.message || '正在确认免费题库策略…' :
            valid ? `已验证，有效期至 ${new Date(state.validUntil * 1000).toLocaleString()}` :
                freeAnswerAccess.message || (state.validUntil > 0 && state.validUntil <= Date.now() / 1000 ? '验证码会话已到期，请重新验证。' :
                    state.sessionToken ? '正在复核免费题库会话…' : '尚未验证，请输入4位数字验证码。');
        for (const area of document.querySelectorAll('[data-free-answer-verification]')) {
            const pending = area.dataset.freeAnswerPending === 'true';
            for (const box of area.querySelectorAll('[data-free-answer-inputs]')) box.hidden = !required;
            for (const element of area.querySelectorAll('[data-free-answer-status]')) {
                element.textContent = status;
                element.style.color = valid ? '#86efac' : '#cbd5e1';
            }
            for (const input of area.querySelectorAll('[data-free-answer-code]')) input.disabled = pending || valid || !required;
            for (const button of area.querySelectorAll('[data-free-answer-verify-button]')) button.disabled = pending || valid || !required;
            for (const image of area.querySelectorAll('img[data-free-answer-qr]')) {
                if (required) paintFreeAnswerQr(image, freeAnswerPolicy.expiresAt > Date.now() ? freeAnswerPolicy.qrcodeUrl : '');
                else releaseFreeAnswerQr(image);
            }
        }
        for (const image of freeAnswerQrStates.keys()) if (!image.isConnected) releaseFreeAnswerQr(image);
    }

    function startFreeAnswerPolicyWatcher() {
        freeAnswerWatcherDispose?.();
        const generation = taskGeneration;
        let disposed = false, pending = false;
        const tick = async (force = false) => {
            if (disposed) return;
            if (generation !== taskGeneration) { dispose(); return; }
            if (pending) return;
            pending = true;
            const now = Date.now();
            const refreshAhead = freeAnswerPolicy.expiresAt > now && freeAnswerPolicy.expiresAt <= now + 30000 ||
                freeAnswerAccess.allowed && freeAnswerAccess.expiresAt <= now + 30000;
            try {
                await Promise.allSettled([
                    ensureFreeAnswerAccess({ force: force || refreshAhead, requestGroup: 'free-answer-policy' }),
                    refreshAiUnlock()
                ]);
            } finally {
                pending = false;
                if (!disposed) {
                    refreshFreeAnswerVerificationUI();
                    refreshAiUnlockUI();
                }
            }
        };
        const onResume = () => { if (document.visibilityState !== 'hidden') tick(true); };
        const timer = setInterval(() => tick(), 15000);
        const dispose = () => {
            if (disposed) return;
            disposed = true;
            clearInterval(timer);
            timers = timers.filter(id => id !== timer);
            window.removeEventListener('focus', onResume);
            window.removeEventListener('pageshow', onResume);
            document.removeEventListener('visibilitychange', onResume);
            window.removeEventListener('pagehide', dispose);
            cancelGmRequests('free-answer-policy');
            aiUnlockCheck = null;
            aiUnlockChecked = null;
            freeAnswerCheckSerial++;
            freeAnswerPolicyPending = null;
            freeAnswerPolicy = { ...freeAnswerPolicy, expiresAt: 0 };
            freeAnswerAccess = { ...freeAnswerAccess, expiresAt: 0 };
            for (const image of [...freeAnswerQrStates.keys()]) releaseFreeAnswerQr(image);
            if (freeAnswerWatcherDispose === dispose) freeAnswerWatcherDispose = null;
        };
        timers.push(timer);
        window.addEventListener('focus', onResume);
        window.addEventListener('pageshow', onResume);
        document.addEventListener('visibilitychange', onResume);
        window.addEventListener('pagehide', dispose);
        freeAnswerWatcherDispose = dispose;
        tick(true);
        return dispose;
    }

    // 综合搜索：考试沿用考试模式，助教显式传入自己的来源，避免串用/意外扣费。
    async function searchAnswer(question, options, type, mode = examMode, images = [], requestContext = {}) {
        if (!isAnswerRequestCurrent(requestContext)) return cancelledAnswer();
        if (!['ai', 'free', 'paid'].includes(mode)) return answerFailure('INVALID_SOURCE', '请选择有效的答案来源后开始答题。');
        const cleanQ = formatString(question);
        if (!cleanQ || cleanQ.length < 4) return answerFailure('QUESTION_INCOMPLETE', '未读取到完整题干，请等待题目加载或检查页面后继续答题。');
        const cleanOpts = (options || []).map(o => formatString(o));

        if (mode !== 'ai' && getPolymasHomeworkQuestion() && cleanQ.length > 1200) {
            return answerFailure('LONG_HOMEWORK_SOURCE', '这份实践作业要求较长，题库不适合直接生成完整作业。请自行选择并配置 AI 来源辅助整理，结合本人经历和附件要求审阅后手动提交；脚本不会自动切换来源。');
        }
        if (mode !== 'ai' && new TextEncoder().encode(cleanQ).length > 20000) {
            return answerFailure('QUESTION_TOO_LONG', '题干超过题库接口支持的长度。请自行选择 AI 来源辅助整理，或直接在平台完成本题；脚本未切换来源。');
        }

        if (Array.isArray(images) && images.length && mode !== 'ai') {
            return answerFailure('IMAGE_SOURCE_UNSUPPORTED', '本题包含图片或公式图片，当前免费/付费题库不支持图片识别。请手动选择支持图片的 AI 模型并保存配置后继续答题。');
        }

        if (mode === 'ai') {
            return askAiAPI(cleanQ, cleanOpts, type, images, requestContext);
        }

        if (mode === 'paid') {
            // 付费模式
            log.info('[考试] 正在查询付费题库...');
            const paidResult = await askPaidAPI(cleanQ, cleanOpts, type, requestContext);
            if (paidResult && paidResult.answers.length > 0) {
                log.success(`[考试] 付费题库找到答案${paidResult.remaining === null ? '' : ` (余${paidResult.remaining}积分)`}`);
                updateCreditsDisplay(paidResult.remaining);
                return paidResult;
            }
            return paidResult;
        } else {
            // 免费模式
            const access = await ensureFreeAnswerAccess({ requestGroup: requestContext.group || 'answer', signal: requestContext.signal });
            if (!isAnswerRequestCurrent(requestContext) || access.cancelled) return cancelledAnswer();
            if (!access.ok) return answerFailure(access.errorCode || 'VERIFY_REQUIRED', access.message);
            log.info('[考试] 正在查询免费题库...');
            const freeResult = await askFreeAPI(cleanQ, cleanOpts, type, requestContext);
            if (freeResult && freeResult.answers.length > 0) {
                log.success('[考试] 免费题库找到答案');
                return freeResult;
            }
            return freeResult;
        }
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
        for (const answer of answers) {
            // 判断题先按真/假含义找选项，不能假定 A=正确；单独 A/B 仍指选项位置。
            const answerTruth = Number(q.type) === 3 ? truth(answer) : null;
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

    function isExamOptionChecked(q, element) {
        try { if (q.isChecked?.(element)) return true; } catch (_) {}
        if (isExerciseChoiceSelected(element)) return true;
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
            if (node.closest('#autovisor-panel, #av-exam-panel, ' + EXAM_AUXILIARY_CONTEXT)) continue;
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
        // 普通课仍从正文触发原生选项事件，外层标签仅用作状态和禁用检查的边界。
        const activateOption = index => {
            const option = options[index];
            const target = option.matches('.nodeLab') ? option.querySelector('.node_detail') || option : option;
            return activateExerciseChoice(target, q.el);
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

    // --- 积分管理 ---
    function normalizeCreditBalance(value) {
        if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) return null;
        const credits = Number(value);
        return Number.isSafeInteger(credits) && credits >= 0 ? credits : null;
    }

    function updateCreditsDisplay(credits) {
        const balance = normalizeCreditBalance(credits);
        if (balance === null) return false;
        document.querySelectorAll('#ae-credits, #av-study-credits').forEach(el => {
            el.textContent = String(balance);
        });
        return true;
    }

    async function queryCredits() {
        const url = new URL(scriptApiUrl('/api/question_bank/credits'));
        url.searchParams.set('device_id', getDeviceId());
        const res = await gmRequest({
            method: 'GET',
            url: url.href,
            requestGroup: 'credits',
            timeout: 8000,
        });
        if (!res || res.status !== 200) return { ok: false, msg: '余额查询失败，未更新显示，请检查网络后重试。' };
        try {
            const json = JSON.parse(res.responseText);
            if (json.code === 1 && json.data) {
                const credits = normalizeCreditBalance(json.data.remaining_credits);
                if (credits !== null) return { ok: true, credits };
            }
        } catch { }
        return { ok: false, msg: '服务未返回有效余额，未更新显示，请稍后重试。' };
    }

    async function activateCode(code) {
        const value = String(code ?? '').trim();
        if (!value || value.length > 64) return { ok: false, msg: '请输入完整积分码（不超过64个字符）。' };
        const res = await gmRequest({
            method: 'POST',
            url: scriptApiUrl('/api/question_bank/activate'),
            headers: { 'Content-Type': 'application/json' },
            data: JSON.stringify({ code: value, device_id: getDeviceId() }),
            requestGroup: 'credit-activation',
            timeout: 10000,
        });
        if (!res || res.status !== 200) return { ok: false, msg: '未能确认激活结果，请查询余额和激活记录后再操作。' };
        try {
            const json = JSON.parse(res.responseText);
            if (json?.code !== 1 || json.data?.valid !== true) {
                const detail = typeof json?.msg === 'string' ? json.msg : '';
                const msg = /设备.*(?:限制|数量|达到)/.test(detail) ? '积分码已达到设备数量限制，请检查绑定设备。' :
                    /过期/.test(detail) ? '积分码已过期。' : /积分.*用完/.test(detail) ? '积分码内积分已用完。' :
                    /不存在|无效|停用/.test(detail) ? '积分码不存在、无效或已停用，请核对完整码值及大小写。' :
                    '未能确认积分码激活，请查询余额和记录，或检查码值与设备限制。';
                return { ok: false, msg };
            }
            return { ok: true, msg: json.data.reactivated === true ? '此设备已激活该积分码，余额按后台记录显示。' : '激活成功', data: json.data };
        } catch { return { ok: false, msg: '响应无法解析，请查询余额和激活记录确认结果。' }; }
    }

    function mountCreditHistory(container) {
        if (container._avCreditHistory) return container._avCreditHistory;
        const details = document.createElement('details');
        details.className = 'av-credit-history';
        details.style.cssText = 'margin-top:12px;font-size:12px;line-height:1.7';
        const summary = document.createElement('summary');
        summary.textContent = '已激活积分码';
        summary.style.cursor = 'pointer';
        const refreshButton = document.createElement('button');
        refreshButton.type = 'button';
        refreshButton.className = 'ae-btn-sm';
        refreshButton.textContent = '刷新记录';
        const status = document.createElement('div');
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        const list = document.createElement('div');
        details.append(summary, refreshButton, status, list);
        container.append(details);
        let pending = null, disposed = false, loaded = false;
        const controller = new AbortController();
        const active = () => !disposed && container.isConnected && details.isConnected;
        const dateText = (value, unlimited = false) => {
            const seconds = normalizeCreditBalance(value);
            if (seconds === 0 && unlimited) return '不限期';
            if (seconds === null || seconds === 0 || seconds > 253402300799) return '未知';
            return new Date(seconds * 1000).toLocaleString();
        };
        const refresh = () => {
            if (pending) return pending;
            if (!active()) return Promise.resolve();
            refreshButton.disabled = true;
            status.textContent = '正在读取激活记录…';
            pending = (async () => {
                try {
                    const url = new URL(scriptApiUrl('/api/question_bank/activationHistory'));
                    url.searchParams.set('device_id', getDeviceId());
                    const res = await gmRequest({ method: 'GET', url: url.href, timeout: 8000,
                        requestGroup: 'credit-history', signal: controller.signal });
                    if (!active()) return;
                    if (!res || res.status !== 200) throw new Error('记录读取失败，请稍后刷新。');
                    let json;
                    try { json = JSON.parse(res.responseText); } catch (_) { throw new Error('记录响应无法解析。'); }
                    if (json?.code !== 1 || !Array.isArray(json.data?.items)) throw new Error('后台未返回有效激活记录。');
                    list.replaceChildren();
                    for (const item of json.data.items.slice(0, 100)) {
                        if (!item || typeof item !== 'object') continue;
                        const row = document.createElement('div');
                        row.style.cssText = 'padding:6px 0;border-bottom:1px solid #ffffff20;overflow-wrap:anywhere';
                        const rawCode = typeof item.code === 'string' ? item.code.slice(0, 64) : '';
                        const masked = rawCode.length > 7 ? rawCode.slice(0, 3) + '****' + rawCode.slice(-4) : '****';
                        const remaining = normalizeCreditBalance(item.remaining_credits);
                        const total = normalizeCreditBalance(item.credits);
                        row.textContent = `${masked} · 剩余 ${remaining === null ? '未知' : remaining} / ${total === null ? '未知' : total} 积分 · 有效期：${dateText(item.expires_at, true)} · 激活：${dateText(item.activated_at)}`;
                        list.append(row);
                    }
                    loaded = true;
                    status.textContent = list.childElementCount ? (json.data.items.length > 100 ? '仅显示前100条有效记录。' : '当前设备的有效积分码记录') : '当前设备暂无有效积分码记录。';
                } catch (error) {
                    if (active()) status.textContent = error.message;
                } finally {
                    pending = null;
                    if (active()) refreshButton.disabled = false;
                }
            })();
            return pending;
        };
        const onToggle = () => { if (details.open && !loaded) refresh(); };
        details.addEventListener('toggle', onToggle);
        refreshButton.addEventListener('click', refresh);
        const api = { refresh, dispose: () => {
            if (disposed) return;
            disposed = true;
            controller.abort();
            details.removeEventListener('toggle', onToggle);
            refreshButton.removeEventListener('click', refresh);
            details.remove();
            delete container._avCreditHistory;
        } };
        container._avCreditHistory = api;
        return api;
    }

    function refreshOpenCreditHistories() {
        for (const container of document.querySelectorAll('#av-study-area-paid, #ae-area-paid')) {
            if (container.querySelector('.av-credit-history')?.open) void container._avCreditHistory?.refresh();
        }
    }

    // --- 考试面板 UI ---
    function mountExamVerificationControls(panel) {
        const input = panel.querySelector('#ae-verify-code');
        const button = panel.querySelector('#ae-verify-btn');
        const message = panel.querySelector('#ae-verify-msg');
        let timer = null, generation = -1, pending = false;
        const clearTimer = () => {
            if (timer === null) return;
            clearInterval(timer);
            timers = timers.filter(id => id !== timer);
            timer = null;
        };
        const dispose = () => {
            clearTimer();
            window.removeEventListener('pagehide', dispose);
            window.removeEventListener('focus', onFocus);
            panel.removeEventListener('pointerdown', onFocus);
        };
        const refresh = (force = false) => {
            if (!panel.isConnected) { dispose(); return; }
            const valid = Boolean(isVerifyValid());
            const area = panel.querySelector('[data-free-answer-verification]');
            if (area) area.dataset.freeAnswerPending = String(pending);
            refreshFreeAnswerVerificationUI();
            input.disabled = button.disabled = pending || valid || !freeAnswerVerificationRequired();
            button.textContent = pending ? '验证中...' : '验证';
        };
        const onFocus = () => refresh();
        const start = () => {
            if (timer !== null && generation === taskGeneration) { refresh(); return; }
            dispose();
            generation = taskGeneration;
            refresh(true);
            if (!panel.isConnected) return;
            window.addEventListener('pagehide', dispose);
            window.addEventListener('focus', onFocus);
            panel.addEventListener('pointerdown', onFocus);
            timer = setInterval(() => {
                if (!panel.isConnected || generation !== taskGeneration) { dispose(); return; }
                refresh();
            }, 1000);
            timers.push(timer);
        };
        const controls = { start, refresh, dispose, isPending: () => pending,
            setPending: value => { pending = Boolean(value); refresh(); } };
        panel._avVerificationControls = controls;
        start();
        return controls;
    }

    function createExamPanel() {
        const existing = $('#av-exam-panel');
        if (existing) { existing._avVerificationControls?.start(); refreshExamReviewPolicy(true); return; }
        if (!config.showPanel) return;
        if (!$('#autovisor-panel')) { createPanel(); return; }
        const panel = document.createElement('div');
        panel.id = 'av-exam-panel';
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', 'av-tab-exam');
        panel.tabIndex = 0;
        panel.hidden = $('#autovisor-panel').dataset.activeTab !== 'exam';
        panel.innerHTML = `
            <style>
                #av-exam-panel {
                    position: fixed; top: 12px; right: 12px; z-index: 999999;
                    background: linear-gradient(145deg, rgba(15,23,42,0.95) 0%, rgba(30,41,59,0.95) 100%);
                    backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
                    color: #eee; border-radius: 16px; padding: 16px 18px;
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif; font-size: 13px;
                    width: 416px; max-width: calc(100vw - 24px); box-sizing: border-box; max-height: 85vh; overflow-y: auto;
                    box-shadow: 0 8px 32px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.06);
                    user-select: text; animation: avFadeIn 0.4s ease;
                }
                #av-exam-panel::-webkit-scrollbar { width: 6px; }
                #av-exam-panel::-webkit-scrollbar-thumb { background: rgba(96,165,250,0.3); border-radius: 3px; }
                #av-exam-panel .ae-header {
                    display: flex; align-items: center; justify-content: space-between;
                    margin-bottom: 10px; cursor: move;
                }
                #av-exam-panel .ae-title { font-weight: bold; font-size: 15px; color: #60a5fa; }
                #av-exam-panel .ae-btn {
                    background: rgba(96,165,250,0.18); border: 1px solid rgba(96,165,250,0.3);
                    color: #60a5fa; border-radius: 6px; padding: 5px 12px; cursor: pointer;
                    font-size: 12px; transition: all 0.2s;
                }
                #av-exam-panel .ae-btn:hover { background: rgba(96,165,250,0.35); }
                #av-exam-panel .ae-btn.green { color: #34d399; border-color: rgba(52,211,153,0.3); background: rgba(52,211,153,0.12); }
                #av-exam-panel .ae-btn.green:hover { background: rgba(52,211,153,0.25); }
                #av-exam-panel .ae-btn.red { color: #f87171; border-color: rgba(248,113,113,0.3); background: rgba(248,113,113,0.12); }
                #av-exam-panel .ae-section {
                    background: rgba(255,255,255,0.03); border-radius: 6px;
                    padding: 8px 10px; margin-bottom: 8px;
                }
                #av-exam-panel .ae-row { display: flex; align-items: center; justify-content: space-between; gap:6px; min-width:0; margin: 4px 0; }
                #av-exam-panel .ae-label { color: #94a3b8; font-size: 12px; flex-shrink:0; }
                #av-exam-panel .ae-val { color: #e2e8f0; font-weight: 600; font-size: 12px; }
                #av-exam-panel .ae-input {
                    background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12);
                    color: #eee; border-radius: 4px; padding: 4px 8px; font-size: 12px; width: 140px; min-width:0; box-sizing:border-box;
                }
                #av-exam-panel select.ae-input { color-scheme:dark; background:#172235; }
                #av-exam-panel select.ae-input option { color:#e2e8f0; background:#172235; }
                #av-exam-panel :is(summary,input,select,button,a):focus-visible { outline:2px solid #93c5fd; outline-offset:2px; }
                #av-exam-panel .ae-btn:disabled { opacity:.65; cursor:wait; }
                #av-exam-panel .ae-q-item {
                    background: rgba(255,255,255,0.04); border-radius: 8px;
                    padding: 10px 12px; margin-bottom: 6px;
                    border-left: 3px solid #334155; transition: border-color 0.3s;
                }
                #av-exam-panel .ae-q-item.found { border-left-color: #34d399; }
                #av-exam-panel .ae-q-item.not-found, #av-exam-panel .ae-q-item.query-error { border-left-color: #f87171; }
                #av-exam-panel .ae-q-item.not-found .ae-q-answer, #av-exam-panel .ae-q-item.query-error .ae-q-answer { color:#fca5a5; }
                #av-exam-panel .ae-q-item.searching { border-left-color: #fbbf24; }
                #av-exam-panel .ae-q-item.searching .ae-q-answer { color:#fbbf24; }
                #av-exam-panel .ae-q-item.paused .ae-q-answer { color:#94a3b8; }
                #av-exam-panel .ae-q-num { color: #94a3b8; font-size: 11px; margin-bottom: 3px; }
                #av-exam-panel .ae-q-text {
                    color: #cbd5e1; font-size: 12px; margin-bottom: 5px;
                    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
                }
                #av-exam-panel .ae-q-answer { color: #34d399; font-size: 12px; font-weight: 600; word-break: break-all; }
                #av-exam-panel .ae-q-answer.empty { color: #f87171; }
                #av-exam-panel .ae-q-source { color: #64748b; font-size: 10px; margin-top: 2px; }
                #av-exam-panel .ae-auto-controls { display:flex; gap:4px 16px; flex-wrap:wrap; }
                #av-exam-panel .ae-auto-option { display:flex; align-items:center; gap:7px; min-height:32px; color:#e2e8f0; cursor:pointer; }
                #av-exam-panel .ae-auto-option input { width:16px; height:16px; margin:0; accent-color:#60a5fa; }
                #av-exam-panel .ae-auto-status { color:#94a3b8; font-size:12px; line-height:1.6; margin-top:6px; overflow-wrap:anywhere; }
                #av-exam-panel .ae-q-actions { display:flex; gap:6px; margin-top:6px; }
                #av-exam-panel .ae-q-actions .ae-btn { flex:0 0 auto; min-width:0; padding:4px 10px; }
                #av-exam-panel .ae-toggle { cursor: pointer; color: #94a3b8; font-size: 16px; }
                #av-exam-panel .ae-toggle:hover { color: #fff; }
                #av-exam-panel.collapsed .ae-body { display: none; }
                #av-exam-panel.collapsed { width: auto; min-width: 180px; }
                #av-exam-panel .ae-disclaimer {
                    color: #64748b; font-size: 10px; text-align: center;
                    padding-top: 6px; border-top: 1px solid rgba(255,255,255,0.05);
                    margin-top: 8px;
                }
            </style>
            <div class="ae-body">
                <div class="ae-exam-overview">
                    <div class="ae-auto-controls">
                        <button type="button" class="ae-answer-action" id="ae-answer-action" aria-describedby="ae-auto-status" aria-controls="ae-question-list">开始答题</button>
                        <label class="ae-auto-option"><input type="checkbox" id="ae-auto-submit" ${config.examAutoSubmit ? 'checked' : ''}>答完自动提交</label>
                    </div>
                    <div class="ae-auto-status" id="ae-auto-status" role="status" aria-live="polite" aria-atomic="true">等待开始答题。</div>
                    <div class="ae-stats">
                        <span><b id="ae-found">0</b> 已找到</span>
                        <span><b id="ae-notfound">0</b> 未找到</span>
                        <span><b id="ae-total">0</b> 总题数</span>
                    </div>
                </div>
                <details class="ae-config-settings"><summary>答题设置</summary>
                <!-- 模式切换 -->
                <div class="ae-section" style="padding:6px 8px">
                    <div class="ae-mode-options" style="display:flex;gap:0;border-radius:6px;overflow:hidden;border:1px solid rgba(255,255,255,0.1)">
                        <label id="ae-mode-free" class="ae-mode-tab ae-mode-active" style="flex:1;text-align:center;padding:6px 0;cursor:pointer;font-size:12px;transition:all 0.2s;background:rgba(52,211,153,0.15);color:#34d399;border-right:1px solid rgba(255,255,255,0.1)">
                            <input type="radio" name="ae-mode" value="free" style="position:absolute;opacity:0;width:1px;height:1px"> 免费题库
                        </label>
                        <label id="ae-mode-paid" class="ae-mode-tab" style="flex:1;text-align:center;padding:6px 0;cursor:pointer;font-size:12px;transition:all 0.2s;background:transparent;color:#94a3b8">
                            <input type="radio" name="ae-mode" value="paid" style="position:absolute;opacity:0;width:1px;height:1px"> 付费题库
                        </label>
                        <label id="ae-mode-ai" class="ae-mode-tab" style="flex:1;text-align:center;padding:6px 0;cursor:pointer;font-size:12px;transition:all 0.2s;background:transparent;color:#c4b5fd">
                            <input type="radio" name="ae-mode" value="ai" style="position:absolute;opacity:0;width:1px;height:1px"> AI 答题
                        </label>
                    </div>
                </div>

                <!-- AI 模式区域：由用户选择模型和题目收录偏好 -->
                <div class="ae-section" id="ae-area-ai" style="display:none">
                    ${aiUnlockControlsMarkup('ae')}
                    <div class="ae-row"><label class="ae-label" for="ae-ai-provider">AI 来源</label>
                        <select class="ae-input" id="ae-ai-provider" style="width:190px"></select>
                    </div>
                    <div class="ae-row"><label class="ae-label" for="ae-ai-key">API Key</label><input class="ae-input" id="ae-ai-key" type="password" placeholder="填写当前来源的 API Key" style="flex:1;min-width:0;user-select:text" autocomplete="off"><button class="ae-btn" id="ae-ai-paste-key" type="button">粘贴 Key</button></div>
                    <div class="ae-row" id="ae-ai-custom-row" style="display:none"><label class="ae-label" for="ae-ai-url">接口地址</label><input class="ae-input" id="ae-ai-url" placeholder="Base URL 或完整 chat/completions 地址" style="flex:1"></div>
                    <div class="ae-row av-model-picker">
                        <label class="ae-label" for="ae-ai-model-list">可用模型</label>
                        <select class="ae-input" id="ae-ai-model-list" aria-describedby="ae-ai-model-status"></select>
                        <button class="ae-btn" id="ae-ai-fetch-models" type="button">获取模型</button>
                    </div>
                    <div class="av-model-status" id="ae-ai-model-status" role="status" aria-live="polite"></div>
                    <details class="av-advanced-settings" id="ae-ai-model-manual">
                        <summary>高级模型设置</summary>
                        <div class="ae-row"><label class="ae-label" for="ae-ai-model-search">筛选列表</label><input class="ae-input" id="ae-ai-model-search" type="search" placeholder="名称或 ID" autocomplete="off" spellcheck="false"></div>
                        <div class="ae-row"><label class="ae-label" for="ae-ai-model">模型 ID</label><input class="ae-input" id="ae-ai-model" placeholder="手动填写完整 ID" autocomplete="off" spellcheck="false"></div>
                        <div class="av-model-info" id="ae-ai-model-current"><strong id="ae-ai-model-name">未选择</strong><span id="ae-ai-model-id"></span><span id="ae-ai-model-capability"></span></div>
                        <div class="ae-row"><button class="ae-btn" id="ae-ai-check-vision" type="button">检测图片能力</button><span class="av-model-status" id="ae-ai-vision-status" role="status" aria-live="polite"></span></div>
                        <div class="av-model-status" id="ae-ai-hint"></div>
                    </details>
                    <div class="av-settings-actions">
                        <button class="ae-btn" id="ae-ai-save" type="button">保存 AI 配置</button>
                        <div class="av-model-status" id="ae-ai-msg" role="status" aria-live="polite"></div>
                    </div>
                </div>

                <!-- 免费模式区域 -->
                <div class="ae-section" id="ae-area-free" data-free-answer-verification>
                    <div data-free-answer-inputs>
                    <div style="text-align:center;margin-bottom:8px">
                        <a data-free-answer-qr-link target="_blank" rel="noopener noreferrer"><img data-free-answer-qr alt="扫码获取验证码" hidden style="width:120px;height:120px;border-radius:8px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,0.2)"></a>
                        <div data-free-answer-qr-hint role="status" style="color:#94a3b8;font-size:11px;margin-top:4px"></div>
                    </div>
                    <div class="ae-row">
                        <input class="ae-input" id="ae-verify-code" data-free-answer-code aria-label="免费题库验证码" aria-describedby="ae-verify-status ae-verify-msg" inputmode="numeric" placeholder="输入4位验证码" maxlength="4" style="flex:1;text-align:center;letter-spacing:4px;font-size:16px;font-weight:600">
                        <button class="ae-btn green" id="ae-verify-btn" type="button" data-free-answer-verify-button style="margin-left:6px">验证</button>
                    </div>
                    </div>
                    <div id="ae-verify-status" data-free-answer-status role="status" aria-live="polite" style="color:#94a3b8;font-size:11px;margin-top:4px;text-align:center"></div>
                    <div id="ae-verify-msg" role="status" aria-live="polite" style="color:#94a3b8;font-size:11px;margin-top:4px;text-align:center"></div>
                </div>

                <!-- 付费模式区域 -->
                <div class="ae-section" id="ae-area-paid" style="display:none">
                    <div class="ae-row">
                        <span class="ae-label">剩余积分</span>
                        <span class="ae-val" id="ae-credits">--</span>
                    </div>
                    <div class="ae-row">
                        <input class="ae-input" id="ae-code-input" type="text" aria-label="题库激活码" aria-describedby="ae-paid-help ae-activate-msg" placeholder="16 位大小写字母数字或旧版激活码" autocomplete="off" spellcheck="false" style="flex:1">
                        <button class="ae-btn" id="ae-activate-btn" type="button" style="margin-left:6px">激活</button>
                    </div>
                    <div id="ae-activate-msg" role="status" aria-live="polite" style="color:#94a3b8;font-size:11px;margin-top:4px"></div>
                    <p id="ae-paid-help" style="color:#cbd5e1;font-size:11px;margin:5px 0">查询答案会按服务端规则消耗积分；激活码保留大小写，兼容旧版码。</p>
                </div>

                </details>
                <div id="ae-question-list"></div>
                <div class="ae-disclaimer">
                    ⚠️ 仅供学习交流，请勿用于违规行为<br>使用者自行承担一切后果
                </div>
            </div>
        `;
        $('#av-workspace').appendChild(panel);

        const commerce = mountZhihuishuCommerce(panel.querySelector('#ae-area-paid'));
        mountCreditHistory(panel.querySelector('#ae-area-paid'));

        // --- 模式切换 ---
        function switchModeUI(mode) {
            panel.querySelectorAll('input[name="ae-mode"]').forEach(input => { input.checked = input.value === mode; });
            const freeTab = $('#ae-mode-free');
            const paidTab = $('#ae-mode-paid');
            const aiTab = $('#ae-mode-ai');
            const freeArea = $('#ae-area-free');
            const paidArea = $('#ae-area-paid');
            const aiArea = $('#ae-area-ai');
            [freeTab, paidTab, aiTab].forEach(tab => {
                if (tab) { tab.style.background = 'transparent'; tab.style.color = '#94a3b8'; }
            });
            [freeArea, paidArea, aiArea].forEach(area => { if (area) area.style.display = 'none'; });
            if (mode === 'ai') {
                aiTab.style.background = 'rgba(167,139,250,0.16)'; aiTab.style.color = '#c4b5fd';
                aiArea.style.display = '';
                setExamMode('ai');
            } else if (mode === 'paid') {
                freeTab.style.background = 'transparent'; freeTab.style.color = '#94a3b8';
                paidTab.style.background = 'rgba(96,165,250,0.15)'; paidTab.style.color = '#60a5fa';
                freeArea.style.display = 'none';
                paidArea.style.display = '';
                setExamMode('paid');
                void commerce.refresh();
            } else {
                paidTab.style.background = 'transparent'; paidTab.style.color = '#94a3b8';
                freeTab.style.background = 'rgba(52,211,153,0.15)'; freeTab.style.color = '#34d399';
                paidArea.style.display = 'none';
                freeArea.style.display = '';
                setExamMode('free');
            }
        }

        panel.querySelectorAll('input[name="ae-mode"]').forEach(input => {
            input.addEventListener('change', () => { if (input.checked) switchModeUI(input.value); });
        });
        panel._avSetMode = switchModeUI;
        // 恢复上次模式
        switchModeUI(examMode);

        // 学习页与考试页共用同一套来源隔离的模型配置交互。
        mountAiModelControls(panel, 'ae', {
            canSave: () => examMode === 'ai',
            onSave: () => stopExamAutomation('AI 配置已保存'),
        });
        mountAiUnlock(panel);

        // --- 免费验证码 ---
        const verificationControls = mountExamVerificationControls(panel);
        const verifyInput = panel.querySelector('#ae-verify-code');
        const verifyButton = panel.querySelector('#ae-verify-btn');
        const verifyMessage = panel.querySelector('#ae-verify-msg');

        verifyButton.addEventListener('click', async () => {
            if (verificationControls.isPending()) return;
            const code = (verifyInput.value || '').trim();
            if (!/^\d{4}$/.test(code)) {
                verifyInput.setAttribute('aria-invalid', 'true');
                verifyMessage.textContent = '请输入4位数字验证码';
                verifyMessage.style.color = '#f87171';
                return;
            }
            verifyInput.removeAttribute('aria-invalid');
            verificationControls.setPending(true);
            try {
                const result = await verifyCode(code);
                if (!panel.isConnected) return;
                verifyMessage.textContent = result.ok ? `✅ ${result.msg}` : `❌ ${result.msg}`;
                verifyMessage.style.color = result.ok ? '#34d399' : '#f87171';
                if (!result.ok) verifyInput.setAttribute('aria-invalid', 'true');
                if (result.ok && config.autoExam) startExamAutomation();
            } catch (_) {
                if (panel.isConnected) {
                    verifyMessage.textContent = '验证请求失败，请检查网络后重试。';
                    verifyMessage.style.color = '#f87171';
                }
            } finally {
                verificationControls.setPending(false);
            }
        });
        // 回车验证
        verifyInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') verifyButton.click();
        });

        // --- 付费激活码 ---
        const activateInput = panel.querySelector('#ae-code-input');
        const activateButton = panel.querySelector('#ae-activate-btn');
        const activateMessage = panel.querySelector('#ae-activate-msg');
        let activationPending = false;
        activateButton.addEventListener('click', async () => {
            if (activationPending || examMode !== 'paid') return;
            const code = activateInput.value.trim();
            if (!code) { activateInput.setAttribute('aria-invalid', 'true'); activateInput.focus(); return; }
            activationPending = true;
            const generation = taskGeneration;
            const isCurrent = () => panel.isConnected && generation === taskGeneration && examMode === 'paid';
            activateInput.disabled = activateButton.disabled = true;
            activateInput.removeAttribute('aria-invalid');
            activateMessage.textContent = '激活中…';
            try {
                const result = await activateCode(code);
                if (!isCurrent()) return;
                activateMessage.textContent = result.msg;
                activateMessage.style.color = result.ok ? '#34d399' : '#f87171';
                if (!result.ok) { activateInput.setAttribute('aria-invalid', 'true'); return; }
                activateInput.value = '';
                refreshOpenCreditHistories();
                const balance = await queryCredits();
                if (!isCurrent()) return;
                if (balance.ok) updateCreditsDisplay(balance.credits);
                else {
                    activateMessage.textContent = `激活成功，${balance.msg}`;
                    activateMessage.style.color = '#f87171';
                }
            } catch (_) {
                if (isCurrent()) activateMessage.textContent = '未能确认激活结果，请查询余额和记录后再操作。';
            } finally {
                activationPending = false;
                if (panel.isConnected) activateInput.disabled = activateButton.disabled = false;
            }
        });
        activateInput.addEventListener('keydown', event => {
            if (event.key === 'Enter') { event.preventDefault(); activateButton.click(); }
        });

        // 主按钮统一开始、暂停和继续；暂停会使旧查询和后续点击失效。
        $('#ae-answer-action').addEventListener('click', toggleExamAutomation);
        $('#ae-auto-submit').addEventListener('change', event => {
            config.examAutoSubmit = event.target.checked;
            saveConfig(config);
        });

        // 付费模式查询积分
        if (examMode === 'paid' && isExamPage()) {
            queryCredits().then(balance => {
                if (!panel.isConnected) return;
                if (balance.ok) updateCreditsDisplay(balance.credits);
                else {
                    panel.querySelector('#ae-activate-msg').textContent = balance.msg;
                    panel.querySelector('#ae-activate-msg').style.color = '#f87171';
                }
            });
        }
        if (isExamPage()) $('#ae-total').textContent = String(getExamKnownTotal() || extractExamQuestions(true).length);
        refreshExamReviewPolicy(true);
        refreshExamAnswerAction();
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
            item.querySelector('.ae-q-answer').textContent = '已暂停，当前答案已保留';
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
        const ai = loadExamAiConfig();
        return examMode === 'ai' ? JSON.stringify([examMode, aiConfigIdentity(ai), getAiModel(ai), ai.vision]) : examMode;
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
            !root.closest('#autovisor-panel, .dialog-test, .ai-class-exercise-dialog, [role="dialog"]'));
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
        if (examMode === 'free' && !isVerifyValid()) throw new Error('请先验证免费验证码');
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
            .filter(node => !node.closest('#autovisor-panel, #av-exam-panel, #av-trial-modal, .to-answer-dialog, .subject_describe, .smallStem_describe, .questionName, .questionTitle, .optionUl, .subject_node, .nodeLab, .el-radio-group, .el-checkbox-group, .radio-view, .checkbox-view, .checkbox-views, .option-list, .option-item, .topic-item, .analysis, .answer-analysis, .answer-result, [contenteditable="true"], ' + EXAM_AUXILIARY_CONTEXT) && isPlatformNoticeVisible(node))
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
        const excluded = '#autovisor-panel, #av-exam-panel, #av-trial-modal, .examPaper_subject, .questionContent, .questionBox, .ques-detail, .subject_describe, .smallStem_describe, .answer-analysis, .analysis, .answer-result';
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
            if (counter.closest('#autovisor-panel, #av-exam-panel, #av-trial-modal') || !isPlatformNoticeVisible(counter)) continue;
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
        $('#ae-question-list')?.appendChild(item);
        return item;
    }

    function examHasNewSubmissionResult(baseline, expectedTotal) {
        const selectors = '.exam-result, .examResult, .result-page, .exam-result-page, .submit-success, .el-message, .ant-message-notice-content, .line1-count-total, .answer-card .item.green, .answer-card .item.red';
        return Array.from(document.querySelectorAll(selectors)).some(node => {
            if (!isPlatformNoticeVisible(node) || node.closest('#autovisor-panel, #av-exam-panel')) return false;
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
                .filter(node => !node.closest('#av-exam-panel, #av-trial-modal') && isPlatformNoticeVisible(node));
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
                if (examMode === 'free') {
                    const access = await ensureFreeAnswerAccess({ requestGroup: 'exam' });
                    if (examRun !== run || run.generation !== examGeneration || !config.autoExam) return;
                    if (!access.ok) throw new Error(access.message);
                }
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
                            item.querySelector('.ae-q-answer').textContent = message;
                            item.querySelector('.ae-q-source').textContent = '来源：' + ({ ai: 'AI', free: '免费题库', paid: '付费题库' }[examMode] || examMode);
                            if ($('#ae-notfound')) $('#ae-notfound').textContent = String(run.missing);
                            throw new Error(message);
                        }
                        matchAndFill(question, result);
                        await sleep(250);
                        assertExamRun(run);
                        // 平台可能异步回写选中状态；只读等待确认，不再次点击选项。
                        const verified = await waitExamCondition(run, () => {
                            const snapshot = getExamPageSnapshot();
                            if (snapshot.key !== page.key) throw new Error('填入期间题目已变化，已停止翻题和提交');
                            const fresh = snapshot.questions.find(candidate => getExamQuestionKey(candidate) === key);
                            return isExamAnswerMatched(fresh, result) ? snapshot : null;
                        }, 3000);
                        if (!verified) {
                            item.className = 'ae-q-item query-error';
                            item.querySelector('.ae-q-answer').textContent = '平台未确认完整选中或填入答案，已保留当前内容并暂停';
                            throw new Error('平台未确认完整选中或填入答案，已停止翻题和提交');
                        }
                        run.completed.add(key);
                        run.answers.set(key, result);
                        run.found = run.completed.size;
                        run.missingKeys.delete(key); run.missing = run.missingKeys.size;
                        if ($('#ae-notfound')) $('#ae-notfound').textContent = String(run.missing);
                        item.className = 'ae-q-item found';
                        item.querySelector('.ae-q-answer').textContent = '✅ ' + result.answers.join(' | ') + '（已自动填入）';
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
        // 延迟挂载的 AI 习题默认使用 AI；用户已保存的来源始终优先，
        // 翻题或重新进入习题不能把免费/付费设置覆盖成 AI。
        const preferredMode = GM_getValue('av_exam_mode', null);
        if (['ai', 'free', 'paid'].includes(preferredMode)) examMode = preferredMode;
        else if (isAiExamHost()) examMode = 'ai';
        createExamPanel();
        $('#av-exam-panel')?._avSetMode?.(examMode);
        syncRuntimePanels('exam');
        fetchAnnouncement();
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
        if (config.autoExam && !config.skipAnswer) {
            await sleep(2000);
            if (!canContinue()) return;
            startExamAutomation();
        } else if (!config.skipAnswer) {
            updatePanelStatus('就绪，点击“开始答题”');
        }
    }

    // 获取并展示公告
    const announcementStates = new WeakMap();

    function noticeImageUrl(value) {
        if (typeof value !== 'string' || !value.trim() || value.length > 4096) return '';
        try {
            const url = new URL(value.trim(), SCRIPT_BASE + '/');
            const service = new URL(SCRIPT_BASE);
            if (url.username || url.password || /(?:^|\.)qsy\.iano\.cn$/i.test(url.hostname)) return '';
            if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.origin === service.origin)) return '';
            return url.href;
        } catch (_) { return ''; }
    }

    function noticeImageUrls(data) {
        let values = data.images;
        if (typeof values === 'string') {
            try { values = JSON.parse(values); } catch (_) { values = values.split(/[\n,]+/); }
        }
        if (!Array.isArray(values)) values = values ? [values] : [];
        const result = [];
        for (const value of [...values.slice(0, 100), data.image_url]) {
            const url = noticeImageUrl(value);
            if (url && !result.includes(url)) result.push(url);
            if (result.length === 12) break;
        }
        return result;
    }

    function noticeButton(label) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.className = 'av-notice-action';
        return button;
    }

    function noticeClearRendered(state) {
        state.renderController?.abort();
        state.renderController = null;
        for (const url of state.objectUrls) { try { URL.revokeObjectURL(url); } catch (_) {} }
        state.objectUrls.clear();
        state.renderedKey = '';
        state.imageFailed = false;
    }

    function disposeAnnouncement(area) {
        const state = announcementStates.get(area);
        if (!state) return;
        state.disposed = true;
        state.requestId++;
        state.pending = false;
        state.fetchController?.abort();
        noticeClearRendered(state);
        area.removeAttribute('aria-busy');
        window.removeEventListener('pagehide', state.dispose);
        if (area._avDispose === state.dispose) delete area._avDispose;
        announcementStates.delete(area);
    }

    function noticeImageMime(bytes) {
        if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) return 'image/png';
        if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
        const prefix = String.fromCharCode(...bytes.subarray(0, 12));
        if (/^GIF8[79]a/.test(prefix)) return 'image/gif';
        if (prefix.startsWith('RIFF') && prefix.slice(8, 12) === 'WEBP') return 'image/webp';
        return '';
    }

    async function noticeLoadImage(source, state, signal) {
        const url = new URL(source);
        if (url.protocol === 'https:') return source;
        const response = await gmRequest({ method: 'GET', url: source, responseType: 'arraybuffer',
            anonymous: true, timeout: 15000, requestGroup: 'announcement-image', signal });
        if (signal.aborted || state.disposed) throw new Error('cancelled');
        if (!response || response.status < 200 || response.status >= 300 || !response.response ||
            typeof response.response.byteLength !== 'number') throw new Error('unavailable');
        if (response.finalUrl && new URL(response.finalUrl).origin !== new URL(SCRIPT_BASE).origin) throw new Error('redirect');
        const bytes = new Uint8Array(response.response);
        if (!bytes.length || bytes.byteLength > 5 * 1024 * 1024) throw new Error('size');
        const header = String(response.responseHeaders || '').match(/^content-type:\s*([^\r\n;]+)/im);
        const declared = String(header?.[1] || '').trim().toLowerCase().replace(/^image\/jpg$/, 'image/jpeg');
        const mime = noticeImageMime(bytes);
        if (!mime || declared !== mime) throw new Error('type');
        const objectUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
        if (signal.aborted || state.disposed) { URL.revokeObjectURL(objectUrl); throw new Error('cancelled'); }
        state.objectUrls.add(objectUrl);
        return objectUrl;
    }

    function noticeAppendImages(body, urls, state, isCurrent) {
        if (!urls.length) return;
        const box = document.createElement('div');
        box.className = 'av-notice-images';
        body.appendChild(box);
        const signal = state.renderController.signal;
        urls.forEach((source, index) => {
            const slot = document.createElement('div');
            slot.style.maxWidth = '100%';
            slot.setAttribute('aria-busy', 'true');
            const status = document.createElement('span');
            status.className = 'av-notice-image-fallback';
            status.textContent = '正在加载公告图片 ' + (index + 1) + '…';
            slot.appendChild(status);
            box.appendChild(slot);
            noticeLoadImage(source, state, signal).then(url => {
                if (!isCurrent() || signal.aborted) {
                    if (state.objectUrls.delete(url)) URL.revokeObjectURL(url);
                    if (!signal.aborted && !state.disposed) state.dispose();
                    return;
                }
                const link = document.createElement('a');
                link.className = 'av-notice-image-link';
                link.href = url;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.setAttribute('aria-label', '查看公告图片 ' + (index + 1) + ' 原图');
                const image = document.createElement('img');
                image.alt = '公告图片 ' + (index + 1);
                image.loading = 'lazy';
                image.decoding = 'async';
                image.referrerPolicy = 'no-referrer';
                image.addEventListener('error', () => {
                    if (!isCurrent() || signal.aborted) return;
                    state.imageFailed = true;
                    if (state.objectUrls.delete(url)) URL.revokeObjectURL(url);
                    status.textContent = '公告图片 ' + (index + 1) + ' 加载失败，请稍后刷新公告';
                    slot.replaceChildren(status);
                    slot.setAttribute('aria-busy', 'false');
                }, { once: true });
                image.src = url;
                link.appendChild(image);
                slot.replaceChildren(link);
                slot.setAttribute('aria-busy', 'false');
            }).catch(() => {
                if (!isCurrent() || signal.aborted) {
                    if (!signal.aborted && !state.disposed) state.dispose();
                    return;
                }
                state.imageFailed = true;
                status.textContent = '公告图片 ' + (index + 1) + ' 加载失败，请稍后刷新公告';
                slot.setAttribute('aria-busy', 'false');
            });
        });
        const hint = document.createElement('div');
        hint.className = 'av-notice-image-hint';
        hint.textContent = '点击图片查看原图';
        body.appendChild(hint);
    }

    async function fetchAnnouncement() {
        const area = $('#av-notice-area');
        if (!area) return;
        let state = announcementStates.get(area);
        if (!state) {
            state = { pending: false, requestId: 0, dismissedKey: '', renderedKey: '', disposed: false,
                objectUrls: new Set(), renderController: null, fetchController: null };
            state.dispose = () => disposeAnnouncement(area);
            area._avDispose = state.dispose;
            announcementStates.set(area, state);
            window.addEventListener('pagehide', state.dispose, { once: true });
        }
        if (state.pending) return;
        state.pending = true;
        const requestId = ++state.requestId;
        state.fetchController = new AbortController();
        const isCurrent = () => !state.disposed && requestId === state.requestId &&
            area.isConnected && $('#av-notice-area') === area;
        area.setAttribute('aria-busy', 'true');
        const refresh = area.querySelector('[data-notice-refresh]');
        if (refresh) refresh.disabled = true;
        const progress = area.querySelector('[data-notice-status]');
        if (progress) progress.textContent = '正在刷新公告…';
        try {
            const requestUrl = new URL(scriptApiUrl('/admin/unified_manage/scriptannouncementapi'));
            requestUrl.searchParams.set('script_id', ANNOUNCEMENT_SCRIPT_SLUG);
            const response = await gmRequest({ method: 'GET', url: requestUrl.href, anonymous: true, timeout: 5000,
                requestGroup: 'announcement', signal: state.fetchController.signal });
            if (!isCurrent()) return;
            if (!response || response.status < 200 || response.status >= 300 || response.cancelled ||
                typeof response.responseText !== 'string' || response.responseText.length > 256 * 1024) throw new Error('unavailable');
            const result = JSON.parse(response.responseText);
            if (result.code !== 1) throw new Error('protocol');
            const data = result.data;
            if (!data || ![true, 1, '1'].includes(data.enabled)) {
                noticeClearRendered(state);
                area.replaceChildren();
                return;
            }
            const titleText = String(data.title || '公告').slice(0, 255);
            const contentText = String(data.content || '').slice(0, 20000);
            const images = noticeImageUrls(data);
            const noticeKey = JSON.stringify([data.type, titleText, contentText, images]);
            if (state.dismissedKey === noticeKey) { noticeClearRendered(state); area.replaceChildren(); return; }
            if (state.renderedKey === noticeKey && !state.imageFailed && area.querySelector('.av-notice')) return;
            noticeClearRendered(state);
            state.renderController = new AbortController();
            state.renderedKey = noticeKey;
            const notice = document.createElement('div');
            notice.className = 'av-notice';
            notice.dataset.noticeType = ['info', 'warning', 'error', 'success'].includes(data.type) ? data.type : 'info';
            const header = document.createElement('div');
            header.className = 'av-notice-title';
            const title = document.createElement('span');
            title.className = 'av-notice-heading';
            title.textContent = titleText;
            if (data.type === 'warning' || data.type === 'error') title.setAttribute('aria-label', `${data.type === 'error' ? '重要公告' : '提醒'}：${titleText}`);
            const controls = document.createElement('div');
            controls.className = 'av-notice-controls';
            const refreshButton = noticeButton('刷新');
            refreshButton.setAttribute('aria-label', '刷新公告');
            refreshButton.dataset.noticeRefresh = '';
            refreshButton.addEventListener('click', () => { fetchAnnouncement(); });
            const close = noticeButton('×');
            close.className = 'av-notice-close';
            close.setAttribute('aria-label', '关闭公告');
            close.addEventListener('click', () => {
                state.dismissedKey = noticeKey;
                noticeClearRendered(state);
                area.replaceChildren();
                area.closest('#autovisor-panel')?.querySelector('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
            });
            controls.append(refreshButton, close);
            header.append(title, controls);
            const body = document.createElement('div');
            body.className = 'av-notice-body';
            if (contentText) {
                const content = document.createElement('div');
                content.style.whiteSpace = 'pre-wrap';
                content.textContent = contentText;
                body.appendChild(content);
            }
            const status = document.createElement('div');
            status.dataset.noticeStatus = '';
            status.setAttribute('role', 'status');
            status.setAttribute('aria-live', 'polite');
            body.appendChild(status);
            notice.append(header, body);
            area.replaceChildren(notice);
            noticeAppendImages(body, images, state, () => !state.disposed && state.renderedKey === noticeKey &&
                area.isConnected && $('#av-notice-area') === area);
        } catch (_) {
            if (isCurrent()) {
                const status = area.querySelector('[data-notice-status]');
                if (status) status.textContent = '公告暂时无法更新，请稍后刷新';
                else if (!state.dismissedKey) {
                    const notice = document.createElement('div');
                    notice.className = 'av-notice av-notice-retry';
                    const message = document.createElement('span');
                    message.dataset.noticeStatus = '';
                    message.setAttribute('role', 'status');
                    message.textContent = '公告暂时无法加载';
                    const retry = noticeButton('重试');
                    retry.dataset.noticeRefresh = '';
                    retry.setAttribute('aria-label', '重试加载公告');
                    retry.addEventListener('click', fetchAnnouncement);
                    notice.append(message, retry);
                    area.replaceChildren(notice);
                }
            }
        } finally {
            if (requestId === state.requestId) {
                state.pending = false;
                state.fetchController = null;
                area.setAttribute('aria-busy', 'false');
                const button = area.querySelector('[data-notice-refresh]');
                if (button) button.disabled = false;
                const status = area.querySelector('[data-notice-status]');
                if (status?.textContent === '正在刷新公告…') status.textContent = '';
                if (!area.isConnected || $('#av-notice-area') !== area) disposeAnnouncement(area);
            }
        }
    }

    // ===================== 主流程 =====================
    async function main() {
        // 重启或停止后，旧的异步初始化不能再次创建面板/注册定时器。
        stopAllTasks();
        if (platformSafetyStopped) return;
        unconfirmedLessonSwitch = '';
        const generation = taskGeneration;
        const startUrl = location.href;
        const canContinue = () => generation === taskGeneration && location.href === startUrl;
        watchPageContext(generation);
        startFreeAnswerPolicyWatcher();
        syncRuntimePanels(getRuntimePageMode());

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
            fetchAnnouncement();
            const context = $('#av-context-label');
            if (context) context.textContent = '当前：新版 AI 课程';
            startPolymasRuntime(generation);
            return;
        }

        if (!isStudyPage()) {
            log.info('当前页面非学习页，脚本待命中');
            createPanel();
            fetchAnnouncement();
            updatePanelStatus('⏳ 等待进入学习/考试页面...');
            return;
        }

        log.info('智慧树刷课助手启动！');
        log.info(`页面类型: ${isAICourseClass() ? '智慧树 AI 课程' : isHikeClass() ? '翻转课' : isNewVersion() ? '智慧共享课(新版)' : '共享课'}`);

        // 先显示控制面板，具体媒体与题目的异步就绪由各自有界等待负责。
        if (!canContinue()) return;

        // 创建面板
        createPanel();

        // 获取公告
        fetchAnnouncement();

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
        const panel = $('#autovisor-panel');
        if (panel) { panel._avDispose?.(); panel.remove(); }
        main();
    });

    GM_registerMenuCommand('⏹ 停止脚本', () => {
        stopAllTasks();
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

// BEGIN script panel update bridge v1. Code is installed by the script manager, never evaluated here.
function runPanelUpdateBridge() {
  'use strict';
  if (location.origin === 'https://polymas.com' && /^\/resource\/online\/preview\/?$/.test(location.pathname)) return;
  const config = {"base_url":"http://103.236.88.53:23123","name":"智慧树刷课助手","namespace":"https://github.com/CXRunfree/Autovisor","version":"1.7.8","key":"945b8ed56c77cb1e0b439cdd","panel":"#autovisor-panel","header":".av-header","frame":"","theme":"dark"};
  const CACHE_TTL = 30 * 60 * 1000;
  const FAILURE_TTL = 5 * 60 * 1000;
  const LEASE_TTL = 20 * 1000;
  const INSTALL_PAGE = 'https://docs.scriptcat.org/docs/script_installation/#url=';
  const VERSION = /^\d+(?:\.\d+){0,3}(?:-[0-9A-Za-z][0-9A-Za-z.-]*)?(?:\+[0-9A-Za-z][0-9A-Za-z.-]*)?(?![\s\S])/;
  let info = {};
  try { if (typeof GM_info === 'object' && GM_info) info = GM_info; } catch (_) {}
  // The embedded identity stays stable even if a manager reports a localized display name.
  const identity = {name: config.name, namespace: config.namespace};
  const currentVersion = VERSION.test(String(info.script?.version || ''))
    ? String(info.script.version) : config.version;
  const handler = String(info.scriptHandler || '');
  const isOtherManager = Boolean(handler && !/scriptcat|脚本猫/i.test(handler));
  const isTampermonkey = /tampermonkey|篡改猴/i.test(handler);
  const base = new URL(config.base_url.replace(/\/$/, '') + '/');
  const endpoint = new URL('index.php', base);
  const cacheKey = '__script_panel_update_v1_' + config.key;
  const dismissKey = cacheKey + '_dismissed';
  const leaseKey = cacheKey + '_lease';
  const owner = Date.now().toString(36) + Math.random().toString(36).slice(2);
  const bannerAttribute = 'data-script-panel-update';
  const styleAttribute = 'data-script-panel-update-style';
  let latest = null, inFlight = null, nextTimer = null, mountTimer = null;
  let stopped = false, observer = null, activeRequest = null;
  const watchedFrames = new WeakSet();

  function read(key, fallback) {
    try { return typeof GM_getValue === 'function' ? GM_getValue(key, fallback) : fallback; }
    catch (_) { return fallback; }
  }
  function write(key, value) {
    try { if (typeof GM_setValue === 'function') GM_setValue(key, value); } catch (_) {}
  }
  // Match the server's PHP version_compare policy, including numeric segment count.
  function compareVersions(left, right) {
    if (!VERSION.test(left) || !VERSION.test(right)) return null;
    function parts(value) {
      return value.split('+', 1)[0].replace(/[-_+]/g, '.')
        .replace(/([^\d.])(\d)/g, '$1.$2').replace(/(\d)([^\d.])/g, '$1.$2').replace(/\.+/g, '.').split('.');
    }
    function rank(value) {
      for (const [prefix, order] of [['dev',0],['alpha',1],['a',1],['beta',2],['b',2],['RC',3],['rc',3],['#',4],['pl',5],['p',5]]) {
        if (value.startsWith(prefix)) return order;
      }
      return -1;
    }
    function number(value) {
      value = value.replace(/^0+/, '') || '0';
      const max = '9223372036854775807';
      return value.length > max.length || value.length === max.length && value > max ? max : value;
    }
    const a = parts(left), b = parts(right);
    let i = 0;
    for (; i < a.length && i < b.length && a[i] !== '' && b[i] !== ''; i++) {
      const an = /^\d+$/.test(a[i]), bn = /^\d+$/.test(b[i]);
      let result;
      if (an && bn) {
        const x = number(a[i]), y = number(b[i]);
        result = x.length !== y.length ? Math.sign(x.length - y.length) : x === y ? 0 : x > y ? 1 : -1;
      } else {
        result = Math.sign(rank(an ? '#' : a[i]) - rank(bn ? '#' : b[i]));
      }
      if (result) return result;
    }
    if (i < a.length) return /^\d/.test(a[i]) ? 1 : Math.sign(rank(a[i]) - rank('#'));
    if (i < b.length) return /^\d/.test(b[i]) ? -1 : Math.sign(rank('#') - rank(b[i]));
    return 0;
  }
  function validateDownload(value, sha256) {
    if (typeof value !== 'string' || value.length > 4096 || /[\u0000-\u0020\u007f\\]/.test(value)) return null;
    try {
      const url = new URL(value);
      if (url.origin !== base.origin || url.pathname !== endpoint.pathname || url.username || url.password || url.hash) return null;
      const names = [...url.searchParams.keys()];
      if (names.length !== 4 || new Set(names).size !== 4 || names.some(key => !['r','slug','sha256','filename'].includes(key))) return null;
      const slug = url.searchParams.get('slug');
      if (url.searchParams.get('r') !== 'script-install' || !/^[a-z][a-z0-9_-]{1,79}$/.test(slug || '')) return null;
      if (url.searchParams.get('sha256') !== sha256 || url.searchParams.get('filename') !== slug + '.user.js') return null;
      return url.href;
    } catch (_) { return null; }
  }
  function validateTampermonkeyUrl(value, downloadUrl, sha256) {
    if (typeof value !== 'string' || value.length > 4096 || /[\u0000-\u0020\u007f\\]/.test(value)) return null;
    try {
      const slug = new URL(downloadUrl).searchParams.get('slug');
      const expected = new URL(endpoint.pathname + '/script-panel/' + slug + '/' + sha256 + '/' + slug + '.user.js', base);
      const url = new URL(value);
      return url.href === expected.href ? url.href : null;
    } catch (_) { return null; }
  }
  function validateManifest(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.available !== 'boolean') return null;
    if (!data.available) return {available:false};
    if (data.name !== identity.name || data.namespace !== identity.namespace ||
      typeof data.version !== 'string' || data.version.length > 80 || !VERSION.test(data.version) ||
      typeof data.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(data.sha256) ||
      typeof data.notes !== 'string' || data.notes.length > 8000) return null;
    const downloadUrl = validateDownload(data.download_url, data.sha256);
    if (!downloadUrl) return null;
    return {available:true,name:data.name,namespace:data.namespace,version:data.version,
      sha256:data.sha256,notes:data.notes,download_url:downloadUrl,
      tampermonkey_install_url:validateTampermonkeyUrl(data.tampermonkey_install_url, downloadUrl, data.sha256),
      synced_at:Number.isFinite(data.synced_at) ? data.synced_at : 0};
  }
  function updateAction(manifest) {
    if (isTampermonkey && manifest.tampermonkey_install_url) {
      return {url:manifest.tampermonkey_install_url, button:'立即更新', link:'打开篡改猴安装链接',
        hint:'请在篡改猴的安装确认页点击更新，完成后刷新当前页面。'};
    }
    if (isOtherManager) {
      return {url:manifest.download_url, button:'查看新版源码', link:'查看脚本源码',
        hint:'可在脚本管理器中检查更新，或保存源码后手动导入。'};
    }
    return {url:INSTALL_PAGE + manifest.download_url, button:'立即更新', link:'打开安装确认页',
      hint:'由脚本猫确认安装更新，完成后刷新当前页面。'};
  }
  function openUpdate(manifest, status) {
    if (!manifest || !validateDownload(manifest.download_url, manifest.sha256)) return;
    const action = updateAction(manifest);
    try {
      if (typeof GM_openInTab === 'function') GM_openInTab(action.url, {active:true,insert:true});
      else {
        window.open(action.url, '_blank', 'noopener,noreferrer');
      }
      if (status) status.textContent = action.hint;
    } catch (_) {
      if (status) status.textContent = '未能打开，请使用下方的安装链接。';
    }
  }
  function documents() {
    const result = [document];
    try { if (window.top !== window && window.top.document && !result.includes(window.top.document)) result.push(window.top.document); } catch (_) {}
    return result;
  }
  function targets() {
    const result = [];
    for (const doc of documents()) {
      if (config.frame) {
        const frame = doc.querySelector(config.frame);
        if (frame && !watchedFrames.has(frame)) {
          watchedFrames.add(frame);
          frame.addEventListener('load', queueMount);
        }
        try {
          const child = frame?.contentDocument;
          const header = child?.querySelector(config.header);
          if (header?.parentElement) result.push({doc:child,root:header.parentElement,header});
        } catch (_) {}
      } else {
        const root = doc.querySelector(config.panel);
        if (!root) continue;
        const header = config.header ? root.querySelector(config.header) : null;
        result.push({doc,root,header});
      }
    }
    return result;
  }
  function addStyle(doc) {
    if (doc.querySelector('style[' + styleAttribute + ']')) return;
    const style = doc.createElement('style');
    style.setAttribute(styleAttribute, 'v1');
    style.textContent = `
      [${bannerAttribute}]{box-sizing:border-box!important;flex:0 0 auto!important;margin:8px 12px!important;padding:10px 12px!important;border:1px solid #3b597e!important;border-radius:6px!important;background:#172c44!important;color:#e5efff!important;text-align:left!important;font:12px/1.65 system-ui,sans-serif!important;overflow-wrap:anywhere!important;}
      [${bannerAttribute}] *{box-sizing:border-box!important;}
      [${bannerAttribute}] .spu-row{display:flex!important;align-items:center!important;gap:8px!important;flex-wrap:wrap!important;}
      [${bannerAttribute}] strong{flex:1 1 135px!important;font:600 12px/1.6 system-ui,sans-serif!important;color:inherit!important;}
      [${bannerAttribute}] button{position:static!important;transform:none!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;flex:0 0 auto!important;width:auto!important;min-width:0!important;min-height:30px!important;margin:0!important;padding:4px 9px!important;border:1px solid #5274a0!important;border-radius:4px!important;background:#24476e!important;color:#fff!important;cursor:pointer!important;font:500 12px/1.5 system-ui,sans-serif!important;}
      [${bannerAttribute}] button.spu-later{background:transparent!important;color:#d1def0!important;}
      [${bannerAttribute}] button:hover{background:#31567f!important;}
      [${bannerAttribute}] details{margin-top:6px!important;}
      [${bannerAttribute}] summary{cursor:pointer!important;font-size:11px!important;color:#c5d8f2!important;}
      [${bannerAttribute}] p{white-space:pre-wrap!important;margin:6px 0!important;color:inherit!important;font:11px/1.7 system-ui,sans-serif!important;}
      [${bannerAttribute}] a{font:11px/1.7 system-ui,sans-serif!important;color:#c9dfff!important;text-decoration:underline!important;}
      [${bannerAttribute}] :focus-visible{outline:2px solid #b6d5ff!important;outline-offset:3px!important;}
      [${bannerAttribute}][data-theme=light]{background:#f1f6ff!important;color:#263b56!important;border-color:#a6bddc!important;}
      [${bannerAttribute}][data-theme=light] summary,[${bannerAttribute}][data-theme=light] a{color:#284f83!important;}
      [${bannerAttribute}][data-theme=light] .spu-later{color:#284f83!important;}
      [${bannerAttribute}] [role=status]:empty{display:none!important;}
      @media(prefers-reduced-motion:reduce){[${bannerAttribute}],[${bannerAttribute}] *{transition:none!important;animation:none!important;}}
    `;
    (doc.head || doc.documentElement).appendChild(style);
  }
  function clearBanners() {
    for (const doc of documents()) {
      doc.querySelectorAll('[' + bannerAttribute + '="' + config.key + '"]').forEach(node => node.remove());
      if (config.frame) {
        try { doc.querySelector(config.frame)?.contentDocument?.querySelectorAll('[' + bannerAttribute + '="' + config.key + '"]').forEach(node => node.remove()); } catch (_) {}
      }
    }
  }
  function mount() {
    if (stopped || !latest?.available || compareVersions(latest.version, currentVersion) !== 1 || read(dismissKey, '') === latest.sha256) {
      clearBanners(); return;
    }
    for (const {doc,root,header} of targets()) {
      const action = updateAction(latest);
      const existing = root.querySelector('[' + bannerAttribute + '="' + config.key + '"]');
      if (existing?.getAttribute('data-sha256') === latest.sha256 &&
          existing.getAttribute('data-version') === latest.version &&
          existing.querySelector('a')?.getAttribute('href') === action.url &&
          (existing.querySelector('.spu-notes')?.textContent || '') === latest.notes) continue;
      existing?.remove(); addStyle(doc);
      const manifest = latest;
      const box = doc.createElement('section');
      box.setAttribute(bannerAttribute, config.key);
      box.setAttribute('data-sha256', manifest.sha256);
      box.setAttribute('data-version', manifest.version);
      box.setAttribute('aria-label', '脚本更新');
      if (config.theme === 'light') box.setAttribute('data-theme', 'light');
      const row = doc.createElement('div'); row.className = 'spu-row';
      const title = doc.createElement('strong'); title.textContent = '发现新版本 ' + manifest.version;
      const update = doc.createElement('button'); update.type = 'button'; update.textContent = action.button;
      const later = doc.createElement('button'); later.type = 'button'; later.className = 'spu-later'; later.textContent = '稍后';
      const status = doc.createElement('p'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
      update.addEventListener('click', () => openUpdate(manifest, status));
      later.addEventListener('click', () => {
        write(dismissKey, manifest.sha256); setLatest(latest);
        try { (header?.querySelector('button,a,[tabindex="0"]') || root.querySelector('button,a,[tabindex="0"]'))?.focus({preventScroll:true}); } catch (_) {}
      });
      row.append(title, update, later); box.append(row);
      const details = doc.createElement('details'), summary = doc.createElement('summary');
      summary.textContent = '更新说明'; details.append(summary);
      if (manifest.notes) { const note = doc.createElement('p'); note.className = 'spu-notes'; note.textContent = manifest.notes; details.append(note); }
      const hint = doc.createElement('p'); hint.textContent = action.hint;
      details.append(hint);
      const link = doc.createElement('a'); link.href = action.url;
      link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = action.link;
      details.append(link); box.append(details, status);
      if (header?.parentElement === root) header.insertAdjacentElement('afterend', box); else root.prepend(box);
    }
  }
  function queueMount() {
    if (mountTimer || stopped) return;
    mountTimer = setTimeout(() => { mountTimer = null; mount(); }, 250);
  }
  function setLatest(manifest, showDismissed = false) {
    if (stopped) return;
    latest = manifest;
    if (showDismissed && manifest?.available) write(dismissKey, '');
    if (manifest?.available && compareVersions(manifest.version, currentVersion) === 1 && read(dismissKey, '') !== manifest.sha256) {
      if (!observer && typeof MutationObserver === 'function') {
        observer = new MutationObserver(queueMount);
        for (const doc of documents()) if (doc.documentElement) observer.observe(doc.documentElement, {childList:true,subtree:true});
      }
    } else { observer?.disconnect(); observer = null; }
    mount();
  }
  function schedule(until) {
    clearTimeout(nextTimer);
    if (!stopped) nextTimer = setTimeout(() => { check(false).catch(() => {}); }, Math.max(1000, until - Date.now()));
  }
  function requestManifest() {
    return new Promise((resolve, reject) => {
      let settled = false, handle = null, abortRequested = false;
      const record = {cancel:() => finish(Error('aborted'), null, true)};
      const finish = (error, value, abort = false) => {
        if (settled) return;
        settled = true; clearTimeout(timer);
        if (activeRequest === record) activeRequest = null;
        if (abort) { abortRequested = true; try { handle?.abort(); } catch (_) {} }
        error ? reject(error) : resolve(value);
      };
      const timer = setTimeout(() => finish(Error('timeout'), null, true), 12500);
      activeRequest = record;
      const url = new URL(endpoint); url.searchParams.set('r', 'script-update');
      url.searchParams.set('name', identity.name); url.searchParams.set('namespace', identity.namespace);
      try {
        if (typeof GM_xmlhttpRequest !== 'function') throw Error('unsupported manager');
        handle = GM_xmlhttpRequest({method:'GET',url:url.href,timeout:10000,anonymous:true,
          onload:response => {
            try {
              if (Number(response.status) !== 200 || typeof response.responseText !== 'string' || response.responseText.length > 32768) throw Error('invalid response');
              if (response.finalUrl && new URL(response.finalUrl).origin !== base.origin) throw Error('redirect rejected');
              const body = JSON.parse(response.responseText);
              const manifest = body.code === 1 ? validateManifest(body.data) : null;
              if (!manifest) throw Error('invalid manifest');
              finish(null, manifest);
            } catch (error) { finish(error); }
          },
          onerror:() => finish(Error('network')),ontimeout:() => finish(Error('timeout'), null, true),onabort:() => finish(Error('aborted'))});
        if (abortRequested) { try { handle?.abort(); } catch (_) {} }
      } catch (error) { finish(error); }
    });
  }
  async function check(force = false) {
    if (stopped) return {kind:'stopped'};
    if (inFlight) return inFlight;
    const cached = read(cacheKey, null), now = Date.now();
    if (!force && cached && Number.isFinite(cached.until) && cached.until > now && cached.until <= now + CACHE_TTL) {
      const manifest = validateManifest(cached.data);
      if (manifest) { setLatest(manifest); schedule(cached.until); return {kind:cached.failed ? 'error' : 'ok',manifest}; }
    }
    const lease = read(leaseKey, null);
    if (lease && lease.owner !== owner && lease.until > now && lease.until <= now + LEASE_TTL) {
      schedule(lease.until + 500); return {kind:'waiting'};
    }
    write(leaseKey, {owner,until:now + LEASE_TTL});
    inFlight = (async () => {
      // Give sibling frames time to observe the short shared-storage lease.
      await new Promise(resolve => setTimeout(resolve, 50));
      try {
        if (stopped) return {kind:'stopped'};
        if (read(leaseKey, {owner}).owner !== owner) { schedule(Date.now() + LEASE_TTL); return {kind:'waiting'}; }
        const manifest = await requestManifest(), until = Date.now() + CACHE_TTL;
        if (stopped) return {kind:'stopped'};
        write(cacheKey, {until,data:manifest,failed:false}); setLatest(manifest, force); schedule(until);
        return {kind:'ok',manifest};
      } catch (_) {
        if (stopped) return {kind:'stopped'};
        const until = Date.now() + FAILURE_TTL;
        write(cacheKey, {until,data:{available:false},failed:true}); setLatest(null); schedule(until);
        return {kind:'error'};
      } finally {
        if (read(leaseKey, null)?.owner === owner) write(leaseKey, {owner:'',until:0});
        inFlight = null;
      }
    })();
    return inFlight;
  }
  async function manualCheck(control = null) {
    if (control?.disabled || stopped) return;
    const feedback = (label, message) => {
      if (control) {
        if (!control.isConnected || stopped) return;
        control.textContent = label;
        control.title = message + '；点击重新检查';
        control.setAttribute('aria-label', message + '，点击重新检查');
      } else window.alert(message);
    };
    if (control) { control.disabled = true; control.textContent = '检查中…'; }
    try {
      const result = await check(true);
      if (stopped) return;
      if (result.kind === 'waiting') { feedback('稍后重试', '另一个页面正在检查更新，请稍后再试。'); return; }
      if (result.kind !== 'ok') { feedback('重试更新', '暂时无法检查更新，请稍后重试。现有脚本功能不受影响。'); return; }
      const manifest = result.manifest;
      if (!manifest.available || compareVersions(manifest.version, currentVersion) !== 1) {
        feedback('暂无新版', '当前没有比 ' + currentVersion + ' 更高的面板更新。'); return;
      }
      setLatest(manifest, true);
      if (control) feedback('发现新版', '发现新版本 ' + manifest.version + '，请使用面板中的更新按钮。');
      if (targets().length) return;
      const action = updateAction(manifest).hint;
      if (window.confirm('发现新版本 ' + manifest.version + '\n\n' + manifest.notes.slice(0, 1500) + '\n\n' + action)) openUpdate(manifest);
    } finally {
      if (control?.isConnected) control.disabled = false;
    }
  }
  function onManualCheck(event) {
    const control = event.target?.closest?.('[data-script-panel-update-check="' + config.key + '"]');
    if (!control || config.panel && !control.closest(config.panel)) return;
    event.preventDefault();
    manualCheck(control).catch(() => {});
  }
  function onResume() { if (!document.hidden) check(false).catch(() => {}); }
  function start() {
    if (typeof GM_registerMenuCommand === 'function') {
      try { GM_registerMenuCommand('检查脚本更新', () => { manualCheck().catch(() => {}); }); } catch (_) {}
    }
    schedule(Date.now() + 500 + Math.floor(Math.random() * 1000));
    for (const doc of documents()) doc.addEventListener('click', onManualCheck);
    document.addEventListener('visibilitychange', onResume);
    window.addEventListener('pagehide', event => {
      if (event.persisted) return;
      stopped = true; clearTimeout(nextTimer); clearTimeout(mountTimer); observer?.disconnect();
      activeRequest?.cancel();
      document.removeEventListener('visibilitychange', onResume);
      for (const doc of documents()) doc.removeEventListener('click', onManualCheck);
    });
  }
  /* PANEL_UPDATE_TEST_HOOK */
  start();
}
// END script panel update bridge v1.

    function initialize() {
        runAssistant();
        runPanelUpdateBridge();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
    else initialize();
})();
