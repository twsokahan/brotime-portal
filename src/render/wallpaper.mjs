import { escapeHtml, jsonForScript } from './html.mjs';

const NO_SCRIPT_LINE = '這個瀏覽器沒有開 JavaScript，做不了卡片；換一個瀏覽器再掃一次。';
const SERIF_FONT = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@700;900&display=swap">';

export function renderWallpaperMain({ activity, rel }) {
  const { title, quotes, scene } = activity.wallpaper;
  const { image, ...geometry } = scene;
  const data = { activityId: activity.id, title, quotes, scene: { url: `${rel}${image}`, ...geometry } };
  return `${SERIF_FONT}
<div id="wallpaper-app"></div>
<noscript><p>${NO_SCRIPT_LINE}</p></noscript>
<script type="application/json" id="wallpaper-data">${jsonForScript(data)}</script>
<div class="back"><a href="${rel}a/${escapeHtml(activity.id)}/">← 回到${escapeHtml(activity.name)}</a></div>`;
}
