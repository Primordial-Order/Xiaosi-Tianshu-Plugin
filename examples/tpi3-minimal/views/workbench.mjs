import { createTpiViewClient } from '../../../tpi/tpi-view.mjs';

const client = createTpiViewClient();
const hello = await client.ready();
const root = document.getElementById('app');
if (root) {
  root.textContent = `${hello.pluginId} · COI=${String(globalThis.crossOriginIsolated === true)}`;
}
