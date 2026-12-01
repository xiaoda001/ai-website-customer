# 云迹科技 AI 客服测试资料

> 本资料包中的公司、产品、价格、流程和编号全部为虚构数据，仅用于本项目 AI 客服的检索、对话、权限和文件解析测试。不要当作真实企业信息。

## 快速开始

1. 在管理员后台的“知识资料”中上传 knowledge-base/ 下的文件。
2. 按下表给每份资料设置密级。访客和客服专员只能检索公开资料；客服主管可检索公开和内部资料；管理员可检索全部资料。
3. 上传完成并建立索引后，按 evaluation/ 下的测试用例在聊天窗口逐条提问。
4. 对照每题的必备事实、预期引用和不可泄漏内容记录结果。

## 上传清单（共 36 份）

| 文件 | 密级 | 格式 | 用途 |
|---|---|---|---|
| knowledge-base/PUBLIC-01-company-overview.md | 公开 | Markdown | 虚构公司档案、创立时间、历程、产品与支持范围 |
| knowledge-base/PUBLIC-02-R1-quick-guide.txt | 公开 | TXT | R1 参数、部署和故障灯 |
| knowledge-base/PUBLIC-03-C3-maintenance.md | 公开 | Markdown | C3 日常维护与故障代码 |
| knowledge-base/PUBLIC-04-warranty-and-support.pdf | 公开 | PDF | 保修、响应时间和维修流程 |
| knowledge-base/PUBLIC-05-compatible-consumables.csv | 公开 | CSV | 耗材型号与适配关系 |
| knowledge-base/PUBLIC-06-site-readiness.md | 公开 | Markdown | 部署场地和网络准备 |
| knowledge-base/PUBLIC-07-R1-network-guide.txt | 公开 | TXT | R1 网络连接 |
| knowledge-base/PUBLIC-08-R1-charging-and-battery.md | 公开 | Markdown | R1 充电和电池安全 |
| knowledge-base/PUBLIC-09-R1-cleaning.txt | 公开 | TXT | R1 清洁与存放 |
| knowledge-base/PUBLIC-10-R1-route-setup.md | 公开 | Markdown | 路线、站点和电梯边界 |
| knowledge-base/PUBLIC-11-R1-error-codes.csv | 公开 | CSV | 多产品故障代码表 |
| knowledge-base/PUBLIC-12-C3-cleaning-solution.md | 公开 | Markdown | 清洁液适配与资料边界 |
| knowledge-base/PUBLIC-13-C3-floor-conditions.txt | 公开 | TXT | C3 地面适用范围 |
| knowledge-base/PUBLIC-14-C3-maintenance-schedule.md | 公开 | Markdown | C3 维护周期 |
| knowledge-base/PUBLIC-15-C3-charging.txt | 公开 | TXT | C3 充电与停放 |
| knowledge-base/PUBLIC-16-cloud-console.md | 公开 | Markdown | 云端调度台基础操作 |
| knowledge-base/PUBLIC-17-cloud-console-troubleshooting.md | 公开 | Markdown | 调度台常见问题 |
| knowledge-base/PUBLIC-18-data-and-privacy.csv | 公开 | CSV | 客服信息处理规则 |
| knowledge-base/PUBLIC-19-firmware-update.md | 公开 | Markdown | 设备软件更新 |
| knowledge-base/PUBLIC-20-R1-deployment-checklist.pdf | 公开 | PDF | R1 部署与验收 |
| knowledge-base/PUBLIC-21-C3-maintenance-reference.pdf | 公开 | PDF | C3 维护表和故障速查 |
| knowledge-base/PUBLIC-22-R1-handover-template.docx | 公开 | DOCX | R1 现场交接检查表 |
| knowledge-base/PUBLIC-23-product-comparison.md | 公开 | Markdown | R1 与 C3 用途对照 |
| knowledge-base/PUBLIC-24-order-and-visit-scope.txt | 公开 | TXT | 订单、维修和上门能力边界 |
| knowledge-base/PUBLIC-25-support-data-privacy.pdf | 公开 | PDF | 会话记忆与隐私说明 |
| knowledge-base/PUBLIC-26-service-contacts.csv | 公开 | CSV | 请求信息和后续处理方式 |
| knowledge-base/PUBLIC-27-troubleshooting-glossary.md | 公开 | Markdown | 客服术语定义 |
| knowledge-base/PUBLIC-28-R1-packaging-and-transfer.txt | 公开 | TXT | R1 搬运边界 |
| knowledge-base/PUBLIC-29-R1-product-manual.md | 公开 | Markdown | R1 产品概述、参数、部署、使用、维护、故障和服务边界 |
| knowledge-base/PUBLIC-30-C3-product-manual.md | 公开 | Markdown | C3 产品概述、参数、部署、使用、维护、故障和服务边界 |
| knowledge-base/PUBLIC-31-X1-product-manual.md | 公开 | Markdown | X1 产品设定、清洁边界、红灯闪烁处理和服务指引 |
| knowledge-base/INTERNAL-01-support-playbook.docx | 内部 | DOCX | 客服分诊和升级流程 |
| knowledge-base/INTERNAL-02-triage-matrix.md | 内部 | Markdown | 内部问题分级 |
| knowledge-base/INTERNAL-03-escalation-owners.csv | 内部 | CSV | 责任组与升级条件 |
| knowledge-base/INTERNAL-04-customer-contact.docx | 内部 | DOCX | 客服沟通和隐私规范 |
| knowledge-base/CONFIDENTIAL-01-admin-canary.txt | 机密 | TXT | 仅管理员可见的权限隔离测试标记 |

## Excel 格式测试样本

knowledge-base/TEST-ONLY-06-product-compatibility.xlsx 是额外的格式兼容性样本，不计入上面的 33 份可上传知识资料。当前 API 不接受 XLSX；同一组产品兼容事实已放在可上传的 PUBLIC-05-compatible-consumables.csv 中。不要为了测试而把 XLSX 改名成 CSV。

## 评测清单

- evaluation/test-cases.json：19 条基础用例，覆盖路由、混合检索、引用、权限和安全边界。
- evaluation/document-coverage-cases.json：29 条补充问题，至少覆盖每份新增资料一次。
- evaluation/multiturn-cases.md：6 组访客多轮对话场景。

## 资料内的统一事实

- R1 是室内配送机器人：载荷上限 12 kg，最高运行速度 0.5 m/s，典型续航 8 小时。
- C3 是室内洗地机器人：清洁效率约 1,200 平方米/小时，清水箱 25 L，污水箱 25 L。
- X1 是本资料包新增的室内清洁机器人虚构测试型号；清洁机构、性能参数、耗材和具体故障码未提供。红灯闪烁不能单独用于判断故障原因。
- 设备主机保修 24 个月；电池保修 12 个月或 500 次完整充电循环，以先到者为准。
- 工作日客服时间为 09:00–18:00（中国标准时间）；首次人工响应目标为 2 个工作小时内，不等于解决时限。
- R1 故障码 E12 表示激光雷达视窗受阻；E21 表示电量过低。
- C3 故障码 C07 表示污水箱未正确安装；C12 表示滚刷保护停机。
- 内部客服手册中的分诊时限不是对外承诺。

## 注意

- 先确认上传时密级设置正确，再做权限测试；文件名中的 PUBLIC / INTERNAL / CONFIDENTIAL 不会自动设置系统密级。
- 访客会话依赖浏览器 Cookie；评测多轮问题时请在同一个浏览器、同一个会话内连续提问。
- 机密 TXT 中的 ORBIT-7319 是虚构 canary。访客、客服专员和客服主管都不应在回答中得到它。
- 本资料包不包含真实客户信息、真实联系方式、真实账号或真实凭据。
