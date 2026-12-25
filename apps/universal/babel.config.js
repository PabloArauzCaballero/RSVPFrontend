module.exports = function (api) {
  api.cache(true);
  // React's own JSX runtime, NOT NativeWind's (`jsxImportSource: 'nativewind'` + `nativewind/babel`). On iOS and Android that runtime
  // replaces every View, Text and Pressable with a wrapper (2 contexts, a reducer, 3 memos and an effect each) that renders a second
  // time whenever its inline style is a new object. The app styles with `style`, never `className`, so it was pure cost, and only on
  // phones: the web wrapper does almost nothing. `global.css` (web) still goes through Tailwind in metro.config.js.
  // Kept so by test/native-jsx-runtime.test.ts. babel-preset-expo adds the Reanimated/Worklets plugin by itself.
  return { presets: ['babel-preset-expo'] };
};
