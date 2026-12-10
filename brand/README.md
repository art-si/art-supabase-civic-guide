# 民生路标｜服务灯塔

灯塔为白色，暖黄色光束寓意需要时指向可用的公共服务；靛紫色是品牌背景，不改变各服务类别的语义色。

- 矢量母版：`src/static/brand/civic-lighthouse.svg`。H5 启动与浏览器标签共用此文件；主页搜索栏不放品牌图标。
- 商店用不带预裁圆角的方形图标：`store/civic-lighthouse-harmony-216.png`、`store/civic-lighthouse-play-512.png`、`../src/static/brand/civic-lighthouse-appstore.png`（1024 px）。提审时按目标平台后台上传，不随代码自动更新。
- 鸿蒙桌面按系统形状裁切：`harmony-configs/AppScope/resources/base/media/` 的前景、背景分别从母版导出，启动图单独保留应用内使用的圆角。
- Android 在 `mobile-x.json` 引用 72 / 96 / 144 / 192 px 图标；iOS 引用 1024 px 图标。这些配置用于自有发布包，不能以标准调试基座的桌面图标判断。
