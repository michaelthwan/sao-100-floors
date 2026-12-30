// 商店和背包共用的樣式、物品圖示和列。只在 #play 內生效
const ICONS = {
  black_bread:'<ellipse cx="16" cy="18" rx="12" ry="8.5" fill="#6d4529"/><path d="M7 15q9-6 18 0" stroke="#97683f" stroke-width="2.5" fill="none"/><path d="M12 12l3 6M18 11l3 6" stroke="#e2cda6" stroke-width="2"/>',
  cream:'<path d="M7 15h18l-3 11H10z" fill="#8fb3c9"/><path d="M6 15q1-5 5-4 1-6 6-5 4 1 4 5 5 0 5 4z" fill="#fff8e6" stroke="#d8c49a"/>',
  milk:'<path d="M12 6h8v5l3 4v12H9V15l3-4z" fill="#fff" stroke="#9fb0b9"/><path d="M12 4h8v4h-8z" fill="#4f86b8"/><path d="M9.5 18h13v5h-13z" fill="#cfe0ea"/>',
  potion:'<path d="M13 5h6v7l5 6v7l-3 3H11l-3-3v-7l5-6z" fill="#dfe8e4" stroke="#8a9a98"/><path d="M9 18h14v7l-2 2H11l-2-2z" fill="#c62f38"/><path d="M12.500 3h7v4h-7z" fill="#a9794a"/>',
  lantern:'<path d="M11 8q5-8 10 0" stroke="#3b444d" stroke-width="2" fill="none"/><path d="M9 9h14v3H9zM8 25h16v3H8z" fill="#3b444d"/><path d="M10 12h12v13H10z" fill="#ffd987"/><path d="M16 14q5 6 0 9-5-3 0-9z" fill="#ec8a2c"/>',
  boots:'<path d="M9 5h9v13l7 4v5H9z" fill="#8c5d36"/><path d="M8 5h11v4H8z" fill="#d8b98a"/><path d="M8 26h18v2.500H8z" fill="#3a2a1f"/>',
  herb:'<path d="M16 28V12M16 22q-9 0-9-8 8 0 9 8zM16 19q9 0 9-8-8 0-9 8z" fill="#5c9a5e" stroke="#3d7447" stroke-width="1.500"/><circle cx="16" cy="8" r="4" fill="#dfe6ff" stroke="#93a2dc"/>',
  bread_box:'<path d="M5 15h22l-3 12H8z" fill="#b58a52"/><path d="M7 15q9-20 18 0" stroke="#946b3a" stroke-width="2" fill="none"/><path d="M8 15q3-6 8-4 6-2 8 4z" fill="#cf9348"/>',
  letter:'<path d="M4 8h24v17H4z" fill="#f7efd9" stroke="#b8a677"/><path d="M4 8l12 10L28 8" fill="none" stroke="#b8a677" stroke-width="1.500"/><circle cx="16" cy="18" r="3.500" fill="#b5352f"/>',
  ovule:'<path d="M16 4q10 9 6 18-6 9-12 0Q6 13 16 4z" fill="#d9e59a" stroke="#8fa04c"/><circle cx="16" cy="18" r="4" fill="#f0a24c"/>',
  anneal_blade:'<path d="M16 2l3 4v15h-6V6z" fill="#b9c6cf" stroke="#74858f"/><path d="M9 21h14v2.500H9z" fill="#c79a4b"/><path d="M14.500 23.500h3V30h-3z" fill="#5d4330"/>',
  iron_sword:'<path d="M27 3l-1 5L13 21l-3-3L23 5z" fill="#c3cbd0" stroke="#5f6d76"/><path d="M26 4L11.500 19.500" stroke="#eef3f5" stroke-width="1.300"/><path d="M7 16l9 9" stroke="#4d565d" stroke-width="3" stroke-linecap="round"/><path d="M11 20l-5.500 5.500" stroke="#6b4a30" stroke-width="3"/><circle cx="5" cy="27" r="2.300" fill="#4d565d"/>',
  boar_hide:'<path d="M10 4l3 3h6l3-3 2 5 5 1-3 5 1 7 3 4-6 1-3-2-5 4-5-4-3 2-6-1 3-4 1-7-3-5 5-1z" fill="#8a5f3f" stroke="#4e3423" stroke-width="1.200" stroke-linejoin="round"/><path d="M16 8v18" stroke="#4e3423" stroke-width="3"/><path d="M14 11l-3-2M18 11l3-2M14 16l-4-1M18 16l4-1M14 21l-3 1M18 21l3 1" stroke="#4e3423" stroke-width="1.300" stroke-linecap="round"/><path d="M8 11l2 5-1 5M24 11l-2 5 1 5" stroke="#b98a62" stroke-width="1.200" fill="none"/>',
  old_chart:'<path d="M5 8l7-3 8 3 7-3v19l-7 3-8-3-7 3z" fill="#ead9ac" stroke="#a98a58"/><path d="M12 5v19M20 8v19" stroke="#c9b07a"/><path d="M8 20q5-8 9-4t7-6" stroke="#a5432e" stroke-width="1.500" stroke-dasharray="2 2" fill="none"/>',
  cowbell:'<path d="M11 9h10l4 15H7z" fill="#c79a4b" stroke="#8a6528"/><path d="M12 9q4-8 8 0" stroke="#6f4f35" stroke-width="2.500" fill="none"/><circle cx="16" cy="26" r="2.500" fill="#6d5a34"/>',
  wind_note:'<path d="M7 4h18v24H7z" fill="#f7efd9" stroke="#b8a677"/><path d="M10 12h9q4-1 2-4M10 17h12M10 22h7" stroke="#2b8a86" stroke-width="1.800" fill="none"/>',
  seal_bell:'<circle cx="16" cy="16" r="12" fill="#c79a4b" stroke="#8a6528" stroke-width="1.500"/><path d="M13 12h6l3 9H10z" fill="#7a5a22"/><path d="M13.500 12q2.500-5 5 0" stroke="#7a5a22" stroke-width="1.500" fill="none"/>',
  seal_wind:'<circle cx="16" cy="16" r="12" fill="#7fb0ac" stroke="#2f6d6a" stroke-width="1.500"/><path d="M12 9h8l1 15H11z" fill="#255a57"/><path d="M14 12v7M18 12v7" stroke="#7fb0ac" stroke-width="1.500"/>',
  third_plate:'<path d="M7 6h18v20H7z" fill="#b87a4a" stroke="#7a4a2c" stroke-width="1.500"/><path d="M12 11v10M16 11v10M20 11v10" stroke="#5a3218" stroke-width="2"/><circle cx="16" cy="4" r="2" fill="none" stroke="#7a4a2c" stroke-width="1.500"/>',
};
const CSS = `
#play #bag-open { position:fixed; right:16px; bottom:max(16px,env(safe-area-inset-bottom)); min-height:44px; padding:6px 14px; border-color:#ffffff85; background:#102f49e6; color:white }
@media (pointer:coarse) { #play #bag-open { bottom:206px } #bag-open small { display:none } }
#panel .purse { display:flex; justify-content:space-between; align-items:baseline; gap:12px; margin:0 0 4px }
#panel .purse b { font-size:26px; line-height:1.2; color:#a05a08; font-variant-numeric:tabular-nums }
#panel .purse span { color:#5a6870 }
#panel .said { min-height:1.65em; margin:0 0 6px; color:#17508a; font-weight:600 }
#panel .said.bad { color:#a8321f }
#panel h3 { margin:14px 0 2px; padding-bottom:4px; border-bottom:2px solid #c9a55c; font-size:14px; color:#6d5a34 }
#panel .goods { list-style:none; margin:0; padding:0 }
#panel .goods li { display:grid; grid-template-columns:40px 1fr auto auto; align-items:center; gap:4px 12px; padding:9px 0; border-bottom:1px solid #e4dcc8 }
#panel .goods svg { width:38px; height:38px }
#panel .goods strong { color:#17324a }
#panel .goods em { font-style:normal; margin-left:8px; color:#6b7880; font-size:13px; font-variant-numeric:tabular-nums }
#panel .goods p { margin:0; font-size:13.500px; line-height:1.5; color:#52616a }
#panel .goods .cost { font-weight:700; color:#a05a08; white-space:nowrap; font-variant-numeric:tabular-nums }
#panel .goods .acts { display:flex; gap:6px; justify-content:flex-end }
#play .goods button[aria-disabled=true] { color:#7d878d; background:#eceae3; cursor:default }
#play .goods button[aria-pressed=true] { background:#ffdb91; border-color:#c79a4b }
#panel .none { margin:8px 0; color:#6b7880 }
@media (max-width:560px) { #panel .goods li { grid-template-columns:36px 1fr auto } #panel .goods .acts { grid-column:2 / 4 } #panel .goods .acts button { min-height:44px } }`;

export function dressPanel() {
  if (document.getElementById('bag-look')) return;
  const s = document.createElement('style'); s.id = 'bag-look'; s.textContent = CSS; document.head.append(s);
}
export const el = (tag, name = '', text = '') => { const e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; return e; };
export function button(text, run) {
  const b = el('button', '', text); b.type = 'button'; b.onclick = run;
  // 按住 Enter 不重複觸發
  b.onkeydown = e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); };
  return b;
}
// 一列物品。傳回可更新的部分
export function row(id, item, acts) {
  const li = el('li'), icon = el('span'), words = el('div'), name = el('strong', '', item.name), own = el('em'), cost = el('span', 'cost'), box = el('div', 'acts');
  icon.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${ICONS[id] ?? ''}</svg>`;
  words.append(name, own, el('p', '', item.text)); box.append(...acts); li.append(icon, words, cost, box);
  return { li, own, cost };
}
// 視窗頂部的金錢和回應文字
export function purse(body, hint) {
  const top = el('div', 'purse'), col = el('b'), said = el('p', 'said');
  said.setAttribute('role', 'status'); top.append(col, el('span', '', hint)); body.append(top, said);
  return { col(n) { col.textContent = `${n.toLocaleString()} 珂爾`; }, say(text, bad = false) { said.textContent = text; said.classList.toggle('bad', bad); } };
}
// 按下的按鈕被移走後，把焦點留在視窗內，Esc 才有作用
export const keepFocus = () => { const p = document.getElementById('panel'); if (!p.hidden && !p.contains(document.activeElement)) p.focus(); };
