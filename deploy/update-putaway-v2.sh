#!/usr/bin/env bash
set -euo pipefail
expected="$1"
[[ "$expected" =~ ^[a-f0-9]{64}$ ]]
archive=/root/service360-putaway-v2.tgz
[[ "$(sha256sum "$archive" | cut -d' ' -f1)" == "$expected" ]]
old="$(readlink -f /opt/service360/current)"
[[ "$old" == /opt/service360/releases/* && -d "$old/server/node_modules" ]]
tag="wms-putaway-v2-$(date -u +%Y%m%dT%H%M%SZ)"
release="/opt/service360/releases/$tag"
[[ ! -e "$release" ]]
needed=$(du -sk "$old" | cut -f1)
available=$(df --output=avail -k /opt/service360 | tail -1 | tr -d ' ')
(( available > needed + 1048576 ))
mkdir -p /root/service360-backups
umask 077
mysqldump --single-transaction --no-tablespaces service360 | gzip > "/root/service360-backups/$tag.sql.gz"
gzip -t "/root/service360-backups/$tag.sql.gz"
activated=0
rollback(){
 trap - ERR
 if [[ "$activated" == 1 ]];then
  ln -sfn "$old" /opt/service360/rollback-next
  mv -Tf /opt/service360/rollback-next /opt/service360/current
  systemctl restart service360-api
 fi
 echo 'Deployment failed; previous application release retained or restored.' >&2
 exit 1
}
trap rollback ERR
cp -a "$old" "$release"
tar -xzf "$archive" -C "$release"
for file in data index inbound inbound-entry;do node --check "$release/server/src/$file.js";done
grep -q 'src="/service360/assets/' "$release/web/dist/index.html"
grep -q 'src="/wms/assets/' "$release/web/dist-wms/index.html"
grep -q '/wms/mobile/_expo/' "$release/mobile/dist-wms/index.html"
cp -a "$release/web/dist/." "$release/public/service360/"
cp -a "$release/web/dist-wms/." "$release/public/wms/"
cp -a "$release/mobile/dist-wms/." "$release/public/wms/mobile/"
chown -R root:service360 "$release"
chmod -R g+rX "$release"
chmod 755 "$release"
find "$release/public" -type d -exec chmod 755 {} +
find "$release/public" -type f -exec chmod 644 {} +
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
curl -fsS https://srv2091881.hstgr.cloud/wms/mobile/ >/dev/null
trap - ERR
echo "Activated Version 2.0 Putaway: $release"
echo 'No database migration or historical data rewrite was performed.'
