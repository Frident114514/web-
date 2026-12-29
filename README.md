# 拾光漫游 V3.2 · 深大校园生活社区

[注册拾光账号](https://shiguang-campus-walk.sunset-angel-3916.chatgpt.site/#/auth?mode=register) · [账号登录](https://shiguang-campus-walk.sunset-angel-3916.chatgpt.site/#/auth) · [答辩演示](docs/demo.md) · [账号与部署](docs/accounts-deploy.md)

访问者可以直接用用户名和密码注册。注册后下载或复制恢复码，继续进入「我的」设置公开昵称。以前用 ChatGPT 发布过内容的同学，请在登录页面使用原账号入口。

V3.1 的[异常反馈与恢复](docs/review-v3.1.md)和[验收记录](docs/quality.md)保留历史版本证据。团队文档与个人报告见 [GitHub 交付目录](https://github.com/Frident114514/web-/tree/main/docs/deliverables)。

[打开校园墙](https://shiguang-campus-walk.sunset-angel-3916.chatgpt.site/) · [丽湖地图](https://shiguang-campus-walk.sunset-angel-3916.chatgpt.site/#/map?campus=LIHU) · [演示流程](docs/demo.md) · [本次验收](docs/review-v3.2.md) · [历史截图与变更](docs/evidence.md) · [项目文档](https://github.com/Frident114514/web-/blob/main/docs/deliverables/项目文档_拾光漫游.docx) · [素材与参考](docs/assets.md)

同学丢了水杯，可以在校园墙发布一条丽湖寻物帖，收到留言后标记为已找回。喜欢拍照的同学也可以从照片上的地点打开地图，在两个校区的 20 处地点中挑选想去的地方。每趟路线只走一个校区。

公开站和本机预览中共有 24 条带「示例」字样的课堂演示帖。粤海和丽湖六个板块各两条。可以正常点赞、评论和收藏，演示作者无法登录。真实发帖、编辑、办结请使用自己的账号。

![原网址校园墙，首屏为标明示例的课堂内容](docs/screens/21-live-examples.png)

## 从哪里体验

- **校园墙** 支持校园日常、求助问答、失物招领、找搭子、美食推荐和摄影风景。可以组合使用校区、板块、关键词、话题、地点、最新或热门排序。只看进行中会筛出未办结的互助帖。
- **发布** 允许文字、纯图片或图文，最多九图。标题、校区、话题和地点都可留空。登录使用站内账号密码，首次发帖或评论需设置公开昵称。确认发布后任何人都能看见。作者可以编辑、删除、办结和重开，发布后板块固定。
- **地图** 默认列出当前校区的全部地点。粤海 12 处，丽湖 8 处。「推荐路线」可预览冬日三色或湖畔暮色。也可以点开一处地点独立记一笔，或选两处以上自定顺序。地图只表示站序，赏期和位置供参考，不提供实景导航或定位核验。
- **手账** 可以按校区看邮戳，从足迹或已走完的路线制作明信片。通过「写成动态」复制选中的一条足迹，或通过「分享成图」只复制一张 JPEG，确认发布前均保留在浏览器。
- **我的** 管理昵称、已发布、草稿和收藏。收到的评论与回复可以定位到原帖。公开主页默认关闭，开启后只聚合本人可见的公开作品与昵称。关闭后旧链接失效。

## 开发和预览

推荐 Node.js 22.22 与 npm。进入项目根目录后执行以下命令。

```sh
npm ci
npm run dev
```

以终端显示的网址为准。生产版本可以用以下命令检查。

```sh
npm run build
npm run preview
```

请用 localhost 或 127.0.0.1 打开。在「我的」注册账号并妥善保存恢复码。开发服务器重启后可继续使用同一账号，预览和自动化测试使用独立数据库。两个独立浏览器资料连接同一本机服务，可分别注册账号验证互动。

正式版由同源 Worker 提供网页和接口。账号、恢复方式、线上绑定与发布步骤见[账号登录与 Sites 发布](docs/accounts-deploy.md)。

## 测试

在 macOS 上优先调用标准位置的 Google Chrome。其他环境先执行 `npx playwright install chromium`。运行 `npm run verify` 依次检查 ESLint、Prettier、Vue 类型、Vitest、生产构建和 Playwright。测试会使用端口 45173，自动创建隔离的浏览器上下文。另含生产 Worker 资源与初始数据库检查。仅在本机生成本版截图时，使用 `WALK_SHOTS=1 npx playwright test 'wall.spec|interactions.spec|campuses.spec' --workers=1`。使用线上地址时只运行[游客测试](docs/quality.md)。

## 工程结构

| 目录                                  | 作用                                                                                                        |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| public/api、public/scenery            | 20 个地点的 JSON 目录和同源水彩插画。页面每次启动通过 HTTP GET 获取一次目录。                               |
| src/domain                            | 目录校验、预设站序、坐标与重叠判定、进度计算。                                                              |
| src/views、src/components、src/styles | Vue 页面与交互组件。CSS 和 SVG 控制纸纹、题字、连线、焦点、涟漪与盖章。系统开启减少动态效果时直接显示终态。 |
| src/stores、src/services、src/storage | Pinia 状态、浏览器内异步数据服务、IndexedDB 事务、照片处理和 Canvas 制卡。                                  |
| worker、drizzle、scripts              | 社区接口、数据库建表、图片访问、构建打包和本地模拟服务。                                                    |
| tests、docs                           | 可重复的自动化用例、设计取舍、版本和演示证据。                                                              |

## 本地手账的边界

地图、路线、私密手账和制卡无需登录。足迹、照片、行程、邮戳和明信片按站点来源保存在当前浏览器的 IndexedDB 中。清除数据、切换设备或更换域名后无法从新位置调出。无痕窗口关闭后可能清空，重要明信片请先下载。公开动态和手账有独立存储。只有主动公开发布或保存公开修改时，客户端才会上传选中的分享图。

记录可选 JPEG、PNG 或 WebP 单图，上限 10 MiB，长边压到最多 1600 像素。制卡用封面中央区域，点击归档前先检查预览。寄语最多 42 个字符、排版最多三行，导出为 900 × 1200 JPEG。

## 团队仓库与协作

- 团队仓库：<https://github.com/Frident114514/web->（`main` 分支，V3.1 基线含两人共 20 次代码提交、134 个文件，团队文档另以文档提交归档）。成员二先提交工程配置、入口与路由、设计系统、双校区地点目录与地图几何、手账存储 / 服务 / 状态、地图与手账页面及其测试（11 次提交，`e8a191d` → `66ce588`）；成员一随后提交社区数据模型、Worker 接口、drizzle 迁移、校园墙 / 发布 / 我的页面、示例批次与测试（8 次提交，`8884210` → `251083e`）。
- 克隆后执行 `npm ci && npm run verify` 可复现检查：ESLint、Prettier、Vue 类型检查、22 条 Vitest、生产构建、发布检查（82 个静态资源与 24 条示例）和 35 条 Playwright。
- 交付文档：[项目文档](https://github.com/Frident114514/web-/blob/main/docs/deliverables/项目文档_拾光漫游.docx)、[个人报告（成员一）](docs/deliverables/个人报告_成员一_廖子豪.docx)、[个人报告（成员二）](docs/deliverables/个人报告_成员二_锡汉唐.docx)；设计与检查记录见 `docs/`。
