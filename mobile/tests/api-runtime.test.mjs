import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const require = createRequire(new URL('../package.json', import.meta.url));
const ts = require('typescript');
const source = readFileSync(new URL('../src/lib/api.ts', import.meta.url), 'utf8');
const {outputText} = ts.transpileModule(source, {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true},
});

// Evaluate the real API module with native bridges stubbed, preserving eager
// module initialization: this is where the Android release was crashing.
function loadApi(platform, appId, browserWindow, configuredUrl) {
  const module = {exports: {}};
  const bridges = {
    'react-native': {Platform: {OS: platform}},
    'expo-constants': {__esModule: true, default: {expoConfig: {hostUri: '192.0.2.10:8081'}}},
    '@react-native-async-storage/async-storage': {__esModule: true, default: {}},
    'expo-secure-store': {},
    './application': {APP_ID: appId},
  };
  const context = {
    module, exports: module.exports,
    require(name) {
      assert.ok(Object.hasOwn(bridges, name), `Unexpected native dependency: ${name}`);
      return bridges[name];
    },
    process: {env: configuredUrl ? {EXPO_PUBLIC_API_URL: configuredUrl} : {}},
  };
  if (browserWindow !== undefined) context.window = browserWindow;
  vm.runInNewContext(outputText, context, {filename: 'api.ts'});
  return module.exports;
}

for (const appId of ['service360', 'wms']) {
  for (const platform of ['android', 'ios']) {
    test(`${appId}/${platform}: native window without location does not crash startup`, () => {
      const api = loadApi(platform, appId, {}, 'https://example.test/api');
      assert.equal(api.API_URL, 'https://example.test/api');
      assert.equal(api.key, `${appId}.mobile`);
    });

    test(`${appId}/${platform}: native startup does not access browser location`, () => {
      const nativeWindow = Object.defineProperty({}, 'location', {
        get() { throw new Error('Browser location was accessed on native'); },
      });
      assert.equal(loadApi(platform, appId, nativeWindow).API_URL, 'http://192.0.2.10:4000/api');
    });
  }
}

test('web uses the current browser host for local development', () => {
  assert.equal(loadApi('web', 'wms', {location: {hostname: 'warehouse.example'}}).API_URL,
    'http://warehouse.example:4000/api');
});

test('web normalizes localhost to the local API address', () => {
  assert.equal(loadApi('web', 'service360', {location: {hostname: 'localhost'}}).API_URL,
    'http://127.0.0.1:4000/api');
});

test('web module can initialize without browser globals or location', () => {
  for (const browserWindow of [undefined, {}]) {
    assert.equal(loadApi('web', 'service360', browserWindow).API_URL, 'http://127.0.0.1:4000/api');
  }
});
