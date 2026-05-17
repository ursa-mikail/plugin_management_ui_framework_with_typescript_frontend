#!/bin/sh
MSG=${ITE_MESSAGE:-"Hello, World!"}
TIMES=${ITE_TIMES:-1}

echo "=== Hello Plugin v1.0 ==="
i=1
while [ $i -le $TIMES ]; do
  echo "$i: $MSG"
  i=$((i + 1))
done
echo "========================="
