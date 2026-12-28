const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

// Release builds compiled with optimisation drop every <G>-nested element in react-native-svg
// (Xcode 27, iOS 27): build that one pod without optimisation.
const patch = `    installer.pods_project.targets.each do |target|
      next unless target.name == 'RNSVG'
      target.build_configurations.each { |c| c.build_settings['GCC_OPTIMIZATION_LEVEL'] = '0' }
    end
`;

function patchPodfile(podfile) {
  if (podfile.includes("target.name == 'RNSVG'")) return podfile;
  const patched = podfile.replace(/(react_native_post_install\([\s\S]*?\n\s*\)\n)/, `$1${patch}`);
  if (patched === podfile) throw new Error('withSvgOptimizationFix: post_install block not found in the Podfile.');
  return patched;
}

module.exports = (config) => withDangerousMod(config, ['ios', (modConfig) => {
  const file = path.join(modConfig.modRequest.platformProjectRoot, 'Podfile');
  fs.writeFileSync(file, patchPodfile(fs.readFileSync(file, 'utf8')));
  return modConfig;
}]);
module.exports.patchPodfile = patchPodfile;
