#!/usr/bin/env bash
set -euo pipefail
tag="$1"
[[ "$tag" =~ ^apps-[0-9TZ]+$ ]] || exit 2
release="/opt/service360/releases/$tag"
old="$(readlink -f /opt/service360/current)"
backup="/root/service360-backups/$tag"
activated=0
mkdir -p /root/service360-backups
umask 077
mysqldump --single-transaction --no-tablespaces service360 | gzip > "$backup.sql.gz"
gzip -t "$backup.sql.gz"
cp /etc/nginx/snippets/service360.conf "$backup.nginx"
rollback(){
 cp "$backup.nginx" /etc/nginx/snippets/service360.conf
 if [[ "$activated" == 1 ]];then
  ln -sfn "$old" /opt/service360/rollback-next
  mv -Tf /opt/service360/rollback-next /opt/service360/current
  systemctl restart service360-api
 fi
 nginx -t && systemctl reload nginx
}
trap rollback ERR
mysql -N -e 'SELECT "Before",(SELECT COUNT(*) FROM service360.users),(SELECT COUNT(*) FROM service360.assets),(SELECT COUNT(*) FROM service360.asns);'
mkdir "$release"
tar -xzf /root/service360-apps.tgz -C "$release"
cd "$release/server"
npm ci --omit=dev --no-audit --no-fund
cd "$release"
cp -a "$old/public" "$release/public"
mkdir -p public/wms/mobile public/wms/downloads public/service360/mobile public/service360/downloads
cp -a web/dist/. public/service360/
cp -a web/dist-wms/. public/wms/
cp -a mobile/dist/. public/service360/mobile/
cp -a mobile/dist-wms/. public/wms/mobile/
for name in Service360 WMS;do
 target=public/service360/downloads
 [[ "$name" == WMS ]] && target=public/wms/downloads
 if [[ -f "releases/$name-1.1.0.apk" ]];then install -m 644 "releases/$name-1.1.0.apk" "$target/$name-1.1.0.apk";fi
done
node deploy/migrate-existing.mjs
chown -R root:service360 "$release"
chmod -R g+rX "$release"
chmod 755 "$release"
find "$release/public" -type d -exec chmod 755 {} +
find "$release/public" -type f -exec chmod 644 {} +
install -m 644 deploy/service360.nginx.conf /etc/nginx/snippets/service360.conf
nginx -t
ln -sfn "$release" /opt/service360/activate-next
mv -Tf /opt/service360/activate-next /opt/service360/current
activated=1
systemctl restart service360-api
systemctl reload nginx
ready=0
for i in $(seq 1 30);do
 if curl -fsS http://127.0.0.1:4200/api/v1/health;then ready=1;break;fi
 sleep 1
done
[[ "$ready" == 1 ]]
curl -fsS https://srv2091881.hstgr.cloud/service360/api/v1/health
curl -fsS https://srv2091881.hstgr.cloud/wms/ >/dev/null
curl -fsS https://srv2091881.hstgr.cloud/wms/mobile/ >/dev/null
mysql -N -e 'SELECT "After",(SELECT COUNT(*) FROM service360.users),(SELECT COUNT(*) FROM service360.assets),(SELECT COUNT(*) FROM service360.asns);'
trap - ERR
echo "Activated Service360 and WMS: $release"
