export function expose({ view, loop, travel, run, play, terrain, THREE, scene, areas, near, ready, kit, walk, rooms, hero, follow, combat, eye, place, setQuality, setHour, light, film, camera, setFlying, journey, lens, go, spots, renderer, world, toggles }) {
// 測試用
globalThis.floor1_1 = { travel, run, play, terrain, THREE, scene, areas, near, ready, kit, walk, rooms, hero, follow, combat, eye, place, setQuality, setHour, light, film, camera, setFlying, journey, lens(fov) { journey.stop(); lens(fov); }, aim(heading, tilt) { journey.stop(); view.yaw = -THREE.MathUtils.degToRad(heading); view.pitch = THREE.MathUtils.degToRad(tilt); hero.turnTo(view.yaw); }, go, spots, renderer, world, toggles, get state() { return { flying:view.flying, calls:loop.calls, tris:loop.tris }; } };
}
