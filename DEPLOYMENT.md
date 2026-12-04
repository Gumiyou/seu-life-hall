# SEU Life Hall · 部署与维护指南

东南大学大礼堂（Life Hall）3D 沉浸式校园导览 Demo。纯静态网站（HTML/CSS/JS + Three.js + MediaPipe），无后端、无数据库、无付费服务。

---

## 1. 网站访问地址

部署到 GitHub Pages 后：

```
https://Gumiyou.github.io/seu-life-hall/
```

> 首次部署需手动启用一次 GitHub Pages（见第 3 节）。启用后该地址即可访问。

---

## 2. 项目结构

```
seu-life-hall/
├── index.html                 # 欢迎页
├── style.css / script.js      # 欢迎页样式与交互
├── gesture-test.html          # 手势教学测试页
├── gesture-test.js / gesture-test-style.css
├── hall.html                  # 大礼堂外观 3D 场景
├── hall.js / hall-style.css
├── interior.html              # 礼堂内部 3D 场景
├── interior.js / interior-style.css
├── gesture.js                 # 手势识别核心（MediaPipe HandLandmarker）
├── data/
│   └── campus-info.json       # ★ 校园信息数据（更新内容改这里）
├── vendor/                    # 本地化依赖（已离线，无 CDN）
│   ├── three.module.js        # Three.js r160
│   ├── addons/controls/OrbitControls.js
│   ├── vision_bundle.mjs      # MediaPipe Tasks Vision
│   ├── hand_landmarker.task   # 手部关键点模型
│   └── wasm/                  # MediaPipe WASM 运行文件
└── ref-a.jpg / ref-b.jpg      # 参考图（仅开发用）
```

所有第三方依赖（Three.js、OrbitControls、MediaPipe）都已本地化到 `vendor/` 目录，**不依赖任何 CDN**，部署后国内访问也能稳定加载。

---

## 3. 部署方式（GitHub Pages，免费 + HTTPS）

已推送到的仓库：`https://github.com/Gumiyou/seu-life-hall`

### 首次启用 GitHub Pages（一次性，手动 1 分钟）

1. 打开仓库设置：`https://github.com/Gumiyou/seu-life-hall/settings/pages`
2. **Source** 选择 `Deploy from a branch`
3. **Branch** 选择 `main`，文件夹选择 `/ (root)`
4. 点 **Save**

等 1-2 分钟，页面会显示 "Your site is live at https://Gumiyou.github.io/seu-life-hall/"。

> 为什么需要 HTTPS：浏览器规定 `getUserMedia`（摄像头）只允许在 `https://` 或 `localhost` 下调用。GitHub Pages 默认提供免费 HTTPS，满足摄像头要求。

---

## 4. 如何更新校园信息

所有校园信息集中在单个 JSON 文件：

```
data/campus-info.json
```

结构（五个模块，每个模块是数组）：

```json
{
  "academic": [  { "id": "aca-001", "title": "...", "category": "...", "campus": "...",
                   "description": "...", "sourceName": "东南大学教务处", "sourceType": "官方",
                   "sourceUrl": "https://...", "lastVerified": "2026-12-04" }, ... ],
  "admin": [ ... ],
  "resource": [ ... ],
  "life": [ ... ],
  "develop": [ ... ]
}
```

- 模块键名对应关系：`academic` 学业教务 / `admin` 行政事务 / `resource` 学习资源 / `life` 日常生活 / `develop` 校园发展
- 每条信息 9 个字段：`id` `title` `category` `campus` `description` `sourceName` `sourceType` `sourceUrl` `lastVerified`
- 无法核实的信息，在 `description` 末尾加 `【待核实：...】`，卡片会自动显示橙色「待核实」徽章
- 改完保存后，重新部署（第 5 节）即可生效

---

## 5. 如何重新部署（更新代码/内容后）

```bash
git add -A
git commit -m "更新内容"
git push origin main
```

推送后 GitHub Pages 会自动重新构建，1-2 分钟内生效。

---

## 6. 如何在本地运行

项目是纯静态，只需一个 HTTP 服务器（不能用 `file://` 直接打开，模块脚本会报 CORS 错误）。

**方式一：Python（推荐）**

```bash
cd seu-life-hall
python -m http.server 8000
```

浏览器打开 `http://127.0.0.1:8000/`。

**方式二：Node.js**

```bash
npx serve .
```

**方式三：VS Code Live Server 插件**（右键 → Open with Live Server）

> 本地 `localhost` 也允许摄像头调用，可直接测试手势功能。

---

## 7. 费用

- GitHub Pages：免费
- 域名：未购买（用 GitHub 提供的免费子域名）
- 服务器/数据库/付费 API：均未使用

**总花费：¥0**（预算 ¥30 内）

---

## 8. 摄像头说明

- 摄像头视频仅在用户浏览器本地处理，不上传、不保存
- 仅在用户主动点击「启用摄像头」后才请求权限
- 关闭摄像头：场景页右下角「📷 手势控制」切换按钮，或手势测试页「关闭摄像头」按钮
- 无摄像头也能完整体验（鼠标 + 键盘备用操作）

---

## 9. 常见问题

| 问题 | 解决 |
|---|---|
| 摄像头提示权限被拒绝 | 浏览器地址栏点锁图标 → 允许摄像头 → 刷新 |
| 页面打开白屏/黑屏 | 确认用 HTTPS 或 localhost 访问，硬刷新 Ctrl+F5 |
| 手势识别不准 | 保证光线充足、手部在镜头中央、背景不杂乱 |
| 信息卡片不显示 | 检查 `data/campus-info.json` 是否是合法 JSON |
