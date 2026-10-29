/* eslint-disable @typescript-eslint/no-require-imports -- Metro ayar dosyası CommonJS */
// Expo'nun varsayılan Metro ayarı + 3D karakter modelleri (.glb) varlık olarak paketlenir.
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push("glb");

module.exports = config;
