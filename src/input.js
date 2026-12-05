export function createInput(canvas) {
  const state = {
    aimMode: 'ontouchstart' in window ? 'DRAG' : 'MOUSE',
    keys: {},
    pointer: {
      x: canvas.width / 2,
      y: canvas.height / 2,
      down: false,
      dragStartX: 0,
      dragStartY: 0,
    },
  };

  window.addEventListener('keydown', (e) => {
    state.keys[e.code] = true;
    if (e.code === 'Tab') {
      e.preventDefault();
      state.aimMode = state.aimMode === 'MOUSE' ? 'DRAG' : 'MOUSE';
    }
  });
  window.addEventListener('keyup', (e) => (state.keys[e.code] = false));

  canvas.addEventListener('pointerdown', (e) => {
    state.pointer.down = true;
    state.pointer.x = e.clientX;
    state.pointer.y = e.clientY;
    state.pointer.dragStartX = e.clientX;
    state.pointer.dragStartY = e.clientY;
  });
  window.addEventListener('pointermove', (e) => {
    state.pointer.x = e.clientX;
    state.pointer.y = e.clientY;
  });
  window.addEventListener('pointerup', () => (state.pointer.down = false));

  return state;
}