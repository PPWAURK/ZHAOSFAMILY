const { getSentryExpoConfig } = require("@sentry/react-native/metro");

// Same as expo/metro-config's default, plus Sentry debug IDs so crash stack
// traces can be matched to the source maps uploaded at build time.
const config = getSentryExpoConfig(__dirname);

// pdf.js ships inside the app as .bin assets (copied next to the PDF viewer HTML).
config.resolver.assetExts.push("bin");

module.exports = config;
