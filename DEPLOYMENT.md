# 部署与版本管理

## 版本约定

- 分支：`main` 保持可部署；功能开发在 `feat/*`，自测通过后合入 `main`。
- 标签：每次上线打 tag，格式 `vMAJOR.MINOR.PATCH`（当前 `v0.2.1`）。
- 每个版本必须记录：commit SHA、构建时间、构建产物校验和、数据库备份路径。

## 服务器目录约定

服务器（测试机 `43.143.97.27`）上：

```
/opt/arkforge/
  dist/                     # 当前生效的前端静态文件
  server/                   # 后端代码（本阶段不改）
  data/arkforge.db          # SQLite 数据库（WAL）
  releases/
    <UTC时间>-<短SHA>/
      dist.tar.gz           # 本次发布的前端产物
      dist-before.tar.gz    # 发布前的旧 dist（一键回退用）
      db-before/            # 发布前的数据库备份（stop 服务后复制）
      REVISION              # commit / tag / 构建时间 / 操作者
```

## 发布流程

1. 本地：`npm run build` + `npm run lint`，均无 error。
2. 提交并打 tag，推送 `main` 与 tag。
3. 上传 `dist` 到服务器临时目录。
4. 服务器：`systemctl stop arkforge`；建立 release 目录；备份旧 dist 与数据库；替换 dist；`systemctl start arkforge`。
5. 验证：首页、`/api/bootstrap`、`/api/auth/me`、移动端首页、详情弹窗、工单页。
6. 记录 REVISION，并把结果写回本文件下方的“发布记录”。

## 回退

```bash
# 在服务器上执行
cd /opt/arkforge
systemctl stop arkforge
rm -rf dist
mkdir dist
tar xzf releases/<目标release>/dist-before.tar.gz -C .
# 若数据库也需要回退：
# cp releases/<目标release>/db-before/arkforge.db* data/
systemctl start arkforge
curl -sSI http://127.0.0.1/ | head -1
```

任何对数据库的变更都必须遵循“先备份、再变更、可回滚”，迁移脚本与代码同版本提交。

## 后端数据迁移

- 干员实装日期：`server/data/operator-release-dates.json`（PRTS wikitext 抓取）+ `scripts/apply-release-dates.mjs`（新增 `operators.release_date` 列并回填）。
- 创作者头像：大型 base64 头像改为 256px 缩略图 `/creators/creator-2.jpg`，并更新 `creators.avatar`。
- API 变化均为向后兼容；bootstrap 新增 `releaseDate` 字段、移除未使用的 `props[].creatorAvatar`。

## 发布记录

| 版本 | 时间 | Commit | 内容 |
| --- | --- | --- | --- |
| v0.2.1 | 2026-12-12 02:14 UTC+8 | ae1bd27 | 前端 v2.1 蓝色主题、档案卡、常驻工具箱、工单中心、性能与可访问性修正 |
| v0.2.2 | 2026-12-12 02:16 UTC+8 | 81d14f2 | 移动端顶栏紧凑化 |
| v0.2.3 | 2026-12-12 02:24 UTC+8 | v0.2.3 tag | 工具箱 inert、页脚对比度修正 |
| v0.3.0 | 2026-12-12 | v0.3.0 tag | 后端 gzip / bootstrap 瘦身 / 实装日期；前端顶栏搜索、组合筛选、许愿皮肤缩略图、动态背景、工作台快捷入口 |
| v0.4.0 | 2026-12-12 | v0.4.0 tag | 皮肤头像（PRTS 拉取/160px WebP）、暮落实装日期、顶栏搜索与组合筛选、工作台个人主页内嵌与身份滑块 |
| v0.5.0 | 2026-12-12 | v0.5.0 tag | 手写 slogan、创作者独立主页、许愿清单重排、PRTS 来源重定向、移动端卡片状态与工作台栏目优化 |
| v0.6.0 | 2026-12-12 | v0.6.0 tag | 移动端筛选抽屉、无限自动加载、许愿作者认领/接单入口与后端表、全站进度条加粗 |
