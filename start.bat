@echo off
echo ====================================
echo 监控系统快速启动脚本
echo ====================================
echo.

REM 检查 Node.js 是否安装
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [错误] 未检测到 Node.js，请先安装 Node.js 18 或更高版本
    echo 下载地址: https://nodejs.org/
    pause
    exit /b 1
)

echo [信息] 检测到 Node.js: 
node -v
echo.

REM 检查依赖是否已安装
if not exist "node_modules\" (
    echo [信息] 正在安装依赖...
    call npm install
    if %errorlevel% neq 0 (
        echo [错误] 依赖安装失败
        pause
        exit /b 1
    )
    echo [成功] 依赖安装完成
    echo.
) else (
    echo [信息] 依赖已安装
)

REM 检查数据库是否存在
if not exist "monitor.db" (
    echo [信息] 正在初始化数据库...
    call npm run migrate
    if %errorlevel% neq 0 (
        echo [错误] 数据库初始化失败
        pause
        exit /b 1
    )
    echo [成功] 数据库初始化完成
    echo.
)

echo [信息] 启动监控服务器...
echo.
echo ====================================
echo 默认登录账号: admin / admin123
echo 访问地址: http://localhost:3000
echo 按 Ctrl+C 停止服务器
echo ====================================
echo.

call npm run dev

pause
