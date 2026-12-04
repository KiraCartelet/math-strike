#!/bin/zsh
set -e
cd -- "${0:A:h:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  echo '需要先安装 Node.js 22 LTS。'
  read -r '?按回车退出'
  exit 1
fi
if [[ ! -d node_modules ]]; then npm ci --no-audit --no-fund; fi
npm run build
mode="$(node --input-type=module -e 'try { const r=await fetch("http://127.0.0.1:5173",{signal:AbortSignal.timeout(2000)}); const s=await r.text(); console.log(r.ok && s.includes("MATH STRIKE") && s.includes("/assets/") ? "production" : "occupied"); } catch { console.log("closed"); }')"
if [[ "$mode" == production ]]; then
  echo '生产游戏已运行：http://localhost:5173'
  read -r '?按回车退出本窗口（现有游戏继续运行）'
  exit 0
fi
if [[ "$mode" == occupied ]]; then
  echo '5173端口被其他服务占用，请先停止该服务。'
  read -r '?按回车退出'
  exit 1
fi
printf '\n游戏地址：http://localhost:5173\n保持此窗口打开；按 Control+C 停止。\n\n'
export NODE_ENV=production
export PORT=5173
exec node server/index.mjs
