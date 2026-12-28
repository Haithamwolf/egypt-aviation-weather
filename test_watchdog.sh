# fake gh: wx is 9 h old, vis is running, everything else is fresh. Only wx must restart.
d=$(mktemp -d); cat > $d/gh <<'G'
#!/bin/bash
[ "$1 $2" = "workflow run" ] && { echo "$3" >> $LOG; exit; }
ago=600; s=completed; [ "$4" = wx.yml ] && ago=32400; [ "$4" = vis.yml ] && { ago=99999; s=in_progress; }
echo "[{\"status\":\"$s\",\"conclusion\":\"success\",\"createdAt\":\"$(date -u -d "-$ago sec" +%FT%TZ)\"}]"
G
chmod +x $d/gh; LOG=$d/log PATH=$d:$PATH bash watchdog.sh >/dev/null; [ "$(cat $d/log)" = wx.yml ] && echo ok || { echo FAIL; cat $d/log; exit 1; }
