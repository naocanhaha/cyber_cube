# 赛博魔方 (Cyber Cube)

这是一个基于 **TypeScript** + **Vite** + **Three.js** 的 3D 赛博朋克风格魔方应用。它不仅提供了炫酷的 3D 交互体验，还集成了 Kociemba 算法来实现魔方自动求解。

## ✨ 特性

- **3D 交互**: 使用 Three.js 构建的逼真 3D 魔方，支持直观的鼠标拖拽旋转。
  - **拖拽操作**: 直接在魔方上按住左键并拖动即可旋转对应层。
  - **智能吸附**: 旋转结束后自动对齐到最近的 90 度位置。
- **自动求解**: 集成 Kociemba 算法（`cubejs`），可快速计算还原步骤。
- **赛博朋克风格**: 结合 Tailwind CSS 打造的沉浸式暗黑霓虹 UI。
- **现代技术栈**: 采用 Vite 极速构建，TypeScript 强类型开发。

## 🚀 快速开始

### 1. 安装依赖

本项目强制使用 **pnpm** 管理依赖：

```bash
pnpm install
```

### 2. 启动开发服务器

```bash
pnpm dev
```

启动后，在浏览器中打开 [http://localhost:5000](http://localhost:5000) 查看应用。支持热更新（HMR）。

### 3. 构建生产版本

```bash
pnpm build
```

构建产物将输出到 `dist/` 目录。

### 4. 预览生产版本

```bash
pnpm start
```

## 📂 项目结构

```
├── src/
│   ├── RubiksCube.ts      # 核心 3D 魔方逻辑（Three.js）
│   ├── KociembaSolver.ts  # 魔方求解器适配层
│   ├── main.ts            # 应用主入口与 UI 交互
│   ├── index.ts           # 启动引导
│   ├── index.css          # 全局样式（Tailwind）
│   └── cubejs.d.ts        # 类型定义
├── scripts/               # 构建与启动脚本
│   ├── dev.sh
│   ├── build.sh
│   └── start.sh
├── public/                # 静态资源
├── index.html             # HTML 入口
├── vite.config.ts         # Vite 配置
├── tailwind.config.js     # Tailwind 配置
└── package.json
```

## 🛠️ 技术栈

- **构建工具**: Vite 7.x
- **语言**: TypeScript 5.x
- **3D 引擎**: Three.js
- **算法库**: cubejs (Kociemba 算法)
- **样式**: Tailwind CSS 3.x
- **包管理器**: pnpm 9+

## 📝 开发规范

详细的开发指南和 Agent 准则请参考 [AGENTS.md](./AGENTS.md)。

### 核心原则
- **包管理**: 必须使用 `pnpm`。
- **类型安全**: 严禁随意使用 `any`，利用 TypeScript 的类型系统。
- **代码风格**: 遵循 ESLint 配置，保持代码整洁。

### 常用命令

- `pnpm lint`: 运行 ESLint 检查代码
- `pnpm ts-check`: 运行 TypeScript 类型检查

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

---
Powered by [MageCode](https://magecode.com)
