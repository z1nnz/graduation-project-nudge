// Plan of the existing Nudge town art. Coordinates are metres on the X/Z plane.
export const bounds = { x: -30.5, y: -19, w: 61, h: 42 };
export const spawn = { x: 0.15, y: 6.1 };
export const playerRadius = .53;

export const places = [
  { id: 'plaza', name: '星光廣場', icon: 'sparkles', kind: 'fountain', x: 0, z: 0, w: 6, d: 5.8, h: 2.3, door: [0, 3.9], note: '到噴水池邊，點亮一圈水花。', action: '撥動噴泉', href: 'friend.html', link: '好友與社交' },
  { id: 'cabin', name: '你的小屋', icon: 'armchair', kind: 'cabin', x: -22, z: -2.8, w: 8, d: 5.8, h: 6, door: [-21, 1.2], note: '回家看看夥伴，布置自己的房間。', href: 'cabin.html', link: '回我的小屋' },
  { id: 'board', name: '委託告示板', icon: 'clipboard-list', kind: 'board', x: -9.8, z: -2.35, w: 5, d: 1.6, h: 4, door: [-9.8, -.35], note: '把想做的事排進這週。', href: 'weekly-planner.html', link: '排這週的任務' },
  { id: 'tower', name: '自習大廳', icon: 'landmark', kind: 'tower', x: -4.4, z: -12.7, w: 4.5, d: 4.5, h: 10, door: [-4.4, -9.4], note: '找一間房，跟夥伴一起讀書。', href: 'rooms.html', link: '查看自律房' },
  { id: 'family', name: '家庭庭院', icon: 'heart', kind: 'court', x: -20.5, z: -13, w: 11, d: 7.8, h: 6.7, door: [-19.1, -7.85], note: '來樹下看看家人的鼓勵與共同目標。', href: 'family-courtyard.html', link: '進家庭庭院' },
  { id: 'guild', name: '團體會館', icon: 'users', kind: 'guild', x: 8.9, z: -12.3, w: 11.2, d: 6.8, h: 8.1, door: [8.9, -7.8], note: '班級的挑戰、共讀時段和成員都在這裡。', href: 'groups.html', link: '查看我的團體' },
  { id: 'library', name: '成長紀錄館', icon: 'book-open', kind: 'library', x: 22, z: -1.55, w: 10.5, d: 7, h: 7.1, door: [22, 3.15], note: '翻看這週走了多遠，下週想試什麼。', href: 'personal.html', link: '翻開紀錄' },
  { id: 'store', name: '小鎮商店', icon: 'shopping-bag', kind: 'store', x: -18.4, z: 10.25, w: 7.8, d: 5.8, h: 6.2, door: [-18.4, 14.25], note: '看看可以兌換的造型。', href: 'operations.html', link: '逛角色商城' },
  { id: 'park', name: '旋轉木馬', icon: 'sparkles', kind: 'park', x: 12.6, z: 10.2, w: 7.2, d: 7.2, h: 6.15, door: [8.35, 13.2], note: '上馬繞一圈，看看花園和小鎮的燈。', action: '搭旋轉木馬', href: 'arcade.html', link: '去遊樂園' },
  { id: 'observatory', name: '天文台', icon: 'sparkles', kind: 'observatory', x: 24, z: -13.8, w: 7, d: 7, h: 8.4, door: [24, -9.1], note: '轉動望遠鏡，看看圓頂上的鏡筒。', action: '轉動望遠鏡', href: 'observatory.html', link: '進天文台' },
  { id: 'garden', name: '星光花園', icon: 'flame', kind: 'garden', x: 24.4, z: 16.45, w: 11, d: 8.5, h: 3.7, door: [22.4, 21.3], note: '幫花圃灑水，再去看看自己的花。', action: '澆澆花', href: 'garden.html', link: '去看花圃' },
];

export const byId = Object.fromEntries(places.map(place => [place.id, place]));
export const worldDoors = places.map(place => ({ id: place.id, door: {x: place.door[0], y: place.door[1]} }));

export const roads = [
  { width:2.1, pts:[[-5.25,.1],[-8.8,.25],[-14,.15],[-18.7,1.25],[-21,1.2]] },
  { width:1.65, pts:[[-3.65,-3.74],[-7.1,-5.3],[-12.2,-6],[-16,-7.15],[-19.1,-7.85]] },
  { width:1.95, pts:[[-1.9,-5.4],[-2.7,-6.85],[-4.1,-8.5],[-4.4,-9.4]] },
  { width:2.1, pts:[[3.8,-4.3],[5.1,-5.6],[7.2,-7.1],[8.9,-7.8]] },
  { width:1.7, pts:[[4.93,-1.91],[10,-3],[15.7,-5.9],[20.8,-7.1],[24,-9.1]] },
  { width:2.05, pts:[[4.92,1.69],[10.2,2.55],[16.9,2.55],[22,3.15]] },
  { width:1.8, pts:[[-4,4],[-6.65,6.8],[-11.6,9.2],[-13.5,12.5],[-18.4,14.25],[-23.3,15],[-23.35,17.7],[-23.35,20.8],[-21.5,23]] },
  { width:1.65, pts:[[4,4],[6,6.9],[7.8,8.65],[8.5,11],[8.35,13.2]] },
  { width:2.05, pts:[[.23,4],[.13,7],[.6,11.9],[3.3,16.2],[10,19.8],[16.5,21],[22.4,21.3],[29.4,21]] },
  { width:1.45, pts:[[-9.8,-.35],[-9.5,1.05],[-8.2,1.55],[-6.1,1.25]] },
];

export const lampPositions = [
  [-5,2.8],[5.05,2.35],[-4.2,-3.45],[4.75,-3.55],[-10,1.55],[-14.2,-6.8],[-18,-8],
  [-6,-8.94],[-2.6,-9.45],[11.1,-7.54],[19.55,-7.3],[26.5,-9.81],[16.5,1.2],[20,4.55],
  [-13.3,10.72],[-21.3,14.05],[-25.65,16.42],[-21.15,17.48],[8.2,8.1],[10.4,15.3],[18.6,13],
  [20.1,21.1],[25,20.7],[-1.3,13.8],
];

export const river = [[-34,13.8],[-29.2,15.7],[-25.3,17.75],[-21.8,19.8],[-17.8,20.6],[-12.2,23.2],[-7.3,25.9],[-3,28]];

function riverBank() {
  const rocks = [];
  // Reserve the raised bridge deck and its approaches as a continuous crossing.
  for (const [bankStart, bankEnd] of [[bounds.x, -24.63], [-22.07, -10.1]]) {
    for (let start = bankStart; start < bankEnd; start += .83) {
      const end = Math.min(bankEnd, start + .86);
      const mid = (start + end) / 2;
      const at = river.findIndex(([rx]) => rx > mid);
      const [ax, az] = river[at - 1];
      const [bx, bz] = river[at];
      const slope = (bz - az) / (bx - ax);
      const z = az + (mid - ax) * slope;
      const halfWidth = 1.59 * Math.hypot(1, slope);
      rocks.push({ x: start, y: z - halfWidth, w: end - start, h: halfWidth * 2 });
    }
  }
  return rocks;
}

export const blockers = [
  ...places.map(({ x, z, w, d }) => ({ x: x-w/2, y: z-d/2, w, h:d })),
  ...riverBank(),
  { x:16.8, y:9.9, w:2.35, h:3.8 },
];
