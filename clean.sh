#!/usr/bin/env bash

RED='\033[0;31m'; YELLOW='\033[1;33m'; GREEN='\033[0;32m'; CYAN='\033[0;36m'; NC='\033[0m'

echo -e "${YELLOW}🧹 ITE Clean — this will:${NC}"
echo -e "   • Stop and remove all ITE containers"
echo -e "   • Remove built images"
echo -e "   • Free ports 3000 and 8080"
echo -e "   • Remove Docker volumes"
echo ""
read -rp "$(echo -e "${RED}Continue? [y/N] ${NC}")" yn
[[ "$yn" =~ ^[Yy]$ ]] || { echo "Aborted."; exit 0; }

echo ""
echo -e "${CYAN}🐳 Stopping containers...${NC}"
docker compose down --rmi all --volumes --remove-orphans 2>/dev/null || true

echo -e "${CYAN}🔪 Freeing port 3000...${NC}"
lsof -ti :3000 | xargs kill -9 2>/dev/null && echo -e "  ${GREEN}✓ Port 3000 freed${NC}" || echo -e "  (port 3000 was free)"

echo -e "${CYAN}🔪 Freeing port 8080...${NC}"
lsof -ti :8080 | xargs kill -9 2>/dev/null && echo -e "  ${GREEN}✓ Port 8080 freed${NC}" || echo -e "  (port 8080 was free)"

echo -e "${CYAN}🗑  Removing dangling Docker images...${NC}"
docker image prune -f 2>/dev/null || true

echo ""
echo -e "${GREEN}✅ Clean complete. Run ${CYAN}./up.sh${NC}${GREEN} to start fresh.${NC}"
