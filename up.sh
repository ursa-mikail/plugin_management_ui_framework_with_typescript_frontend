#!/usr/bin/env bash
set -e

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'

echo -e "${CYAN}"
echo "  ██╗████████╗███████╗"
echo "  ██║╚══██╔══╝██╔════╝"
echo "  ██║   ██║   █████╗  "
echo "  ██║   ██║   ██╔══╝  "
echo "  ██║   ██║   ███████╗"
echo "  ╚═╝   ╚═╝   ╚══════╝  Integrated Tool Environment"
echo -e "${NC}"

# Port check helper
check_port() {
  local port=$1 name=$2
  if lsof -i ":$port" &>/dev/null 2>&1; then
    echo -e "${YELLOW}⚠️  Port $port ($name) is in use.${NC}"
    echo -e "   Run: ${RED}lsof -ti:$port | xargs kill -9${NC}  or use ${CYAN}./clean.sh${NC}"
    read -rp "   Kill it automatically? [y/N] " yn
    if [[ "$yn" =~ ^[Yy]$ ]]; then
      lsof -ti ":$port" | xargs kill -9 2>/dev/null || true
      echo -e "${GREEN}   ✓ Port $port freed${NC}"
    else
      echo -e "${RED}   Aborting. Free port $port manually and retry.${NC}"
      exit 1
    fi
  fi
}

echo -e "${CYAN}🔍 Checking ports...${NC}"
check_port 3000 "Frontend"
check_port 8080 "Backend"

# Make example plugin scripts executable
chmod +x backend/plugins/examples/*/run.sh 2>/dev/null || true

echo -e "${CYAN}🐳 Building and starting containers...${NC}"
docker compose up --build -d

echo ""
echo -e "${GREEN}✅ ITE is running!${NC}"
echo ""
echo -e "  🌐 Frontend  →  ${CYAN}http://localhost:3000${NC}"
echo -e "  🔧 Backend   →  ${CYAN}http://localhost:8080${NC}"
echo -e "  📡 WebSocket →  ${CYAN}ws://localhost:8080/ws${NC}"
echo ""
echo -e "  📁 Drop plugins into:  ${YELLOW}./backend/plugins/<your-plugin>/plugin.json${NC}"
echo -e "  🔄 They hot-reload automatically!"
echo ""
echo -e "  ${CYAN}./down.sh${NC}  to stop  |  ${CYAN}./clean.sh${NC}  to reset"
