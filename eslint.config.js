const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'dist/*',
      '.expo/*',
      'node_modules/*',
      'supabase/.temp/*',
      '.wrangler/*',
      'src/shared/brand/home/*.js',
      'src/shared/brand/mascot/*.js',
      'src/shared/brand/motion/*.js',
    ],
  },
  {
    rules: {
      'import/order': 'off',
      // Async loaders and modal resets legitimately set state from effects.
      // The React Compiler rule is too aggressive for this data-fetch pattern.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]);
