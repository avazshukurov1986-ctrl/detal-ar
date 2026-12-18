#!/bin/sh
# Fayllar o'zgargach shuni ishga tushiring: sh make-sw.sh  — sw.js dagi ro'yxat va versiya yangilanadi.
cd "$(dirname "$0")"
LIST=$(find . -type f ! -path './.git/*' ! -name 'sw.js' ! -name 'make-sw.sh' ! -name 'README.md' ! -name '.nojekyll' | sed 's|^\./||' | sort)
VER=$(cat $LIST | cksum | cut -d' ' -f1)
{
  echo "// Avtomatik yaratilgan (make-sw.sh). Qo'lda tahrirlamang."
  echo "const VERSION = 'detal-ar-$VER';"
  echo "const FILES = ['./',"
  echo "$LIST" | sed "s|.*|  '&',|"
  echo "];"
  cat sw.template.js
} > sw.js
echo "sw.js: $(echo "$LIST" | wc -l) fayl, versiya $VER"
