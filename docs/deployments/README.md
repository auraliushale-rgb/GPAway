# GPAway-WKU 部署历史

此目录保存迁移时可查询的历史元数据，时间采用 UTC。新仓库的 Deployments 页面只展示在新仓库实际发起的部署。原始提交编号指向旧仓库，原始日志、构建产物和环境变量不在此目录。

| 平台 | 记录数 | 内容 |
| --- | ---: | --- |
| [GitHub Pages 部署](pages.json) | 76 | 原始部署编号、分支、提交、时间与状态事件 |
| [GitHub Pages 构建](builds.json) | 76 | 构建结果、提交、时间及耗时 |
| [Vercel 部署](vercel.json) | 292 | gpaway 项目中来源仓库标记为 GPAway-WKU 的部署，含原分支、提交编号、目标环境和状态 |

部署与构建由平台分别记录，数量可能不同。Vercel 中直接上传文件产生的部署没有对应 Git 提交，保留在原项目中。此目录仅用于追溯，不执行发布或回滚。

## 按来源分支统计

| 原分支 | Vercel 部署次数 |
| --- | ---: |
| main | 4 |
| archive/production-20261212 | 1 |
| launch/major-change-suspension | 191 |
| feature/compliance-subdomains | 11 |
| launch/public-terms | 7 |
| launch/account-verification-update | 7 |
| launch/google-identity | 47 |
| launch/facebook-login | 3 |
| launch/login-stability | 6 |
| launch/email-code | 7 |
| launch/cloud-identity | 1 |
| launch/gpaway | 7 |
