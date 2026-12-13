#!/system/bin/sh
DB=/data/adb/lspd/config/modules_config.db
echo "=== tables ==="
sqlite3 $DB ".tables" 2>/dev/null || echo "no sqlite3 binary"
echo "=== schemas ==="
sqlite3 $DB ".schema" 2>/dev/null | head -40
