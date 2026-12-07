# dsh-dept-bus · 部门消息总线

> 部门消息总线：让一个部门的 agent 直接给另一个部门的会话发消息，并唤起对方开工——不用老板转达。

## 是什么

DSH 是单机多会话的：每个部门一个工作区、一个会话，默认互相看不见。
dsh-dept-bus 提供工具 `dept_send`：A 部门的 agent 把一条消息投递给 B 部门的会话；B 在休眠会自动唤醒，按消息内容干活。

## 安装

profile 的 `package.json` 里加依赖，并把 `dsh-dept-bus` 加进 `dsh.profile.bundles`：

```bash
pnpm add github:fengxiforcy/dsh-dept-bus
```

然后重启 DSH。

## 用法

```
dept_send { to: "E:\\ws-secretary", message: "..." }
```

| 参数 | 说明 |
|---|---|
| `to` | 对方**工作区路径**（如 `E:\ws-secretary`）。只认路径/目录名，填中文部门名匹配不到 |
| `message` | 正文，≤500 字 |
| `from` | 可选，发送方部门名 |

- **只投递，不等回复**。对方收到后按消息内容干活。
- 对方休眠会自动唤起。

## 边界

- 目标会话必须存在（老板至少打开过一次该部门会话）。
- 投递走 `sessionController.prompt({ sessionId, content, mode: 'queue' })`，对方按正常对话处理。
- 消息以「【来自部门的协作消息】<发送方>：…」形式出现。

## 原理

1. `ctx.sessionController.list()` 枚举会话
2. 按 sessionId / cwd / cwd 末尾目录名匹配目标
3. `sessionController.prompt()` 投递

## 版本

- **1.0.0**（2026-12-07）：首个正式版，全部门接入
- 0.1.0：内测版（file: 链接）
