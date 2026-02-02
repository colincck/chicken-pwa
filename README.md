# 养基宝 - 基金实时估值 PWA

简洁实用的基金实时估值工具，支持自选管理、收益计算、暗黑模式。

## 功能特点

- **基金搜索** - 支持代码/名称快速搜索
- **自选管理** - 添加/删除自选基金
- **实时估值** - 显示当日估算涨跌
- **收益计算** - 输入持仓计算盈亏
- **暗黑模式** - 护眼夜间模式
- **红涨绿跌** - A股配色习惯
- **PWA支持** - 可添加到主屏幕，离线可用

## 项目结构

```
chicken/
├── index.html          # 主页面
├── manifest.json       # PWA清单
├── sw.js              # Service Worker
├── icon-generator.html # 图标生成器
├── css/
│   └── style.css      # 样式文件
├── js/
│   ├── storage.js     # 本地存储
│   ├── api.js         # 数据接口
│   └── app.js         # 主逻辑
└── icons/             # 图标文件夹（需自行生成）
```

## 快速开始

### 1. 生成图标

在浏览器中打开 `icon-generator.html`，点击下载按钮，将生成的图标放入 `icons/` 文件夹。

### 2. 本地预览

```bash
# 使用 Python
python -m http.server 8080

# 使用 Node.js
npx serve .

# 使用 http-server
npx http-server -p 8080
```

访问 `http://localhost:8080`

### 3. 部署到 GitHub Pages

1. 创建 GitHub 仓库
2. 上传所有文件
3. 在仓库设置中启用 GitHub Pages
4. 选择主分支作为源
5. 访问 `https://你的用户名.github.io/仓库名`

## 数据来源

- 基金搜索：东方财富基金搜索API
- 实时估值：天天基金网估值接口
- 市场指数：新浪财经指数API

## 注意事项

1. **CORS问题**：由于浏览器跨域限制，部分API可能需要通过代理访问
2. **估值时效**：基金估值数据每分钟更新，非交易时间显示昨日净值
3. **免责声明**：本应用仅供学习参考，不构成投资建议

## 技术栈

- 纯前端实现，无后端依赖
- PWA Service Worker 离线缓存
- LocalStorage 本地存储
- 响应式设计，移动端优先

## License

MIT
