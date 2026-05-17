#!/bin/sh
TEXT=${ITE_INPUT_TEXT:-""}
OP=${ITE_OPERATION:-"uppercase"}

if [ -z "$TEXT" ]; then
  echo "ERROR: no input_text provided"
  exit 1
fi

echo "=== Text Transformer ==="
echo "Operation: $OP"
echo ""

case "$OP" in
  uppercase)
    echo "$TEXT" | tr '[:lower:]' '[:upper:]'
    ;;
  lowercase)
    echo "$TEXT" | tr '[:upper:]' '[:lower:]'
    ;;
  reverse)
    echo "$TEXT" | rev
    ;;
  word_count)
    COUNT=$(echo "$TEXT" | wc -w | tr -d ' ')
    echo "Word count: $COUNT"
    ;;
  line_count)
    COUNT=$(echo "$TEXT" | wc -l | tr -d ' ')
    echo "Line count: $COUNT"
    ;;
  trim)
    echo "$TEXT" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//'
    ;;
  *)
    echo "ERROR: unknown operation '$OP'"
    exit 1
    ;;
esac

echo "========================"
