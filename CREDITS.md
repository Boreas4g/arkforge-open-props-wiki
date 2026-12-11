# 素材与数据来源

## 干员与皮肤

- 干员名称、职业、星级、阵营等基础资料：[PRTS 干员一览](https://prts.wiki/w/%E5%B9%B2%E5%91%98%E4%B8%80%E8%A7%88)。
- 干员头像与立绘：通过 PRTS MediaWiki `api.php` 图片信息接口取得，原始文件页地址保存在 `server/data/prts-operators.json`。
- 皮肤名称、系列与立绘索引：[PRTS 时装回廊](https://prts.wiki/w/%E6%97%B6%E8%A3%85%E5%9B%9E%E5%BB%8A)，整理结果保存在 `server/data/prts-skins-gallery.json`。
- PRTS 页面标注内容许可为“知识共享署名-非商业性使用-相同方式共享”。继续分发或公开部署前，应复核每一项图片与文字资料的授权要求并保留署名。
- 《明日方舟》角色与原始美术资产权利归相应权利人所有，本项目与 Hypergryph 无隶属关系。

## Boreas天翼公开作品

- 创作者与 130 件公开上传作品的来源：[Boreas天翼的 MakerWorld 主页](https://makerworld.com.cn/zh/@user_69158104/upload)。
- 本项目只收录其中 110 件明日方舟本作作品；9 件终末地和 10 件其他作品未纳入干员库，精英化Ⅱ内容已移除。
- 每件道具只保存标题、原始链接、公开许可证和匹配信息，不托管 MakerWorld 模型文件。许可证以每个原始作品页面为准。
- 创作者头像来自该 MakerWorld 公开账号，保存在 `public/creators/boreas-tianyi.webp`。
- [小红书主页](https://www.xiaohongshu.com/user/profile/61a97ea8000000001000fb41)作为创作者社交链接保留。
- [B 站公开账号](https://space.bilibili.com/14011155)作为创作者社交链接保留。
- 4 件无法从 PRTS 皮肤索引确认形态的作品使用作品封面并标注“待核对”；“均”作为相关角色单独收录。

## 其他公开创作者

- [AAA罗德岛工程部](https://makerworld.com.cn/zh/@user_68350038)：11 件公开上传作品，收录 6 件明日方舟作品。
- [三色煤球](https://makerworld.com.cn/zh/@Tricolor)：26 件公开上传作品，收录 23 件明日方舟作品。
- [FOXuu](https://makerworld.com.cn/zh/@user_2076603433)：33 件公开上传作品，收录 27 件明日方舟作品。
- [茗凇雨寂laxtion](https://makerworld.com.cn/zh/@laxtion26710)：2 件公开上传作品，全部收录。
- [夕瓜](https://makerworld.com.cn/zh/@RL.Saria.CN/upload)：20 件公开上传作品，收录 15 件明日方舟作品。
- 五位创作者的公开头像、简介、作品链接与许可证来自各自 MakerWorld 主页；快照与匹配结果位于 `server/data/creator-imports/`。
- 卫戍协议物品、特雷西斯、阿丽娜、Touch、高能源石虫、龙泡泡、文明的存续、合成玉、天师仪、危机合约、海猫、罗德岛与角色易的相关内容作为相关角色／道具档案收录。

## 我推的明日方舟干员

- `public/oshi/` 来自用户提供的 `arknights-oshi-static-site` 静态发布目录，仅接入部署所需的页面、脚本、数据与压缩头像，不包含原始素材库。
- 其中的干员名称、职业、星级与头像由该静态项目整理，原始素材来源为 PRTS，权利与许可要求同上方“干员与皮肤”说明。

## 其他

- 新注册创作者的头像为项目内生成的几何字母 SVG；填写微信号后，二维码由本地 `qrcode` 包生成，也可以上传真实二维码。
- 图标使用 Lucide（ISC License）。
