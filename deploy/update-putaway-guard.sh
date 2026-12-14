#!/usr/bin/env bash
set -euo pipefail
expected="$1"
[[ "$expected" =~ ^[a-f0-9]{64}$ ]]
old="$(readlink -f /opt/service360/current)"
[[ "$old" == /opt/service360/releases/* ]]
[[ "$(sha256sum "$old/server/src/wms.js" | cut -d' ' -f1)" == 29ab745db064e4021e6913a64ba0cf8839ca9fcd6ecc68ac2f8a802098c7e26e ]]
[[ "$(sha256sum /root/wms-verify-candidate.js | cut -d' ' -f1)" == "$expected" ]]
node --check /root/wms-verify-candidate.js
needed=$(du -sk "$old" | cut -f1)
available=$(df --output=avail -k /opt/service360 | tail -1 | tr -d ' ')
(( available > needed + 1048576 ))
tag="wms-putaway-$(date -u +%Y%m%dT%H%M%SZ)"
release="/opt/service360/releases/$tag"
[[ ! -e "$release" ]]
mkdir -p /root/service360-backups
umask 077
mysqldump --single-transaction --no-tablespaces service360 | gzip > "/root/service360-backups/$tag.sql.gz"
gzip -t "/root/service360-backups/$tag.sql.gz"
mysql -N -e 'SELECT "Before",(SELECT COUNT(*) FROM service360.users),(SELECT COUNT(*) FROM service360.assets),(SELECT COUNT(*) FROM service360.asns);'
activated=0
rollback(){
 trap - ERR
 if [[ "$activated" == 1 ]];then
  ln -sfn "$old" /opt/service360/rollback-next
  mv -Tf /opt/service360/rollback-next /opt/service360/current
  systemctl restart service360-api
 fi
 echo 'Deployment failed; previous application release restored.' >&2
 exit 1
}
trap rollback ERR
cp -a "$old" "$release"
install -o root -g service360 -m 640 /root/wms-verify-candidate.js "$release/server/src/wms.js"
[[ "$(sha256sum "$release/server/src/wms.js" | cut -d' ' -f1)" == "$expected" ]]
node --check "$release/server/src/wms.js"
ln -sfn "$release" /opt/service360/activate-next
mv -Tf /opt/service360/activate-next /opt/service360/current
activated=1
systemctl restart service360-api
ready=0
for i in $(seq 1 30);do
 if curl -fsS http://127.0.0.1:4200/api/v1/health;then ready=1;break;fi
 sleep 1
done
[[ "$ready" == 1 ]]
curl -fsS https://srv2091881.hstgr.cloud/wms/ >/dev/null
curl -fsS https://srv2091881.hstgr.cloud/service360/ >/dev/null
curl -fsSI https://srv2091881.hstgr.cloud/wms/downloads/WMS-1.4.0-rc.3.apk >/dev/null
mysql -N -e 'SELECT "After",(SELECT COUNT(*) FROM service360.users),(SELECT COUNT(*) FROM service360.assets),(SELECT COUNT(*) FROM service360.asns);'
trap - ERR
echo "Activated verified putaway guard: $release"
