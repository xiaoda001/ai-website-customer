# 云迹科技官网与 AI 客服

Next.js + TypeScript 官网，配套 FastAPI、PostgreSQL、Qdrant 的知识问答与管理后台。用户角色从服务端登录会话识别，浏览器不提交角色作为授权依据。

## 当前功能

- 五个官网页面：主页、产品中心、售后支持、关于我们、联系我们。
- 全站智能客服窗口：先识别闲聊、导航、知识问答、转人工或不明确请求；支持拆分复合问题，按需进行 SSE 流式回答、资料引用、人工转接表单和白名单页面跳转卡片。
- 员工登录、管理员初始化、账号创建、预设角色调整和账号停用。
- 登录失败按来源 IP 与账号组合限流，降低密码猜测频率。
- PDF、DOCX、TXT、Markdown、CSV 上传解析，按公开/内部/机密分级建立 Qdrant 索引。
- 文本 RAG：语义向量召回、PostgreSQL 关键词召回、RRF 融合、Reranker 重排和带引用回答。
- LangGraph 编排客服流程：意图分类后按任务路由到产品数据工具、权限内知识检索、直接答复或无可靠资料分支；知识检索仍由服务端按当前会话角色执行，模型不能指定角色或访问任意资料。
- 会话短期记忆：客服对话在 PostgreSQL 中保存，按会话滑动保留 7 天；模型使用最近 8 条消息和定期生成的摘要，用户可清空会话。
- 资料驱动评测：Recall@5、MRR@5、nDCG@5、权限隔离和检索延迟。
- 管理后台观测首 token、阶段耗时、失败和工具调用；请求内容和观测记录保留 7 天，模型调用与成本记录保留 90 天。为支持会话记忆，对话文本单独存储并在过期后清理。
- 评测同时检查低权限角色是否意外召回内部或机密资料。

意图类别、页面别名和明确短语由 `services/api/app/intent/config.json` 管理；分类提示词位于 `services/api/app/intent/prompts/intent_classifier.md`；分流与结果校验逻辑在 `services/api/app/intent/`。这些设置目前通过代码仓库和 Git 管理，修改后重启 API 生效，暂未提供后台编辑界面。

## 本地依赖

PostgreSQL 与 Qdrant 独立运行在 Docker 中：

- PostgreSQL：`127.0.0.1:5432`，数据库 `yunji`。
- Qdrant REST：`127.0.0.1:6333`，gRPC：`127.0.0.1:6334`。
- 数据卷：`yunji_postgres_data`、`yunji_qdrant_data`。

根目录 `.env` 保存本机数据库和模型服务凭据，该文件已被 Git 忽略。对话模型使用 `LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`；向量模型使用 `EMBEDDING_BASE_URL`、`EMBEDDING_API_KEY`、`EMBEDDING_MODEL` 和 `EMBEDDING_DIMENSIONS`；重排模型使用 `RERANK_BASE_URL`、`RERANK_API_KEY`、`RERANK_MODEL`。三类服务可分别来自不同供应商。旧 `.env` 若没有 Embedding 或 Reranker 独立配置，会暂时沿用 LLM 的地址和密钥；建议迁移时补齐独立变量。Embedding 配置缺失或不可用时，上传/检索会明确失败；Reranker 不可用时会退回融合后的检索结果。未配置对话模型时，生成式问答会提示缺少配置。视觉、语音、图像和视频能力暂未接入。

HTTPS 部署时将 `SESSION_COOKIE_SECURE=true`；本机 HTTP 开发默认关闭。

## 启动 API

```powershell
Set-Location services/api
uv sync --cache-dir ..\..\.cache\uv
uv run --cache-dir ..\..\.cache\uv uvicorn app.main:app --host 127.0.0.1 --port 8000
```

首次启动会自动创建数据表。创建第一个管理员（密码在输入时不回显）：

```powershell
uv run --cache-dir ..\..\.cache\uv python -m app.bootstrap_admin
```

如果 `admin` 已存在但密码不匹配，启动时的 `BOOTSTRAP_ADMIN_PASSWORD` 不会覆盖旧密码。可在 API 项目目录运行以下命令交互式重置；输入的新密码不会显示在终端：

```powershell
uv run --cache-dir ..\..\.cache\uv python -m app.reset_admin_password
```

也可以明确要求使用 `.env` 中的 `BOOTSTRAP_ADMIN_USERNAME` 和 `BOOTSTRAP_ADMIN_PASSWORD`：已有管理员会重置密码；管理员不存在时会创建该账号；如果同名账号是非管理员，则命令会停止，避免自动提权。

```powershell
uv run --cache-dir ..\..\.cache\uv python -m app.reset_admin_password --from-bootstrap-env
```

若 Web/API 运行在 Docker Compose 中，则在项目根目录运行：

```powershell
docker compose -f compose.app.yaml exec -it api python -m app.reset_admin_password
```

重置会重新启用该管理员账号并撤销它的旧会话。

API 文档：<http://127.0.0.1:8000/docs>；健康状态：<http://127.0.0.1:8000/api/health>。

## 启动网页

在另一个 PowerShell 窗口，从项目根目录运行：

```powershell
pnpm --dir apps/web dev
```

打开 <http://localhost:3000>。员工登录入口为 <http://localhost:3000/login>，管理员后台为 <http://localhost:3000/admin>。

## Docker 运行网页和 API

PostgreSQL 与 Qdrant 继续按当前方式独立部署；Compose 只启动 Web 和 API。所有启动方式统一读取根目录 `.env`。如果还没有 `.env`，先复制 `.env.example` 并填写真实凭据；已有 `.env` 时直接维护它，不要覆盖。

1. 在 Windows/Mac Docker Desktop 上保持 PostgreSQL 与 Qdrant 的宿主机端口开放。`.env` 中可继续用 `127.0.0.1`；容器启动时会自动将数据库与 Qdrant 地址转换为 `host.docker.internal`。
2. 在项目根目录运行：

```powershell
docker compose -f compose.app.yaml up -d --build
```

3. 打开 <http://localhost:3000>。上传资料会保存在 Compose 命名卷 `yunji_uploads` 中。
4. 首次启动后，管理员账号由 `.env` 中的 `BOOTSTRAP_ADMIN_USERNAME` 和 `BOOTSTRAP_ADMIN_PASSWORD` 创建；登录后从运行环境中移除初始化密码。

停止应用：

```powershell
docker compose -f compose.app.yaml down
```

`.env` 不应提交。公网部署时需配置 HTTPS、`SESSION_COOKIE_SECURE=true`、真实 Web/API 域名和精确的 CORS 来源；不要直接沿用本机默认地址。

## 真实项目资料与评测

需求记录有 33 份资料，但原始文档没有放入这个工作区。管理员登录后可在“知识资料”页面上传原件；索引和评测基于实际上传内容生成。空资料时系统不会创建虚构评测样本。真实检索质量、模型兼容性、延迟和费用尚未基于这 33 份资料验收。

## 权限规则

| 服务端角色 | 可检索资料 |
|---|---|
| 访客、客服专员 | 公开 |
| 客服主管 | 公开、内部 |
| 管理员 | 公开、内部、机密 |

资料密级在向量检索过滤条件中应用。登录态使用 HttpOnly Cookie 和服务端会话表；账号角色变更/停用会撤销该账号的现有会话。

## 提交前检查

提交前会在本机检查 Python 语法、TypeScript 类型和 Web ESLint。首次克隆后，在项目根目录运行一次：

```powershell
git config core.hooksPath .githooks
```

之后每次 `git commit` 都会自动执行这些检查；任一检查失败时，提交会被阻止。需要先安装项目依赖，并确保 `uv` 和 `pnpm` 可在终端中使用。
