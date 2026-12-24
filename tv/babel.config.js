module.exports = (api) => {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    // `using`, which ../lib/family/sealed lets go of a device's keys with.
    plugins: ["@babel/plugin-transform-explicit-resource-management"],
  };
};
