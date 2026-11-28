#!/usr/bin/env bash
set -euo pipefail
tag="$1"
[[ "$tag" =~ ^ui-[0-9TZ]+$ ]] || exit 2
old="$(readlink -f /opt/service360/current)"
release="/opt/service360/releases/$tag"
[[ -d "$old/server/node_modules" && ! -e "$release" ]]
mkdir -p /root/service360-backups
umask 077
mysqldump --single-transaction --no-tablespaces service360 | gzip > "/root/service360-backups/$tag.sql.gz"
gzip -t "/root/service360-backups/$tag.sql.gz"
activated=0
rollback(){
 if [[ "$activated" == 1 ]];then
  ln -sfn "$old" /opt/service360/rollback-next
  mv -Tf /opt/service360/rollback-next /opt/service360/current
  systemctl restart service360-api
 fi
}
trap rollback ERR
cp -a "$old" "$release"
tar -xzf /root/service360-ui.tgz -C "$release"
grep -q 'src="/service360/assets/' "$release/web/dist/index.html"
grep -q 'src="/wms/assets/' "$release/web/dist-wms/index.html"
cp -a "$release/web/dist/." "$release/public/service360/"
cp -a "$release/web/dist-wms/." "$release/public/wms/"
cp -a "$release/mobile/dist/." "$release/public/service360/mobile/"
cp -a "$release/mobile/dist-wms/." "$release/public/wms/mobile/"
for name in Service360 WMS;do
 target="$release/public/service360/downloads"
 [[ "$name" == WMS ]] && target="$release/public/wms/downloads"
 mkdir -p "$target"
 install -m 644 "$release/releases/$name-1.1.1.apk" "$target/$name-1.1.1.apk"
done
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
for path in service360 wms service360/mobile wms/mobile;do
 curl -fsS "https://srv2091881.hstgr.cloud/$path/" >/dev/null
done
mysql -N -e 'SELECT "Business data",(SELECT COUNT(*) FROM service360.users),(SELECT COUNT(*) FROM service360.assets),(SELECT COUNT(*) FROM service360.asns);'
trap - ERR
echo "Activated searchable dropdowns and mobile pagination: $release"
