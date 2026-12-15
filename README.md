<div align="center">

# huanyu-ht-ai-life-old

![Electron](https://img.shields.io/badge/Electron-44-47848F?logo=electron&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![Status](https://img.shields.io/badge/status-archived-lightgrey)

幻雨 AI 生活项目的旧版，已归档停止开发，新版见 huanyu-ht-ai-life。

[遗弃原因](WHY.md) · [设计文档](docs/) · [新版仓库](https://github.com/HuanTian3365/huanyu-ht-ai-life)

</div>

## 关于项目

这是幻雨的第一版实现：Electron + React + TypeScript 的桌面 AI 角色应用，对话、流式输出、工具调用与本地 SQLite 持久化都在这里跑通过。提交从 2026-11-08 的 `dd1628a` 起，到 2026-11-23 的 `0caebf0` 止，共 94 个提交，此后不再接收改动。仓库整体保留作历史参考，代码停在那天的合并提交上，`docs/` 里的 29 份旧设计文档也原样留在原位。

## 如何开始

只读归档，不需要运行。要把旧代码跑起来看效果，环境与当年的启动方式如下，不保证今天的依赖还能装上：

```bash
pnpm install
pnpm dev
```

当年验证过的环境是 Windows 11 + Node.js 24 + pnpm 11，Electron 44、React 19、TypeScript 5.9。

## 项目来源

这是我给自己做的第一个幻雨：想要一个长期存在的桌面角色，而不是一套皮肤加 prompt。骨架从 electron-vite 起步，AI 链路走 LangChain + LangGraph。LangGraph 迁移完成后整体转向「对话轮」体系，旧的事件与消息体系不再是开发基线，于是新开仓库接手继续做，这个仓库停在迁移完成的那一刻。

## 项目授权

未声明授权，保留所有权利。仓库公开仅作历史参考，不构成使用、复制、修改或分发的许可。

## 赞助作者

觉得有用，可以请我喝杯茶。

<img src="resources/wechat.png" width="240" alt="微信收款码">

微信：扫码赞助

<img src="resources/alipay.jpg" width="240" alt="支付宝收款码">

支付宝：扫码赞助
