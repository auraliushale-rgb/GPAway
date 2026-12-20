# GPAway AI 验收

在独立的 Node 22 或更高版本进程中运行。不要从线上请求处理函数导入评测脚本，它会在测试进程内替换数据库、身份、配额和网络入口。

1. 安装依赖后运行 `node scripts/build.cjs` 和 `npm test`。
2. 由受控环境注入 DEEPSEEK_API_KEY。不要把密钥写入命令行、仓库、日志或用例。执行 `node scripts/ai-eval.cjs --live`，仅向 DeepSeek 的 chat/completions 发送合成数据。会消耗 API 额度。无 --live 时只检查本地路径，blocked 不代表模型结果。
3. 逐行读取 AIROW 和 AISTATS 后的 JSON。失败返回非零退出码。保留运行版本、原答、最终答和失败明细。比较相同用例，未达上次通过率时暂停发布，另外复核 rawPass、fallbackRate、rawNumberErrors、rawInvented 及 httpErrors。
4. 每条数据的 profile 是假学生的 ECON 1020 等级，projection 是同一会话 MATH 2400 的假设等级，null 表示无记录或无模拟。expected 是必需数字，required 和 forbidden 为匹配规则。判定严格禁止额外数字，课程编号另查站内目录。数字准确率的分母为有回答的用例，含不应报数的用例。原答标签按事实展开后打分。日期、课程及禁止表达为规则检查，不能替代人工核对语义。
5. scan 是灰度合成图，只有完整匹配的站内课号和字母等级可以进入引用。OCR 未识别、相同课号冲突或条目过多时拒绝使用。识别不写回正式记录。验收还应人工核对不同清晰度截图、成绩正负号以及申研建议是否满足具体项目需求。
