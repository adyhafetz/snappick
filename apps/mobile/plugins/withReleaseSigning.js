/**
 * Signs release builds with the owner's own key when `<home>/snappick-keys/signing.properties` exists (created by
 * scripts/create-release-key.ps1). Without that file the release build keeps the Android debug key, so the app still
 * builds on other computers. The key and its passwords stay outside the repository.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// snappick-release-signing';

const BLOCK = `
${MARK}
def snappickSigning = new File(System.getProperty('user.home'), 'snappick-keys/signing.properties')
if (snappickSigning.exists()) {
    def keys = new Properties()
    snappickSigning.withInputStream { keys.load(it) }
    android.signingConfigs.create('snappick') {
        storeFile new File(keys['storeFile'])
        storePassword keys['storePassword']
        keyAlias keys['keyAlias']
        keyPassword keys['keyPassword']
    }
    android.buildTypes.release.signingConfig = android.signingConfigs.snappick
}
`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes(MARK)) mod.modResults.contents += BLOCK;
    return mod;
  });
};
