@echo off
chcp 65001 >nul
set "TARGET=%~dp0dist\index.html"
if not exist "%TARGET%" (
  echo [错误] 未找到离线构建文件：%TARGET%
  echo 请先在项目目录执行 npm run build 生成离线单文件。
  pause
  exit /b 1
)
start "" "%TARGET%"
