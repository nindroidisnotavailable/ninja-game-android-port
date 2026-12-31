import Matter from 'matter-js';

const { Engine, Composite, Bodies, Query } = Matter;

export const engine = Engine.create();
engine.gravity.y = 1.9;
engine.gravity.scale = 0.001;

export const CAT_TERRAIN = 0x0001;
export const CAT_PLAYER  = 0x0002;
export const CAT_CRATE   = 0x0004;

export function createTerrainBody(def) {
  let body;
  if (def.type === 'rect') {
    body = Bodies.rectangle(
      def.x + def.w / 2,
      def.y + def.h / 2,
      def.w,
      def.h,
      {
        isStatic: true,
        collisionFilter: { category: CAT_TERRAIN, mask: 0xffff },
      }
    );
  } else if (def.type === 'poly') {
    // Convex vertex sets (like our right-triangle ramps) work natively without poly-decomp.
    body = Bodies.fromVertices(
      def.x,
      def.y,
      [def.vertices],
      {
        isStatic: true,
        collisionFilter: { category: CAT_TERRAIN, mask: 0xffff },
      },
      true
    );
  } else {
    throw new Error('Unknown terrain def: ' + def.type);
  }
  body.label = 'terrain';
  Composite.add(engine.world, body);
  return body;
}

export function createPlayerBody(x, y) {
  const body = Bodies.rectangle(x, y, 52, 115, {
    inertia: Infinity,
    friction: 0.02,
    frictionAir: 0.01,
    restitution: 0,
    collisionFilter: { category: CAT_PLAYER, mask: CAT_TERRAIN | CAT_CRATE },
  });
  body.label = 'player';
  Composite.add(engine.world, body);
  return body;
}

export function createCrateBody(x, y) {
  const body = Bodies.rectangle(x, y, 40, 40, {
    density: 0.002,
    friction: 0.4,
    restitution: 0.1,
    collisionFilter: {
      category: CAT_CRATE,
      mask: CAT_TERRAIN | CAT_PLAYER | CAT_CRATE,
    },
  });
  body.label = 'crate';
  body.hp = 60;
  body.maxHp = 60;
  Composite.add(engine.world, body);
  return body;
}

export function removeBody(body) {
  Composite.remove(engine.world, body);
}

export function stepPhysics() {
  Engine.update(engine, 1000 / 60);
}

export function raycastTerrain(start, end, includeCrates = false) {
  const bodies = Composite.allBodies(engine.world).filter((b) => {
    if (b.label === 'terrain') return true;
    if (includeCrates && b.label === 'crate') return true;
    return false;
  });
  return Query.ray(bodies, start, end);
}