export const COMPANION_LINKS = {
  web:
    (import.meta.env.VITE_WEB_URL as string | undefined) ||
    'https://spineless-eight.vercel.app/',
  extension:
    (import.meta.env.VITE_EXTENSION_URL as string | undefined) ||
    'https://github.com/iokuru/spineless/tree/main/extension',
  android:
    (import.meta.env.VITE_ANDROID_URL as string | undefined) ||
    'https://github.com/iokuru/spineless/tree/main/android',
  androidApkCi: 'https://github.com/iokuru/spineless/actions/workflows/ci.yml'
};
