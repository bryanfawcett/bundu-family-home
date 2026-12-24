// app.json holds everything but the version of a release. That comes from the git
// tag, which .eas/workflows/release.yml passes in. Other builds use app.json's.
module.exports = ({ config }) => ({
  ...config,
  version: process.env.TV_APP_VERSION || config.version,
});
