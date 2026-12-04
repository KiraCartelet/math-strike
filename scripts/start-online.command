#!/bin/zsh
set -e
cd -- "${0:A:h:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  echo '需要先安装 Node.js 22 LTS。'
  read -r '?按回车退出'
  exit 1
fi
cloudflared_bin="${CLOUDFLARED_BIN:-}"
if [[ -z "$cloudflared_bin" ]]; then cloudflared_bin="$(command -v cloudflared || true)"; fi
if [[ -z "$cloudflared_bin" && -x ../../work/tools/cloudflared ]]; then cloudflared_bin="${PWD:h:h}/work/tools/cloudflared"; fi
if [[ ! -x "$cloudflared_bin" ]]; then
  echo '未找到 cloudflared。请安装 Cloudflare 官方客户端，或通过 CLOUDFLARED_BIN 指定程序路径。'
  echo '官方地址：https://developers.cloudflare.com/tunnel/downloads/'
  read -r '?按回车退出'
  exit 1
fi
if [[ ! -d node_modules ]]; then npm ci --no-audit --no-fund; fi
npm run build
mode="$(node --input-type=module -e 'try { const r=await fetch("http://127.0.0.1:5173",{signal:AbortSignal.timeout(2000)}); const s=await r.text(); console.log(r.ok && s.includes("MATH STRIKE") && s.includes("/assets/") ? "production" : "occupied"); } catch { console.log("closed"); }')"
game_pid=''
cleanup() {
  if [[ -n "$game_pid" ]]; then kill "$game_pid" 2>/dev/null || true; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM
if [[ "$mode" == occupied ]]; then
  echo '5173端口被开发预览或其他程序占用。请先停止它，再运行本脚本。'
  read -r '?按回车退出'
  exit 1
fi
if [[ "$mode" == closed ]]; then
  NODE_ENV=production PORT=5173 node server/index.mjs &
  game_pid=$!
  ready=0
  for attempt in {1..30}; do
    if curl -fsS http://127.0.0.1:5173/ >/dev/null 2>&1; then ready=1; break; fi
    sleep .2
  done
  if [[ "$ready" != 1 ]]; then echo '本地游戏未能启动。'; exit 1; fi
fi
printf '\n将下方出现的 https://…trycloudflare.com 链接发给朋友。\n游戏内创建双人房间，再分享房间码。\n保持电脑开机联网、此窗口打开；按 Control+C 关闭分享。\n每次启动会生成不同的临时链接。\n\n'
"$cloudflared_bin" tunnel --url http://127.0.0.1:5173 --protocol http2 --no-autoupdate
