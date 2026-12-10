# 简历编写器（Resume Writer Studio）

一个本地优先、带 AI 能力的**结构化简历编辑器**。左侧导航分区录入，右侧 A4 实时预览，支持多套模板、多份简历管理、导出打印与分享链接。信息默认只存在浏览器本地，不上传服务器。

> 项目中的预置简历为**虚构示例数据**（通过 `?resume=lxz` 注入），仅用于功能演示。

## 功能概览

**简历编辑**
- 基础信息、教育经历、工作经历、项目经历、专业技能、荣誉证书分区录入
- 8 套可切换模板、模板排序、页面边距与主题色设置
- 头像上传（方形 112px）、A4 实时预览、导出打印为 PDF
- 多份简历管理：新建 / 复制 / 删除 / 切换，数据互不干扰
- 历史版本快照与对比

**AI 能力**（需浏览器联网，走内置匿名 LLM）
- AI 智能录入：自然语言或 PDF / Word / TXT / MD 文件导入，自动结构化为简历字段
- AI 求职助手：工具调用式分析、岗位匹配打分、话术改写，支持多轮 Agent 循环
- 长期记忆：记住求职偏好，可导出 / 导入迁移
- 中英双语切换

**求职工具箱**（9 个模块）
- 简历诊断（ATS 关键词检测）、岗位技能与专业优势建议、文案生成（求职信 / 自我介绍）
- 投递看板、模拟面试、版本对比、中英切换、版本历史、分享简历

**BOSS 直聘桥接扩展**
- 半自动浏览器扩展：在 BOSS 岗位页一键提取岗位名称/描述/工作内容/职责/要求/优先条件，送到工具箱预填
- 不登录、不抓取、不自动打招呼——只读取当前页面你正在看的岗位文本
- 详见 [`extension/boss-jd-bridge/README.md`](extension/boss-jd-bridge/README.md)

## 快速开始

```bash
npm install
npm run dev        # 本地开发，默认 http://localhost:5173
```

构建与测试：

```bash
npm run build      # 生产构建到 dist/
npm test           # Vitest 单元测试（344 项）
npm run lint       # Oxlint 代码检查
```

## AI 配置说明

`src/lib/cloudClient.js` 中的 `endpoint` 与 `publishableKey` 来自云服务 `publicConfig`。`publishableKey` 以 `wbpk_` 开头，是**设计为可公开的客户端配置**（不是 secret key），用于匿名调用 LLM，仓库中保留它可让 clone 后的 AI 功能直接可用。

- 该配置由原作者申请，调用额度归原作者所有；大量使用请替换为自己的云服务配置。
- 替换方式：修改 `src/lib/cloudClient.js` 顶部的 `CLOUD_CONFIG`，填入你自己的 `endpoint` 与 `publishableKey`。
- BOSS 扩展默认把岗位信息送到 `http://localhost:5173/`（本地开发地址）。部署到自己的地址后，改 `extension/boss-jd-bridge/` 里 `popup.js` 和 `content.js` 的 `TOOLBOX_URL`，以及 `popup.html` 的链接即可。

## 数据存储

所有简历数据保存在浏览器 `localStorage`，按域名隔离：
- `resume-builder-v2`：当前简历
- `resume-builder-library-v1`：简历库
- `resume-builder-active-v1`：当前激活简历
- `resume-builder-agent-memory-v1`：AI 长期记忆

清除浏览器站点数据会清空简历，重要内容请用「导出」功能备份。

## 目录结构

```
src/
  components/       编辑器、预览、工具箱 UI
  lib/              存储、导入、分享、ATS、文案、记忆等纯逻辑
  agent/            工具定义、调度与 Agent 循环
  data/             简历数据模型与模板
  __tests__/        单元测试
extension/
  boss-jd-bridge/   BOSS 直聘半自动桥接扩展（Manifest V3）
```

## 技术栈

React 18 + Vite 5 + Vitest + jsdom + Testing Library + Oxlint。
AI 能力通过 `@tencent-ai/workbuddy-cloud-sdk` 调用匿名 LLM，无内置 API Key。

## 说明

- 项目为个人求职工具，按「现状」开源供参考与二次开发，不提供商业支持。
- 扩展仅在浏览器内读取当前页面可见文本，不采集账号、不自动投递，请自行评估是否合规使用。
- 线上演示链接由原作者单独部署维护，开源仓库不含部署密钥。
