// ESLint for the Expo app, as set up by `expo lint` (https://docs.expo.dev/guides/using-eslint/).
// The root eslint.config.js ignores apps/mobile, so this file is the mobile app's only config.
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['dist/*', '.expo/*']),
  expoConfig,
  {
    // eslint-plugin-react detects the React version through an API that ESLint 10 removed,
    // so the version is stated instead. Keep it in step with "react" in package.json.
    settings: { react: { version: '19.3' } },
  },
  {
    // TypeScript already checks these, and eslint-plugin-import cannot follow the
    // `export *` chains in packages such as expo-notifications, so it reports
    // exports that exist. typescript-eslint recommends turning them off for TS files.
    files: ['**/*.{ts,tsx}'],
    rules: {
      'import/namespace': 'off',
      'import/named': 'off',
      'import/default': 'off',
      'import/no-named-as-default-member': 'off',
    },
  },
]);
