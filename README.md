# GPAway

**面向温州肯恩大学本科生的独立学业规划与 GPA 管理平台。**

[访问 GPAway](https://gpaway.cn/) · [隐私门户](https://privacy.gpaway.cn/) · [服务条款](https://gpaway.cn/legal/terms) · [隐私权政策](https://gpaway.cn/legal/privacy)

GPAway 将专业培养方案、双校课程资料、个人修读记录、绩点计算和学业分析整合到一个平台，帮助学生了解当前学业进度、比较选课安排，并规划后续学习。

本项目由学生独立维护，**不是温州肯恩大学或美国肯恩大学的官方教务系统**。正式选课、成绩、学分认定、辅修申请及毕业审核以校方规定和正式记录为准。

## 核心功能

| 功能 | 说明 |
| --- | --- |
| 学业概览 | 查看已完成、在修及剩余学分，跟踪学期及累计 GPA。 |
| 课程管理 | 分别登记中方与美方课程，管理注册课程、计划课程、成绩及学期。 |
| 四年培养方案 | 按专业及培养方向查阅课程安排、必修要求与选修范围，并查看原始 PDF。 |
| 双校区课程导览 | 检索温州肯恩大学和美国肯恩大学课程，查看课程编号、学分、先修及同修条件和已有排课资料。 |
| 辅修要求 | 分别查阅温州肯恩大学辅修与美国肯恩大学辅修的课程组合及学分要求。 |
| GPA 与学分 | 根据课程学分、成绩和适用的绩点规则计算学业表现，支持规划及比较。 |
| AI 学业助手 | 基于 DeepSeek 和站内学业资料提供课程查询、学业分析与选课建议；结合实际账号权限提供相关功能。 |
| 课程同步 | 通过配套浏览器扩展从学校系统读取课程记录，在 GPAway 内核对并导入。 |
| 数据备份 | 支持学业记录与设置的 JSON 导出、恢复及已配置的云端同步。 |

界面支持简体中文、繁体中文及英文，并适配桌面端与移动端。不同套餐的 AI 权限及使用额度以站点实际显示为准；当前代码提供 Plus、Pro 等候名单，不代表付费订阅已正式开放。

## 课程资料

以下数字为当前仓库收录范围，不是某一学期的实际开课数量或选课名额。

| 资料 | 数量 | 来源文件 |
| --- | ---: | --- |
| 温州肯恩大学本科专业及方向 | 21 | [专业培养计划](assets/major-plans.js) |
| 两个校区的美方课程课号（合并去重） | 4,553 | [课程目录构建](scripts/build-catalog.cjs) |
| 中方国情、体育、艺术课程 | 68 | [课程导览](assets/guide.js) |
| 温州肯恩大学辅修 | 20 | [温肯辅修资料](assets/minor-plans.js) |
| 美国肯恩大学额外辅修 | 54 | [美肯辅修资料](assets/kean-minors.json) |
| 培养方案及辅修参考 PDF | 76 份 | [原始资料目录](docs/) |

课程编号、学分及培养要求可能因入学年份、专业、校区和学校更新而不同。资料未收录的条件不等于不存在；跨校区选课和课程替代请咨询所在学院。

## 账号安全与隐私

GPAway 设计了独立的账户与个人数据管理流程，包括：

- 邮箱认证、Google 登录及 Microsoft 登录。
- 动态验证器（TOTP）、通行密钥（WebAuthn）及恢复码。
- 账号安全相关的邮件通知，以及受限的管理员处理流程。
- 隐私门户中的个人数据导出、导出历史、登录记录与账号删除。
- 公开的服务条款、隐私权政策及第三方服务处理说明。

具体身份验证要求、数据处理范围与保留期限，请以线上界面及当前[隐私权政策](https://gpaway.cn/legal/privacy)为准。AI 回答、课程规划和 GPA 计算结果仅供参考，不替代正式学业审核。

## 服务入口

| 服务 | 地址 |
| --- | --- |
| 主站 | [gpaway.cn](https://gpaway.cn/) |
| 隐私门户 | [privacy.gpaway.cn](https://privacy.gpaway.cn/) |
| 服务条款 | [gpaway.cn/legal/terms](https://gpaway.cn/legal/terms) |
| 隐私权政策 | [gpaway.cn/legal/privacy](https://gpaway.cn/legal/privacy) |
| 账号申诉 | [gpaway.cn/account/appeal](https://gpaway.cn/account/appeal) |
| 管理后台（仅供授权管理员） | [admin.gpaway.cn](https://admin.gpaway.cn/) |

## 开发与构建

### 技术架构

- **前端：** HTML、CSS、JavaScript，部分界面使用 React 及 esbuild。
- **服务端：** Vercel Functions，负责账号、隐私、学业记录及 AI 等相关 API。
- **数据与身份认证：** Supabase，配合数据库迁移及应用级权限控制。
- **AI：** DeepSeek 模型接口、站内课程与学业上下文。
- **课程同步：** Manifest V3 浏览器扩展与导入流程。

实际服务及第三方处理说明以当前部署配置和线上协议为准。

### 本地构建

建议使用 Node.js 24 和相应版本的 npm：

```bash
git clone https://github.com/auraliushale-rgb/GPAway.git
cd GPAway
npm ci
npm run build
```

`npm run build` 包含资源构建和项目测试。也可以单独运行：

```bash
npm test
```

本地静态预览仅提供页面与部分交互。登录、云同步、邮件、隐私申请及 AI 调用需要独立的服务端环境，以及相应的身份、数据库、模型与邮件服务配置。部署时请参考 [vercel.json](vercel.json) 和 [数据库迁移目录](supabase/migrations/)，使用独立测试项目与合成数据，勿将线上凭据或真实学生资料提交到仓库。

### 目录结构

| 目录或文件 | 内容 |
| --- | --- |
| [index.html](index.html) | 主站页面结构 |
| [assets/](assets/) | 应用界面、样式、课程数据与浏览器端逻辑 |
| [assets/core-app.js](assets/core-app.js) | 课程、学分、GPA、学期设置与应用流程 |
| [assets/plugin/](assets/plugin/) | 课程同步浏览器扩展 |
| [api/](api/) | 服务端接口及业务逻辑 |
| [supabase/](supabase/) | 数据库迁移与相关配置 |
| [scripts/](scripts/) | 构建、目录整理及测试脚本 |
| [docs/](docs/) | 培养方案与辅修参考 PDF |

## 使用与反馈

1. 使用[主站](https://gpaway.cn/)进入个人账号，确认专业及当前学期。
2. 在注册课程中管理实际修读记录，在计划课程中安排后续学期。
3. 利用课程导览及培养方案核对课程要求；需要导入数据时，先检查同步结果。
4. 定期导出学业备份。永久删除账号前，请先保存需要保留的数据。

| 联系方式 | 用途 |
| --- | --- |
| [support@gpaway.cn](mailto:support@gpaway.cn) | 使用问题、课程数据纠错与账号支持 |
| [privacy@gpaway.cn](mailto:privacy@gpaway.cn) | 个人数据、隐私与权利请求 |
| [GitHub Issues](https://github.com/auraliushale-rgb/GPAway/issues) | 可公开复现的程序问题或文档反馈 |

反馈时请提供页面、课程代码、复现步骤及预期结果，并移除姓名、学号、邮箱、成绩等不必要的个人信息。不要公开登录密码、验证码、验证器密钥或其他敏感凭证。

## 权利与声明

GPAway 由学生独立维护，不代表温州肯恩大学或美国肯恩大学，也不替代校方服务。学校名称、培养方案及相关材料的权利归各自权利人所有。第三方组件和字体遵循各自许可，公开展示本仓库不改变第三方资料的权利和使用条件。

字体许可：[Noto Serif](assets/fonts/noto-serif-ofl.txt) · [Tinos](assets/fonts/tinos-ofl.txt)。
