#!/bin/sh
URL=${ITE_URL:-""}
MODE=${ITE_MODE:-"status"}
METHOD=${ITE_METHOD:-"GET"}

if [ -z "$URL" ]; then
  echo "ERROR: no url provided"
  exit 1
fi

echo "=== URL Fetcher ==="
echo "URL:    $URL"
echo "Method: $METHOD"
echo "Mode:   $MODE"
echo ""

if ! command -v curl >/dev/null 2>&1; then
  echo "ERROR: curl not available in this environment"
  exit 1
fi

case "$MODE" in
  status)
    STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X "$METHOD" --max-time 10 "$URL" 2>&1)
    TOTAL=$(curl -s -o /dev/null -w "%{time_total}" -X "$METHOD" --max-time 10 "$URL" 2>&1)
    echo "Status Code:   $STATUS"
    echo "Response Time: ${TOTAL}s"
    ;;
  headers)
    curl -s -I -X "$METHOD" --max-time 10 "$URL" 2>&1
    ;;
  body)
    curl -s -X "$METHOD" --max-time 10 "$URL" 2>&1 | head -100
    ;;
  full)
    echo "--- Status ---"
    STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X "$METHOD" --max-time 10 "$URL" 2>&1)
    echo "HTTP $STATUS"
    echo ""
    echo "--- Headers ---"
    curl -s -I --max-time 10 "$URL" 2>&1
    echo ""
    echo "--- Body (first 50 lines) ---"
    curl -s -X "$METHOD" --max-time 10 "$URL" 2>&1 | head -50
    ;;
esac

echo "==================="
