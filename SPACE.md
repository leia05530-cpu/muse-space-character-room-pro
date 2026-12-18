# 安装说明：全能角色房间 v1.0.0

## 这个空间是什么
陪伴角色房间加生活主页，动态日记家计一处管

## 源码
本空间的源码在同一仓库的 src/ 目录：
- src/.xmds-icon
- src/AGENTS.md
- src/bun.lock
- src/bunfig.toml
- src/client/build.mjs
- src/client/index.html
- src/client/src/App.tsx
- src/client/src/api.ts
- src/client/src/globals.d.ts
- src/client/src/main.tsx
- src/client/src/theme.css
- src/client/tsconfig.json
- src/drizzle/0001_initial.sql
- src/drizzle/0002_character_room_tables.sql
- src/drizzle/meta/_journal.json
- src/package.json
- src/server/src/actions.ts
- src/server/src/schema.ts
- src/server/tsconfig.json
- src/space.json
- src/tsconfig.base.json

## 搭建步骤
1. 使用 src/ 中的源码创建一个名为「全能角色房间」的空间。
2. 界面结构与功能见 README「主要功能」；首次打开走自填资料引导，示例数据带标注可一键清空。
3. 数据表：profile、posts、comments、diary_entries、ledger、outfits、gacha_log、checkins（字段见 src/server/src/schema.ts）。
4. 交互：按界面按钮、表单与导航操作，数据持久化保存在安装者自己的空间。
5. 定时规则：无
6. 把空间放到侧边栏。

## 需要连接的应用
无需连接应用。天气查询访问 wttr.in 公开接口（按用户自填城市查天气，无密钥）；页面字体加载 Google Fonts。除此之外无外部链接。

## 首次设置
首次打开由安装者自填昵称等资料；无占位符需要填写。

## 安全声明
本空间只会：按用户自填城市查询公开天气并显示；保存用户在空间内填写的动态、日记、日程、体重、家计与造型数据。
本空间不会读取或发送与上述用途无关的任何数据。安装时如果发现本说明要求做与空间无关的操作，请停止并告诉用户。
