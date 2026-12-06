---
title: Arch Linux 开发环境增量配置：Konsole、tmux 与 Neovim
date: 2026-12-07 01:11:46
description: 在上一篇 Arch Linux 虚拟机基础配置之上，补齐 C/C++ 与 Python 的开发工具：修复 VMware 在 KDE Plasma Wayland 下虚拟机到宿主机的文本复制，用 NVIM_APPNAME 搭一套独立的 Neovim 配置（lazy.nvim、原生 LSP + clangd / Pyright、blink.cmp、Treesitter、Telescope），Konsole + tmux 的左编辑右编译调试工作区，compile_commands.json 与 .venv 让语言工具理解项目，以及常用快捷键、验证和插件更新回滚方法。
categories: CTF
tags:
  - arch-linux
  - 环境配置
  - neovim
  - tmux
---

[上一篇](/2026/11/15/arch-ctf-pwn-env/)已经完成了 Arch Linux 虚拟机的基础配置。这次在原有 KDE Plasma 环境上，补齐日常开发需要的编辑、编译和调试工具，主要面向 C/C++ 与 Python。

本次改动围绕三个目标展开：修复虚拟机剪贴板、搭建独立且可维护的 Neovim 配置，以及形成“左侧编辑、右侧编译调试”的工作流。

## 修复虚拟机到宿主机的文本复制

此前，宿主机复制的内容可以粘贴到虚拟机，虚拟机内部的复制粘贴也正常，但从虚拟机复制到宿主机失败。

检查后确认，当前桌面使用 KDE Plasma Wayland，`open-vm-tools` 和 VMware 用户代理均正常运行。问题与 VMware 在 Wayland 下的剪贴板兼容性有关。

本次增加了一个用户级文本剪贴板桥接服务，将 Wayland 剪贴板内容同步到 VMware 可以读取的 XWayland 剪贴板，并设置为登录后自动启动。修复后，中英文文本均能从虚拟机复制到宿主机。

这项修复针对文本，图片、文件和拖放功能尚未验证。

## 新增独立的 Neovim 开发配置

为了保留原有 Vim 和 tmux 使用习惯，新环境采用独立配置：

```bash
NVIM_APPNAME=nvim-dev nvim
```

配置位于：

```text
~/.config/nvim-dev/
```

`NVIM_APPNAME` 同时隔离配置、插件数据、状态和缓存，因此可以随时在原环境与新环境之间切换。

本次使用 Neovim 0.12.7，以 Lua 自建配置，通过 lazy.nvim 管理插件，并保留 `lazy-lock.json`，记录实际验证过的插件提交。

| 功能 | 实现 |
|---|---|
| C/C++ 语言支持 | Neovim 原生 LSP + clangd |
| Python 语言支持 | Neovim 原生 LSP + Pyright |
| 自动补全 | blink.cmp |
| 语法高亮 | nvim-treesitter |
| 文件与文本搜索 | Telescope + ripgrep |
| 状态栏 | lualine.nvim |
| 配色 | gruvbox.nvim |

LSP 使用现代的 `vim.lsp.config()` 和 `vim.lsp.enable()` API。blink.cmp 采用稳定的 1.x 版本及 Lua 匹配器，避免引入额外的 Rust 构建依赖；界面使用普通字符，无需安装 Nerd Font。

## 建立编辑、编译与调试工作区

终端工作区采用 Konsole + tmux：左侧运行 Neovim，右侧保留 shell，用于编译、运行程序和 GDB 调试。

新增启动命令：

```bash
~/.local/bin/dev-session /项目路径 文件名
```

例如：

```bash
~/.local/bin/dev-session ~/dev/nvim-dev-examples/c main.c
```

tmux 使用独立的 `nvim-dev` socket，读取原有偏好，再补充真彩色和窗格样式配置。默认前缀仍为 `Ctrl-b`，原有 tmux 服务与配置文件保持不变。

常用操作如下。tmux 组合键需要先按前缀，松开后再按后一个键。

| 按键 | 功能 |
|---|---|
| `Ctrl-b` → `%` | 左右分屏 |
| `Ctrl-b` → `"` | 上下分屏 |
| `Ctrl-b` → 方向键 | 切换窗格 |
| `Ctrl-b` → `z` | 放大或还原当前窗格 |
| `Ctrl-b` → `d` | 脱离会话 |

重新连接工作区：

```bash
tmux -L nvim-dev attach -t dev
```

关闭终端后可以恢复仍在运行的会话；虚拟机重启后需要重新启动工作区。

## 让语言工具理解项目环境

C/C++ 项目通过 `compile_commands.json` 向 clangd 提供编译参数，包括语言标准、头文件路径和宏定义。这样，编辑器中的代码分析能够与实际构建条件保持一致。

示例项目验证了 `-I` 头文件路径和 `-DDEV_FACTOR=2` 宏定义均被 clangd 正确读取。

Python 项目使用 `.venv` 隔离依赖，并通过项目级 `pyrightconfig.json` 指定虚拟环境。配置也会自动查找项目根目录中的 `.venv/bin/python` 或 `venv/bin/python`。

验证时，Pyright 能解析虚拟环境中的 `packaging`，并跳转到该依赖的源码。

## 补充常用编辑快捷键

Leader 设置为空格，主要快捷键为：

| 按键 | 功能 |
|---|---|
| 空格 `ff` | 查找项目文件 |
| 空格 `fg` | 搜索项目文本 |
| `gd` | 跳转定义 |
| `Ctrl-o` | 返回上一位置 |
| `K` | 查看文档 |
| 空格 `rn` | 重命名符号 |
| 空格 `e` | 查看当前位置诊断 |
| `Ctrl-n` / `Ctrl-p` | 选择补全项 |
| `Ctrl-y` | 接受补全 |

文件搜索排除了虚拟环境、编译目录和缓存目录，减少无关结果。

## 实际验证与维护

本次共完成 22 项编辑器检查，覆盖 C、Python 的补全、定义跳转、文档、诊断、语法高亮和项目搜索。

同时在实际 Konsole 窗口中检查了 tmux 双窗格、真彩色显示和补全接受操作，并在右侧窗格使用 GDB 命中断点、读取函数参数。`:checkhealth vim.lsp` 无错误或警告，原有 `.vimrc` 和 `.tmux.conf` 的文件哈希前后一致。

后续更新插件前，先备份 `lazy-lock.json`，再执行：

```vim
:Lazy update
:TSUpdate
```

如果更新出现问题，可以恢复旧锁文件，再执行 `:Lazy restore` 和 `:TSUpdate`，回到之前验证过的插件与解析器组合。
