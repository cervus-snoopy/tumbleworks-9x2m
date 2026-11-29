// Input: mouse drags that place beams, clicks that drop parts, and the
// keyboard shortcuts (G gravity, Q quake, R restart, Space start). The
// toolbar buttons are plain DOM; this module only owns the canvas itself.

export class Input {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.dragging = false;
    this.dragStart = null;
    this.grabbed = null;

    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointercancel', () => this.onUp(null));
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('blur', () => {
      this.dragging = false;
      this.grabbed = null;
      this.game.ghost = null;
    });
  }

  toWorld(e) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = this.canvas.width / rect.width;
    const sy = this.canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * sx,
      y: (e.clientY - rect.top) * sy,
    };
  }

  onDown(e) {
    const game = this.game;
    game.sound.unlock();
    const { x, y } = this.toWorld(e);
    // Clicks on the DOM toolbar are not the canvas's business.
    if (x < 130 || y < 52) return;
    if (game.state.screen === 'title') {
      game.start();
      return;
    }
    if (game.state.screen !== 'play') return;
    this.dragging = true;
    this.dragStart = { x, y };
    const tool = game.state.tool;
    if (tool === 'grab') {
      this.grabbed = game.grabAt(x, y);
    } else if (tool === 'weld') {
      game.weldClick(x, y);
      this.dragging = false;
    } else if (tool === 'erase') {
      game.eraseAt(x, y);
      this.dragging = false;
    } else if (tool === 'beam' || tool === 'steel' || tool === 'rope') {
      game.ghost = { x1: x, y1: y, x2: x, y2: y };
    } else {
      // Single-click parts drop where clicked.
      game.placePart(tool, x, y);
      this.dragging = false;
    }
  }

  onMove(e) {
    if (!this.dragging || !this.dragStart) return;
    const game = this.game;
    const { x, y } = this.toWorld(e);
    const tool = game.state.tool;
    if (tool === 'grab' && this.grabbed) {
      game.moveGrabbed(x, y);
    } else if (tool === 'beam' || tool === 'steel' || tool === 'rope') {
      game.ghost = { x1: this.dragStart.x, y1: this.dragStart.y, x2: x, y2: y };
    }
  }

  onUp(e) {
    if (!this.dragging) return;
    const game = this.game;
    const tool = game.state.tool;
    if ((tool === 'beam' || tool === 'steel' || tool === 'rope') && game.ghost) {
      const g = game.ghost;
      game.placeDrag(tool, g.x1, g.y1, g.x2, g.y2);
      game.ghost = null;
    }
    if (this.grabbed) {
      game.releaseGrabbed();
      this.grabbed = null;
    }
    this.dragging = false;
    this.dragStart = null;
  }

  onKey(e) {
    const game = this.game;
    if (e.repeat) return;
    const code = e.code;
    if (code === 'Space') {
      e.preventDefault();
      if (game.state.screen === 'title') game.start();
      else if (game.state.screen === 'win' || game.state.screen === 'lose') game.restart();
      return;
    }
    if (game.state.screen !== 'play' && code !== 'KeyR') return;
    switch (code) {
      case 'KeyG':
        game.flipGravity();
        break;
      case 'KeyQ':
        game.startQuake();
        break;
      case 'KeyR':
        game.restart();
        break;
      case 'KeyP':
        game.togglePause();
        break;
      case 'Digit1':
        game.selectTool('beam');
        break;
      case 'Digit2':
        game.selectTool('steel');
        break;
      case 'Digit3':
        game.selectTool('crate');
        break;
      case 'Digit4':
        game.selectTool('wheel');
        break;
      case 'Digit5':
        game.selectTool('boulder');
        break;
      case 'Digit6':
        game.selectTool('rope');
        break;
      case 'Digit7':
        game.selectTool('anchor');
        break;
    }
  }
}
