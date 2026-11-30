// Относительные пути в сборке: игра работает с любого адреса, в том числе с подпути
// GitHub Pages (https://<ник>.github.io/strelki/).
// Сборки под веб-порталы: `npm run build:yandex` → dist-yandex/, `npm run build:crazy` → dist-crazy/
// (__PORTAL__ = 'yandex' | 'crazy' | '' — реклама и вызовы портала в src/portal.js).
// На порталах нативные плагины (AdMob, Firebase и т. п.) заменяются пустышкой src/native-stub.js —
// порталы разрешают только свою рекламу.
import { fileURLToPath } from 'node:url';

const PORTALS = ['yandex', 'crazy'];
const NATIVE = ['@capacitor-community/admob', '@capacitor-community/in-app-review', '@capacitor-firebase/analytics', '@capacitor-firebase/crashlytics', '@capacitor/local-notifications'];
const stub = fileURLToPath(new URL('./src/native-stub.js', import.meta.url));

export default ({ mode }) => {
  const portal = PORTALS.includes(mode) ? mode : '';
  return {
    base: './',
    define: { __PORTAL__: JSON.stringify(portal) },
    resolve: { alias: portal ? Object.fromEntries(NATIVE.map((m) => [m, stub])) : {} },
    build: { outDir: portal ? `dist-${portal}` : 'dist' },
    // CrazyGames: сначала SDK и их хранилище прогресса, потом игра (src/boot.js); остальные сборки — main.js напрямую
    plugins: portal === 'crazy' ? [{ name: 'crazy-boot', transformIndexHtml: { order: 'pre', handler: (html) => html.replace('/src/main.js', '/src/boot.js') } }] : [],
  };
};
