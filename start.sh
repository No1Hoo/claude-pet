#!/bin/bash
# Claude Pet 开机自启动脚本

cd /home/jackie/claude-pet-runtime
export DISPLAY=:1
export XAUTHORITY=/run/user/1000/gdm/Xauthority

# 使用 Claude Desktop 的 electron 启动宠物
exec /usr/lib/claude-desktop/node_modules/electron/dist/electron . --no-sandbox --disable-gpu-sandbox > /dev/null 2>&1 &
