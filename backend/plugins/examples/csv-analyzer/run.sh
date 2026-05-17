#!/bin/sh
FILE=${ITE_FILE_PATH:-""}
DELIM=${ITE_DELIMITER:-","}

if [ -z "$FILE" ]; then
  echo "ERROR: no file_path provided"
  exit 1
fi

if [ ! -f "$FILE" ]; then
  echo "ERROR: file not found: $FILE"
  exit 1
fi

ROWS=$(wc -l < "$FILE")
HEADER=$(head -1 "$FILE")
COLS=$(echo "$HEADER" | awk -F"$DELIM" '{print NF}')

echo "=== CSV Analysis Report ==="
echo "File:       $FILE"
echo "Rows:       $((ROWS - 1)) (excluding header)"
echo "Columns:    $COLS"
echo "Delimiter:  '$DELIM'"
echo ""
echo "--- Column Names ---"
echo "$HEADER" | tr "$DELIM" '\n' | nl
echo ""
echo "--- First 5 Data Rows ---"
tail -n +2 "$FILE" | head -5
echo "==========================="
