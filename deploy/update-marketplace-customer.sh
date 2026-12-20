#!/usr/bin/env bash
set -euo pipefail
expected="$1"
[[ "$expected" =~ ^[a-f0-9]{64}$ ]]
archive=/root/service360-merchant-customer.tgz
[[ "$(sha256sum "$archive" | cut -d' ' -f1)" == "$expected" ]]
old="$(readlink -f /opt/service360/current)"
[[ "$old" == /opt/service360/releases/* && -d "$old/server/node_modules" ]]
tag="merchant-customer-$(date -u +%Y%m%dT%H%M%SZ)"
release="/opt/service360/releases/$tag"
[[ ! -e "$release" ]]
needed=$(du -sk "$old" | cut -f1)
available=$(df --output=avail -k /opt/service360 | tail -1 | tr -d ' ')
(( available > needed + 1048576 ))
mkdir -p /root/service360-backups
umask 077
mysqldump --single-transaction --no-tablespaces service360 | gzip > "/root/service360-backups/$tag.sql.gz"
gzip -t "/root/service360-backups/$tag.sql.gz"
before="$(mysql -N -e 'SELECT (SELECT COUNT(*) FROM service360.users),(SELECT COUNT(*) FROM service360.assets),(SELECT COUNT(*) FROM service360.asns),(SELECT COUNT(*) FROM service360.cartons);')"
wms_before="$(sha256sum "$old/public/wms/index.html" | cut -d' ' -f1)"
activated=0
rollback(){
 trap - ERR
 if [[ "$activated" == 1 ]];then
  ln -sfn "$old" /opt/service360/rollback-next
  mv -Tf /opt/service360/rollback-next /opt/service360/current
  systemctl restart service360-api
 fi
 echo 'Deployment failed. Previous application retained or restored. Additive marketplace tables may remain.' >&2
 exit 1
}
trap rollback ERR
cp -a "$old" "$release"
tar -xzf "$archive" -C "$release"
node --check "$release/server/src/marketplace.js"
node --check "$release/server/src/index.js"
grep -q 'src="/service360/assets/' "$release/web/dist-marketplace/index.html"
grep -q '/service360/mobile/_expo/' "$release/mobile/dist-service360/index.html"
mysql service360 < "$release/database/marketplace.sql"
mysql service360 < "$release/database/marketplace-customer-mapping.sql"
cp -a "$release/web/dist-marketplace/." "$release/public/service360/"
cp -a "$release/mobile/dist-service360/." "$release/public/service360/mobile/"
mkdir -p "$release/public/service360/downloads"
install -m 644 "$release/releases/Service360-1.2.1.apk" "$release/public/service360/downloads/Service360-1.2.1.apk"
[[ "$(sha256sum "$release/public/wms/index.html" | cut -d' ' -f1)" == "$wms_before" ]]
after="$(mysql -N -e 'SELECT (SELECT COUNT(*) FROM service360.users),(SELECT COUNT(*) FROM service360.assets),(SELECT COUNT(*) FROM service360.asns),(SELECT COUNT(*) FROM service360.cartons);')"
[[ "$before" == "$after" ]]
chown -R root:service360 "$release"
chmod -R g+rX "$release"
chmod 755 "$release"
find "$release/public" -type d -exec chmod 755 {} +
find "$release/public" -type f -exec chmod 644 {} +
nginx -t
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
curl -fsS https://srv2091881.hstgr.cloud/service360/ >/dev/null
curl -fsS https://srv2091881.hstgr.cloud/service360/mobile/ >/dev/null
curl -fsS https://srv2091881.hstgr.cloud/wms/ >/dev/null
trap - ERR
echo "Activated $release"
echo 'Existing user, asset, ASN and carton counts unchanged. WMS web entry unchanged.'
