# Claude Pet Runtime

Claude Code 桌面宠物运行时。通过 Claude Code hooks 接收事件，在桌面显示一个可拖拽、可动画的宠物悬浮窗。

## 安装

```bash
cd ~/claude-pet-runtime
npm install
```

## 启动宠物

```bash
npm start
```

或者一键重启（先杀后起）：

```bash
npm run restart
```

停止宠物：

```bash
npm run stop
```

## Claude Code 控制

在 Claude Code 中可以直接执行：

```bash
npm run restart --prefix ~/claude-pet-runtime
```

或通过 hook 切换状态：

```bash
npm run running --prefix ~/claude-pet-runtime
npm run failed --prefix ~/claude-pet-runtime
```

## 安装 Claude Code Hooks

```bash
npm run install-hooks
```

这会修改 `~/.claude/settings.json`，添加宠物状态钩子。修改前会自动备份。

重启 Claude Code 后 hooks 生效。

## 测试状态

```bash
npm run idle      # 空闲
npm run running   # 运行中
npm run waiting   # 等待
npm run failed    # 失败
npm run review    # 审查
npm run waving    # 挥手（播放完自动回 idle）
npm run jumping   # 跳跃（播放完自动回 idle）
```

## 交互

| 操作 | 效果 |
|------|------|
| 拖拽 | 移动窗口位置（可反复拖拽） |
| 双击 | 触发 waving 动画 |
| 右键 | 打印退出提示（Ctrl+C 退出） |

## 目录结构

```
claude-pet-runtime/
  package.json
  README.md
  src/
    main.js           # Electron 主进程
    preload.js        # 预加载脚本（IPC 桥接）
    renderer/
      index.html      # 渲染进程 HTML
      style.css       # 样式
      renderer.js     # Canvas 动画引擎
    hook.js           # Claude Code hook 脚本
    state.js          # 状态文件读写
    install-hooks.js  # 安装 hooks 到 settings.json
  pets/
    momo/
      pet.json        # 宠物 manifest
      spritesheet.webp  # 1536x1872 spritesheet
  config/
    animation.json    # 动画配置
```

## 状态文件

```text
~/.claude/claude-pet/state.json
```

格式：

```json
{
  "state": "running",
  "updatedAt": 1710000000000,
  "message": "",
  "source": "claude-code-hook"
}
```

## 已知问题排查

**宠物拖拽只能拖一次？**

确认没有启用鼠标穿透。本项目默认**关闭**鼠标穿透，确保拖拽稳定。

如果你修改了代码并调用了：
```js
win.setIgnoreMouseEvents(true, { forward: true });
```
请移除它。

## 宠物素材

素材来自 Codex pet 兼容格式：
- `spritesheet.webp`: 1536x1872, 8列 x 9行, 每格 192x208

要更换宠物，替换 `pets/momo/` 下的 `pet.json` 和 `spritesheet.webp`，保持尺寸不变。
