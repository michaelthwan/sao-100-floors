// 遠離起點的區等主執行緒有空才建造：城鎮先出現，店鋪的著色器也較早開始編譯。最多等 9 秒
export const idle = () => new Promise(go => globalThis.requestIdleCallback ? requestIdleCallback(go, { timeout:9000 }) : setTimeout(go));
