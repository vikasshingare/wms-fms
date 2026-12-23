module.exports = ({ config }) => {
 const wms = process.env.EXPO_PUBLIC_APP_ID === 'wms';
 return ({
  ...config,
  name: wms ? 'WMS' : 'Service360',
  slug: wms ? 'service360-wms' : 'service360-field',
  scheme: wms ? 'service360-wms' : 'service360',
  version: wms ? '1.4.0-rc.6' : '1.2.1',
  web: {...config.web,name:wms?'WMS':'Service360',description:wms?'Warehouse inventory, receiving and putaway':'Field tasks, customer service and engineer stock'},
  icon: './assets/billbox-logo.png',
  splash: { image: './assets/billbox-logo.png', resizeMode: 'contain', backgroundColor: '#ffffff' },
  android: {...config.android, icon:'./assets/billbox-logo.png', adaptiveIcon:{foregroundImage:'./assets/billbox-logo.png',backgroundColor:'#ffffff'}, permissions:[...(config.android?.permissions||[]),'android.permission.CAMERA','android.permission.VIBRATE'], package:wms?'local.service360.wms':'local.service360.field',versionCode:wms?17:7},
  ios: {...config.ios,bundleIdentifier:wms?'local.service360.wms':'local.service360.field'},
  plugins: [...(config.plugins || []), 'expo-sharing', './plugins/withReleaseSigning'],
  experiments: {
    ...config.experiments,
    ...(process.env.SERVICE360_WEB_BASE ? { baseUrl: process.env.SERVICE360_WEB_BASE } : {}),
  },
 });
};
