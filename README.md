# 路南云 · 学习通 & 智慧树 AI 研习助手

学习通（超星）+ 智慧树双平台刷课与自动答题用户脚本 · 同一套研习侧边栏 · 答题统一走你配置的模型接口

一个运行在浏览器用户脚本管理器（脚本猫 / Tampermonkey / Violentmonkey）里的双平台辅助工具。学习通与智慧树共用同一套右侧「研习」侧边栏；答题只调用你在「设置 → AI 接口」里填写的模型，不使用第三方题库，已移除支付、积分、赞赏、QQ 等无关模块。

<p>
  <img width="49%" src="docs/images/panel-light.png" alt="功能面板（浅色）">
  <img width="49%" src="docs/images/panel-dark.png" alt="功能面板（深色）">
</p>

<p>
  <img width="27.5%" src="docs/images/settings-light.png" alt="设置面板（浅色）">
  <img width="27.5%" src="docs/images/settings-dark.png" alt="设置面板（深色）">
</p>

> 截图取自脚本自身样式，深浅色跟随系统。

## 功能

| 模块 | 说明 |
| --- | --- |
| 一键答题 | 识别当前页面题目，调用你配置的 AI 生成答案并自动填入 |
| 刷章节测验 | 学习通按章节顺序自动推进，完成测验后跳转下一节 |
| API 专刷 | 学习通独立页面批量刷视频与文档 |
| 抢答监控 | 学习通轮询课程活动，出现抢答题自动抢占 |
| 智慧树刷课 | 自动播放视频/音频并切换资源，支持共享课、AI 课程与新版智慧慕课 |
| 智慧树新形态课程 | 在 `ai-smart-course-student-pro.zhihuishu.com/learnPage` 等页面自动刷课，解析「必学 X/Y」与「已完成」进度；自动打开「去提升」掌握度测验并用你配置的模型答题、自动提交，结果页达标后自动返回并切换到下一知识点 |
| 智慧树答题 | 作业、考试、随堂题与掌握度测验统一走你的模型接口 |
| 多接口管理 | DeepSeek / OpenAI / Ollama 及任意 OpenAI 兼容接口，可并存并设置默认与当前使用 |
| 容灾切换 | 当前接口出错时自动按顺序切换到其他已启用接口 |
| 答题正确率 | 可设置 0–100%，按概率故意答错或跳过 |
| 粘贴解除 | 解除复制、粘贴、右键与选择限制；智慧树默认开启，可在面板关闭 |

## 安装

安装地址（推荐，支持自动更新）：

https://raw.githubusercontent.com/guanyisheng/lunan-chaoxing-helper/main/lunan-chaoxing-helper.user.js

1. 安装用户脚本管理器：[脚本猫](https://scriptcat.org/)（推荐）或 Tampermonkey / Violentmonkey。
2. 打开上面的安装地址，管理器会弹出安装界面，确认安装。
3. 打开学习通或智慧树页面，右侧会出现「研习」竖条，点击展开同一套面板。

之后只要把改动推到 GitHub `main`，并提高脚本头里的 `@version`，管理器会按 `@updateURL` 自动检查并提示更新。

## 配置 AI 接口

脚本不自带任何 AI 服务，也不含任何密钥，需要你填入自己的接口。打开面板「设置 → AI 接口」：

1. 点顶部的 `+ DeepSeek` / `+ OpenAI` / `+ Ollama` 新增一个配置
2. 填写 **API 地址**，必须是完整的 `chat/completions` 地址，例如 `https://api.deepseek.com/v1/chat/completions`
3. 填写 **API Key**，然后点「获取模型列表」拉取可用模型并选择

Ollama 本地地址 `http://localhost:11434/v1/chat/completions` 无需 Key。学习通与智慧树共用这份接口配置。

## 侧边栏开关

以下开关统一在右侧「研习」侧边栏的「设置」中调整，智慧树与学习通共用同一套界面与 API 配置，开关会自动持久化保存：

- 自动播放
- 自动下一集
- 自动答题
- 答完自动提交
- 静音
- 跳过答题章节
- 粘贴解除
- 答题正确率

## 目录结构

```
src/00-header.js                                 脚本头（@match / @grant / 版本号）
src/10-sidebar-api.js                            模块一：研习侧边栏、API 管理与学习通刷课
src/20-zhs-engine.js                             模块二：智慧树刷课、答题与新形态课程
src/30-paste-unlock.js                           模块三：智慧树复制粘贴解除
scripts/build.sh                                 按顺序拼接 src 并同步安装文件
scripts/sync-userjs.sh                           仅把聚合源码复制到安装文件
路南云🏅学习通AI研习助手|刷课+答题+API专刷.js   构建产物（源码聚合，勿直接手改）
lunan-chaoxing-helper.user.js                    安装 / 自动更新入口（与聚合源码同步）
vendor/                                          合并前下载的智慧树原始脚本副本
```

改功能时编辑 `src/` 下对应模块，然后运行 `./scripts/build.sh` 生成聚合源码并同步安装文件，再推送 `main`。

- 本工具仅供学习研究，请遵守课程与平台规则。
