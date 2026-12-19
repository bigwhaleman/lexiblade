# 词锋对决 · LexiBlade

词锋对决 · LexiBlade — 多词库竞技与词汇精练平台

## 在线访问

- **完整版主站（从简平台）**：[https://lexiblade.congjianai.com](https://lexiblade.congjianai.com)
- **GitHub Pages 静态镜像**：[https://bigwhaleman.github.io/lexiblade/](https://bigwhaleman.github.io/lexiblade/)

> **全栈能力说明**：本站包含服务端接口（`server/api.mjs`，依赖持久化 SQLite 与平台 AI 能力）。GitHub Pages 镜像提供纯静态前端浏览与离线仿真能力；涉及 `/api/*`、云端存储或站内 AI 交互的完整体验请访问主站：[https://lexiblade.congjianai.com](https://lexiblade.congjianai.com)。

## 版本与同步信息

- 同步来源：从简平台线上最新运行版本（`slug: lexiblade`，修订号 `rev 100196`，平台发布日期 `2026-12-08`）
- 同步日期：2026-12-19

## 目录结构

- `public/`：静态前端构建产物（由 `.github/workflows/pages.yml` 自动部署至 GitHub Pages）
- `server/`：平台后端接口源码（`server/api.mjs`，已剔除任何运行时状态与密钥）
- `.github/workflows/pages.yml`：GitHub Pages 自动部署工作流

## 本地预览

```bash
# 方式一：纯静态预览前端
python3 -m http.server 8080 --directory public

# 方式二：在从简平台环境内全栈调试（含 server/api.mjs）
oc-site dev . --port 8787
```
