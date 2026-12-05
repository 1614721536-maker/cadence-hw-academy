@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not exist "dist\index.html" (
  echo [提示] 未找到 dist\index.html，正在先执行构建...
  call npm run build
  if errorlevel 1 (
    echo [错误] 构建失败，请检查 Node.js 环境。
    pause
    exit /b 1
  )
)

echo ==============================================================
echo   Cadence 硬件工程师学习平台 — iPad / 平板局域网访问服务
echo ==============================================================
echo.
echo 请确保 iPad 与这台电脑连接在【同一个 Wi-Fi】下，
echo 然后在 iPad Safari 浏览器地址栏输入下面任意一个地址：
echo.

powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.IPAddress -notlike '198.18.*' -and $_.IPAddress -notlike '198.19.*' -and $_.InterfaceAlias -notmatch 'vEthernet|WSL|Loopback|Clash|Mihomo|Meta|Sing-box|Tailscale|ZeroTier' } | Select-Object -ExpandProperty IPAddress -Unique | ForEach-Object { Write-Host ('  >>>  http://' + $_ + ':4173') -ForegroundColor Cyan }"

echo.
echo [提示 1] 首次启动若弹出 Windows 防火墙提示，请勾选“专用网络”并点“允许访问”。
echo [提示 2] 在 iPad Safari 打开后，可点右上角【分享】-【添加到主屏幕】变成全屏 App 图标。
echo [提示 3] 关闭本窗口即停止服务（你的学习进度保存在 iPad 浏览器本地，不会丢失）。
echo ==============================================================
echo.

npx vite preview --host 0.0.0.0 --port 4173 --strictPort
pause
