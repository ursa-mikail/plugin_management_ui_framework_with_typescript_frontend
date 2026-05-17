#!/bin/sh
INPUT=${ITE_JSON_INPUT:-""}
MODE=${ITE_MODE:-"pretty"}

if [ -z "$INPUT" ]; then
  echo "ERROR: no json_input provided"
  exit 1
fi

echo "=== JSON Formatter ==="
echo "Mode: $MODE"
echo ""

# Validate JSON first using python3 (available in alpine)
VALID=$(echo "$INPUT" | python3 -c "import sys,json; json.load(sys.stdin); print('valid')" 2>&1)

case "$MODE" in
  pretty)
    echo "$INPUT" | python3 -c "import sys,json; print(json.dumps(json.load(sys.stdin), indent=2))" 2>&1 || echo "ERROR: invalid JSON"
    ;;
  minify)
    echo "$INPUT" | python3 -c "import sys,json; print(json.dumps(json.load(sys.stdin), separators=(',',':')))" 2>&1 || echo "ERROR: invalid JSON"
    ;;
  validate)
    if echo "$INPUT" | python3 -c "import sys,json; json.load(sys.stdin)" 2>/dev/null; then
      echo "✅ Valid JSON"
      COUNT=$(echo "$INPUT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'Keys: {len(d)}' if isinstance(d,dict) else f'Items: {len(d)}')" 2>/dev/null || echo "")
      echo "$COUNT"
    else
      echo "❌ Invalid JSON"
      echo "$INPUT" | python3 -c "import sys,json; json.load(sys.stdin)" 2>&1
    fi
    ;;
  keys)
    echo "$INPUT" | python3 -c "
import sys, json
def print_keys(obj, prefix=''):
    if isinstance(obj, dict):
        for k, v in obj.items():
            path = f'{prefix}.{k}' if prefix else k
            print(f'  {path}  ({type(v).__name__})')
            print_keys(v, path)
    elif isinstance(obj, list) and len(obj) > 0:
        print_keys(obj[0], prefix + '[0]')
d = json.load(sys.stdin)
print_keys(d)
" 2>&1 || echo "ERROR: invalid JSON"
    ;;
esac
echo "====================="
