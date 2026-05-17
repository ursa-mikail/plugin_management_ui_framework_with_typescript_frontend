#!/usr/bin/env bash
set -e

CYAN='\033[0;36m'; GREEN='\033[0;32m'; NC='\033[0m'

echo -e "${CYAN}🛑 Stopping ITE containers...${NC}"
docker compose down

echo -e "${GREEN}✅ ITE stopped.${NC}"
echo -e "   Run ${CYAN}./up.sh${NC} to start again."
