#!/bin/bash

echo "===================================="
echo "监控系统快速启动脚本"
echo "===================================="
echo ""

# 检查 Node.js 是否安装
if ! command -v node &> /dev/null; then
    echo "[错误] 未检测到 Node.js，请先安装 Node.js 18 或更高版本"
    echo "下载地址: https://nodejs.org/"
    exit 1
fi

echo "[信息] 检测到 Node.js:"
node -v
echo ""

# 检查依赖是否已安装
if [ ! -d "node_modules" ]; then
    echo "[信息] 正在安装依赖..."
    npm install
    if [ $? -ne 0 ]; then
        echo "[错误] 依赖安装失败"
        exit 1
    fi
    echo "[成功] 依赖安装完成"
    echo ""
else
    echo "[信息] 依赖已安装"
fi

# 检查数据库是否存在
if [ ! -f "monitor.db" ]; then
    echo "[信息] 正在初始化数据库..."
    npm run migrate
    if [ $? -ne 0 ]; then
        echo "[错误] 数据库初始化失败"
        exit 1
    fi
    echo "[成功] 数据库初始化完成"
    echo ""
fi

echo "[信息] 启动监控服务器..."
echo ""
echo "===================================="
echo "默认登录账号: admin / admin123"
echo "访问地址: http://localhost:3000"
echo "按 Ctrl+C 停止服务器"
echo "===================================="
echo ""

npm run dev
