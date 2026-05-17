#!/bin/sh
FILE=${ITE_FILE_PATH:-""}
CHECKSUM=${ITE_SHOW_CHECKSUM:-"no"}

if [ -z "$FILE" ]; then
  echo "ERROR: no file_path provided"
  exit 1
fi

if [ ! -e "$FILE" ]; then
  echo "ERROR: file not found: $FILE"
  exit 1
fi

echo "=== File Stats Report ==="
echo "Path:        $FILE"
echo "Exists:      yes"

# Basic file info
if [ -f "$FILE" ]; then
  echo "Type:        regular file"
elif [ -d "$FILE" ]; then
  echo "Type:        directory"
elif [ -L "$FILE" ]; then
  echo "Type:        symlink"
fi

# Size
SIZE=$(wc -c < "$FILE" 2>/dev/null || echo "0")
if [ "$SIZE" -gt 1048576 ]; then
  echo "Size:        $(( SIZE / 1048576 )) MB ($SIZE bytes)"
elif [ "$SIZE" -gt 1024 ]; then
  echo "Size:        $(( SIZE / 1024 )) KB ($SIZE bytes)"
else
  echo "Size:        $SIZE bytes"
fi

# Permissions
PERMS=$(ls -la "$FILE" 2>/dev/null | awk '{print $1, $3, $4}')
echo "Permissions: $PERMS"

# Modified time
MOD=$(ls -la "$FILE" 2>/dev/null | awk '{print $6, $7, $8}')
echo "Modified:    $MOD"

# Text file stats
if file "$FILE" 2>/dev/null | grep -qi text; then
  LINES=$(wc -l < "$FILE")
  WORDS=$(wc -w < "$FILE")
  CHARS=$(wc -c < "$FILE")
  echo ""
  echo "--- Text Stats ---"
  echo "Lines:       $LINES"
  echo "Words:       $WORDS"
  echo "Characters:  $CHARS"
fi

# Checksum
if [ "$CHECKSUM" = "yes" ]; then
  echo ""
  echo "--- Checksums ---"
  MD5=$(md5sum "$FILE" 2>/dev/null | awk '{print $1}' || md5 -q "$FILE" 2>/dev/null || echo "unavailable")
  SHA256=$(sha256sum "$FILE" 2>/dev/null | awk '{print $1}' || shasum -a 256 "$FILE" 2>/dev/null | awk '{print $1}' || echo "unavailable")
  echo "MD5:    $MD5"
  echo "SHA256: $SHA256"
fi

echo "========================="
