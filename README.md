# BabelHub 巴别枢纽

**Arknights Cos Props Open SourceHub**
把每一件道具图纸，开源成通往塔的砖。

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

## 演示登录账号

| 身份 | 账号 | 密码 |
| --- | --- | --- |
| 总管理员 | `admin@arkforge.cn` | `Arkforge2026!` |
| Boreas天翼创作者账号 | `maker@arkforge.cn` | `Arkforge2026!` |

登录弹窗提供一键演示入口。两个账号均关联 Boreas天翼创作者档案；总管理员可切换管理员与创作者身份。子管理员可在后台继续创建。

## 当前真实数据

- 457 个干员／相关角色／道具档案条目，997 个形态：443 个原皮、PRTS 时装回廊全部 536 款皮肤，以及 18 个相关／标题形态；不收录精英化Ⅱ。
- Boreas天翼 MakerWorld 主页共读取 130 件公开上传作品，其中 110 件明日方舟本作作品已入库；9 件终末地和 10 件其他作品未纳入。
- 另外五位 MakerWorld 创作者共有 73 件明日方舟作品入库，当前合计 183 件真实作品、6 位创作者。
- 卫戍协议、高能源石虫、龙泡泡、合成玉、天师仪、危机合约、海猫、罗德岛已迁移到独立“衍生品”大类，不再显示在干员图鉴中。
- 40 件精确匹配 PRTS 皮肤，其他作品按原皮、音律、夏卉或合作款匹配；4 件无法确认皮肤的作品明确标注“待核对”。
- 演示道具、虚拟许愿和预设创作者已清空，只保留真实创作者、真实作品链接及登录账号。

## 已实现

- 干员头像、职业／星级／阵营／开源状态筛选与多方式排序。
- 头像明暗、完成度进度、形态弹窗、MakerWorld／百度网盘链接与创作者署名。
- 项目按武器／配饰分类，干员形态内先武器后配饰分组展示，后台可编辑分类。
- 可逆许愿、许愿榜、创作者弹窗、MakerWorld／小红书／抖音／B 站链接、QQ 与微信二维码。
- 邮箱／手机号注册、密码登录、验证码登录、HttpOnly 会话。
- 管理员、子管理员、创作者权限；管理员可切换创作者身份。
- 道具新增／编辑／删除、创作者账号创建、子管理员创建、创作者资料与图片上传。
- SQLite 外键、唯一约束、密码 scrypt 哈希、会话令牌哈希、接口鉴权与操作日志。

## 验证码模式

当前是本地开发投递模式：接口生成真实、5 分钟有效、一次性验证码，并只在非生产环境返回 `devCode` 供界面验收。未配置短信或邮件服务商，因此不会声称已向用户设备真实发送。生产环境需要在 `/api/auth/code` 接入短信与邮件提供商，并移除开发返回码。

## 数据文件与更新

- `scripts/fetch_prts.py`：生成全量干员数据与头像、重点立绘。
- `server/data/prts-skins-gallery.json`：PRTS 时装回廊的皮肤名称、系列和立绘索引。
- `server/data/boreas-makerworld.json`：2026-12-11 通过公开 MakerWorld 主页会话导出的完整 130 件作品快照。
- `scripts/build_boreas_import.py`：匹配 Boreas天翼作品、干员与皮肤，并生成 `server/data/boreas-props-mapped.json`。
- `server/data/creator-imports/`：另外五位创作者的公开档案、作品快照和匹配结果。
- `scripts/build_creator_import.py`：匹配另外五位创作者作品并下载公开头像与皮肤。
- `server/creator-import.js`：以 MakerWorld 作品 ID 幂等导入公开作品，避免重复。
- `server/boreas-seed.js`：清空预设业务数据并导入 Boreas天翼真实作品；新数据库也会自动使用这套种子。

```bash
npm run data:prts
npm run data:gallery
npm run data:boreas:map
npm run data:boreas:apply
npm run data:creators:map
npm run data:creators:apply
```

`data:boreas:apply` 会清除现有道具、许愿和操作日志，请先在管理后台确认或手动备份 `server/data/arkforge.db`。`data:creators:apply` 为非破坏性幂等导入，不会清空许愿。重新抓取 PRTS 不会自动覆盖业务数据库。

## 目录

- `src/`：页面、弹窗、身份状态、API 客户端与响应式样式。
- `server/index.js`：REST API、鉴权、权限与静态托管。
- `server/db.js`：数据库结构、密码与账户工具。
- `server/boreas-seed.js`：真实创作者与作品导入。
- `public/operators/`：PRTS 干员头像。
- `public/skins/`：PRTS 皮肤立绘。
- `public/creators/`：创作者头像。

生产环境使用 Node.js 与 SQLite，并通过 `arkforge.service` 提供进程自启动和失败自动重启。作品与许可证以 MakerWorld 原始页面为准，素材来源详见 `CREDITS.md`。
