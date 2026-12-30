# 编辑软件 · 序章

一个来历不明的修图软件。从照片里裁掉的，会从现实里消失；调得越亮的，会一直亮下去。

- 双击 index.html 即玩，无需安装；电脑与手机浏览器自动分流界面
- 10~20 分钟，多结局，游戏内自动收藏你的结局记录
- 不联网、不读取本机相册与文件，存档只存在浏览器里
- 在线版：https://ansatoshiro.github.io/edit/

## 目录

```
index.html            唯一维护产物（本地即玩 + Pages 在线同源）
src/                  源码（base.html / engine.js / 文案 JSON / build.py）
sw.js                 离线壳缓存
manifest.webmanifest  PWA 清单（可添加到主屏）
icons/                站点图标
```

## 构建

```bash
python src/build.py   # 直接输出仓库根 index.html
```

MIT License · 由 千问Go! × qwen4-35b-a3b 协作完成
