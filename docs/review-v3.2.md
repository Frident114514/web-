# 拾光漫游 V3.2 上线验收

2026 年 12 月 29 日，原 Sites 项目的第 5 个发布版本已上线。原站保持公开访问，保留原 D1 数据库和 R2 图片存储，新增 0004、0005 两次账号迁移。

[直接注册](https://shiguang-campus-walk.sunset-angel-3916.chatgpt.site/#/auth?mode=register) · [密码登录](https://shiguang-campus-walk.sunset-angel-3916.chatgpt.site/#/auth) · [校园墙](https://shiguang-campus-walk.sunset-angel-3916.chatgpt.site/) · [答辩演示](demo.md)

## 老师如何体验

1. 打开注册链接，填写用户名，设置独立密码并再次确认。用户名可用中文、字母、数字和下划线，长度 3–20 位。密码需 8–64 位，含字母和数字。
2. 下载或复制恢复码，妥善保存，点「已保存，继续」。投屏时请遮挡恢复码。忘记密码时可使用恢复码重设密码。
3. 设置对外显示的昵称。退出后，在另一浏览器使用原用户名和密码登录。手账仍保存在原浏览器，换设备时无法自动带走。

[桌面端登录截图](screens/25-live-login.png) · [手机宽度注册截图](screens/26-live-register.png)

## 复用与改动

基于组员的 [GitHub 提交 6eab9bd](https://github.com/Frident114514/web-/commit/6eab9bd755883ff33f4f18658e2f94769ce529c8)，沿用账号、会话、恢复码、数据库迁移与前端表单。补充恢复码下载、登录状态复核、首次使用说明和旧版 ChatGPT 登录入口，延续原来的纸张背景、墨绿按钮和印章。选择旧入口才能访问旧身份，注册同名账号不会取得旧帖编辑权。两类账号退出后都回到游客状态。

[代码与测试差异](checks/v3.2-code.patch)以组员提交为基准，排除说明、日志和截图。课程仓库与 Sites 托管仓库独立，本次只发布到原 Sites。三份 Word 报告保留在 [GitHub 交付目录](https://github.com/Frident114514/web-/tree/main/docs/deliverables)，未纳入源码压缩包。

## 验证范围

- [本机记录](checks/v3.2-local.txt)含静态检查、24 项单元与接口测试、构建、82 个资源的一致性检查、历史版本升级演练和 35 项浏览器测试。跨窗口重置密码后旧密码、旧恢复码和旧会话均失效。旧作者权限在模拟平台身份的隔离环境中验证，未使用真实 ChatGPT 账号代登录。
- [原站记录](checks/v3.2-online.txt)含独立注册链接、注册、恢复码下载、昵称保存、刷新、退出、跨浏览器密码登录和游客流程。注册使用随机账号，两个浏览器会话均未登录 ChatGPT。验收账号已退出，未发布帖子和评论，未保存密码或恢复码。
- 复测方法见[账号与部署](accounts-deploy.md)。线上站内账号与本机数据库彼此独立。
