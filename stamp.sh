#!/bin/sh
# Pokreni prije svake objave: upisuje vrijeme izrade u index.html i novi naziv cachea u sw.js.
cd "$(dirname "$0")" || exit 1
perl -pi -e "s/BUILD='[^']*'/BUILD='$(date '+%d.%m.%Y. %H:%M')'/" index.html
perl -pi -e "s/kylogram-[^']*';/kylogram-$(date +%Y%m%d%H%M%S)';/ if /const CACHE/" sw.js
