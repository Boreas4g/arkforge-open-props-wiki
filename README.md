# ARKforge 开源道具档案

明日方舟 Cosplay 道具开源 Wiki 全栈原型。React + TypeScript + Vite 前端，Express + SQLite 后端，数据持久化保存在 `server/data/arkforge.db`。

## 启动

```bash
npm install
npm run dev
```

默认前端为 `http://localhost:7100`，API 为 `http://localhost:7101`。支持转发 Vite 参数，例如 `npm run dev -- --port 7100`。

```bash
npm run build
NODE_ENV=production API_PORT=7102 node server/index.js
```

生产模式由同一服务托管 `dist/` 与 API。

## 演示账号

| 身份 | 账号 | 密码 |
| --- | --- | --- |
| 总管理员 | `admin@arkforge.cn` | `Arkforge2026!` |
| 子管理员 | `ops@arkforge.cn` | `Arkforge2026!` |
| 创作者 | `maker@arkforge.cn` | `Arkforge2026!` |

登录弹窗也提供管理员与创作者一键演示入口。管理员可在右上角切换创作者身份。

## 已实现

- 443 个干员条目、头像、职业／星级／阵营／开源状态筛选与多方式排序。
- 878 个原皮、精二及重点皮肤形态；重点干员包含额外皮肤立绘。
- 头像明暗、完成度进度、形态弹窗、MakerWorld／百度网盘链接与创作者署名。
- 可逆许愿、许愿榜、创作者弹窗、社交链接、QQ 复制与微信二维码。
- 邮箱／手机号注册、密码登录、验证码登录、HttpOnly 会话。
- 管理员、子管理员、创作者权限；总管理员与管理员可切换创作者身份。
- 道具新增／编辑／删除、创作者账号创建、子管理员创建、创作者资料与图片上传。
- SQLite 外键、唯一约束、密码 scrypt 哈希、会话令牌哈希、接口鉴权与操作日志。

## 验证码模式

当前是本地开发投递模式：接口生成真实、5 分钟有效、一次性验证码，并只在非生产环境返回 `devCode` 供界面验收。未配置短信或邮件服务商，因此不会声称已向用户设备真实发送。生产环境需要在 `/api/auth/code` 接入短信与邮件提供商，并移除开发返回码。

## 数据更新

`scripts/fetch_prts.py` 从 PRTS 干员一览及 MediaWiki 图片接口生成 `server/data/prts-operators.json`，下载全量头像与重点立绘。首次建库时自动导入。

```bash
npm run data:prts
```

重新抓取不会自动覆盖已有业务数据库。如需重建演示库，请先停止服务并备份，再删除 `server/data/arkforge.db*` 后重新启动。

## 目录

- `src/`：页面、弹窗、身份状态、API 客户端与响应式样式。
- `server/index.js`：REST API、鉴权、权限与静态托管。
- `server/db.js`：数据库结构、种子数据、密码与账户工具。
- `public/operators/`：PRTS 干员头像。
- `public/skins/`：重点干员形态立绘。

本原型未进行公开部署。道具和创作者为明确标注的演示数据，正式上线前需替换为审核后的真实社区项目并配置生产安全措施。
