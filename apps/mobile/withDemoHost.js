const { withMainApplication } = require('expo/config-plugins');

// Demo packages use debug dependencies but disable Metro via the app build type.
module.exports = config => withMainApplication(config, mod => {
  const source = mod.modResults.contents;
  if (!source.includes('useDevSupport =')) {
    mod.modResults.contents = source.replace('context = applicationContext,', 'context = applicationContext,\n      useDevSupport = BuildConfig.DEBUG,');
  }
  return mod;
});
