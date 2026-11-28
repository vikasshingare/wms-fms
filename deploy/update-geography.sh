#!/usr/bin/env bash
set -euo pipefail
tag="$1"
[[ "$tag" =~ ^geography-[0-9TZ]+$ ]] || exit 2
old="$(readlink -f /opt/service360/current)"
release="/opt/service360/releases/$tag"
[[ -d "$old/server/node_modules" && ! -e "$release" ]]
mkdir -p /root/service360-backups
umask 077
mysqldump --single-transaction --no-tablespaces service360 | gzip > "/root/service360-backups/$tag.sql.gz"
gzip -t "/root/service360-backups/$tag.sql.gz"
mysql -N -e 'SELECT "Before",(SELECT COUNT(*) FROM service360.users),(SELECT COUNT(*) FROM service360.assets),(SELECT COUNT(*) FROM service360.asns);'
activated=0
api_stopped=0
rollback(){
 if [[ "$activated" == 1 ]];then
  ln -sfn "$old" /opt/service360/rollback-next
  mv -Tf /opt/service360/rollback-next /opt/service360/current
  systemctl restart service360-api
 fi
 if [[ "$api_stopped" == 1 ]];then systemctl restart service360-api;fi
}
trap rollback ERR
cp -a "$old" "$release"
tar -xzf /root/service360-geography.tgz -C "$release"
grep -q 'src="/service360/assets/' "$release/web/dist/index.html"
grep -q 'src="/wms/assets/' "$release/web/dist-wms/index.html"
cp -a "$release/web/dist/." "$release/public/service360/"
cp -a "$release/web/dist-wms/." "$release/public/wms/"
systemctl stop service360-api
api_stopped=1
(cd "$release" && SERVICE360_IMPORT_GEOGRAPHY=1 node deploy/migrate-existing.mjs)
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
mysql -N -e 'SELECT "After",(SELECT COUNT(*) FROM service360.users),(SELECT COUNT(*) FROM service360.assets),(SELECT COUNT(*) FROM service360.asns);'
trap - ERR
echo "Activated shared geography: $release"
