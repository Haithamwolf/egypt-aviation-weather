# name:hours. A job whose last run is older than this (1 hour if it failed) is started again.
# GitHub's own timer often skips hours; this runs from the safety check, which runs about hourly.
for job in wx:5 vis:6 metar:2 notams:2 verify:26; do
  if gh run list --workflow "${job%:*}.yml" -L 1 --json status,conclusion,createdAt |
     jq -e --argjson h "${job#*:}" '.[0] | .status=="completed" and now-(.createdAt|fromdate) > (if .conclusion=="success" then $h else 1 end)*3600' >/dev/null
  then echo "restarting ${job%:*}"; gh workflow run "${job%:*}.yml"; fi
done
