// Expo's recommended lint rules (flat config, eslint-config-expo 58+).
import expoConfig from 'eslint-config-expo/flat.js';

export default [...expoConfig, { ignores: ['dist/**', '.expo/**', 'node_modules/**', 'android/**', 'ios/**'] }];
