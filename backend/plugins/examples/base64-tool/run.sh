#!/bin/sh
INPUT=${ITE_INPUT_TEXT:-""}
OP=${ITE_OPERATION:-"encode"}

if [ -z "$INPUT" ]; then
  echo "ERROR: no input_text provided"
  exit 1
fi

echo "=== Base64 Tool ==="
echo "Operation: $OP"
echo ""

case "$OP" in
  encode)
    echo "Input:"
    echo "  $INPUT"
    echo ""
    echo "Base64 encoded:"
    echo "  $(echo -n "$INPUT" | base64)"
    ;;
  decode)
    echo "Base64 input:"
    echo "  $INPUT"
    echo ""
    DECODED=$(echo "$INPUT" | base64 -d 2>&1)
    if [ $? -eq 0 ]; then
      echo "Decoded:"
      echo "  $DECODED"
    else
      echo "ERROR: invalid Base64 input"
    fi
    ;;
  *)
    echo "ERROR: unknown operation"
    exit 1
    ;;
esac
echo "==================="
