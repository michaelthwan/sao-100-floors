// 玩家用到的素材。換模型、動作或劍時只改這個檔案，傳回的形狀不變，其他檔案便不用改：
//   body   模型的場景，skin 為其中的 SkinnedMesh。骨頭名稱見 moves.bones，前方為 +Z，腳底在 y=0，可有 Blink 表情。腿長由 hero-legs.js 從骨架量出
//          劍、鞘和身體在同一網格。描邊用的外殼和影子用的粗網格交給 hero-look.js 和 hero-shade.js
//   moves  { bones:[骨名], frames, clips:{ 名稱:{ at, n, time, loop } }, turns:Int16Array（每幀每骨 xyzw × 32767）, hips:Float32Array（每幀骨盆位置）}
//          新片段另有 go（每幀身體已前進多少公尺）和 plant（每幀左、右腳有否着地，1 為着地）；leg 為製作時的腿長（膝和踝之間加大腿）
//   sword  { blade, sheath, back }：劍和鞘的骨名，劍身沿 +Y，護手在原點。back 為鞘口離身體中線多遠（公尺，向後為負）
// 模型 hero-starter.glb、hero-coat.glb 改自 docs/shared/models/players/ 的 hero_kirito_floor001.glb（由 waterdolphin 提交，造型者未註明）和
// hero_kirito.glb（由 tas287 提交），登記為 CC BY-SA 4.0，說明同時寫在檔內的 asset.copyright。劍、鞘和胸甲為本層新造的幾何。動作 kirito-anims.glb（waterdolphin）同為 CC BY-SA 4.0，
// 走、跑、衝刺（g_walk、g_run、g_sprint）和持劍奔跑由 Quaternius 的 Universal Animation Library 1（CC0 1.0）轉換。其餘動作按第 15 層 hero-kirito-loader.js 的公式預先轉到這副骨架，存成 hero-moves.bin。guard、slash 至 slash4、rest1 至 rest4、dodge、run_armed、skill、fall、wake、land、give 由
// Quaternius 的 Universal Animation Library 1、2（CC0 1.0，2026-12-25 由 OpenGameArt 下載）轉換和重新計時，dodge_back、draw、sheath、flinch、hurt、brace、drink 由同一套的站姿加自行計算的動作。AI 協作，human_reviewed: false。
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// 'starter' 為第一層的服裝，'coat' 為黑色長衣，打倒領主的任務完成後得到，下次載入時換上。網址加 ?coat=1 或 ?coat=0 可指定
const owned = () => { try { const pick = new URLSearchParams(location.search).get('coat'); return pick !== null ? pick !== '0' : !!JSON.parse(localStorage.getItem('floor1_1-play'))?.bag?.midnight_coat; } catch { return false; } };
const MODEL = owned() ? 'coat' : 'starter';
// eyes 為眼睛中心的 x、y 和半寬、半高（未綁骨的模型座標），lift 為貼圖提亮多少
const LOOKS = {
  starter:{ file:'./hero-starter.glb?v=1', eyes:[.0434, 1.5378, .029, .023], lift:1.5, back:-.126 },
  coat:{ file:'./hero-coat.glb?v=1', eyes:[.045, 1.568, .030, .024], lift:1.5, back:-.150 },
};

const at = p => new URL(p, import.meta.url).href;
const loadBody = async loader => {
  const look = LOOKS[MODEL], { scene } = await loader.loadAsync(at(look.file)), [skin, hull, flat] = ['Body', 'Hull', 'Shade'].map(n => scene.getObjectByName(n));
  flat.removeFromParent(); hull.frustumCulled = hull.castShadow = hull.receiveShadow = false;
  skin.userData.flat = flat.geometry; skin.material.userData.hero = { ...look, hull };
  return { body:scene, skin, sword:{ blade:'Blade', sheath:'Sheath', back:look.back } };
};
// 檔頭 4 位元組為 JSON 的長度，接着 JSON、骨盆位置、各骨的四元數
async function loadMoves() {
  const r = await fetch(at('./hero-moves.bin?v=5')); if (!r.ok) throw new Error('hero-moves.bin ' + r.status);
  const raw = await r.arrayBuffer(), size = new DataView(raw).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, size)));
  return { ...info, hips:new Float32Array(raw, 4 + size, info.frames * 3), turns:new Int16Array(raw, 4 + size + info.frames * 12) };
}
// 片段由位置 a 到 b（0 至 1）之間，身體應前進多少公尺。沒有這項資料時為 0
let clips = null;
export function travel(name, a, b) {
  const go = clips?.[name]?.go; if (!go) return 0;
  const at = u => { const f = Math.min(1, Math.max(0, u)) * (go.length - 1), i = Math.min(go.length - 2, Math.floor(f)); return go[i] + (go[i + 1] - go[i]) * (f - i); };
  return at(b) - at(a);
}
export async function loadHero() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), [model, moves] = await Promise.all([loadBody(loader), loadMoves()]);
  clips = moves.clips; return { ...model, moves };
}
