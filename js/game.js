/* ============================================================
   game.js  —  Bucle principal, pipeline de render (320x180 ->
   post-proceso FX -> escalado x4) y maquina de escenas.
   LORD-M // LORD-Q : Fractura del Sistema
   ============================================================ */

const Game = {
  W: CONFIG.W, H: CONFIG.H,
  scene: null,
  curLevel: null,
  memories: 0,
  audioStarted: false,
  img: { M: null, Q: null },
  last: 0,

  init() {
    // lienzo visible (capa de juego, pixel-art)
    this.display = document.getElementById('screen');
    this.dctx = this.display.getContext('2d');
    this.dctx.imageSmoothingEnabled = false;

    // capa de UI/texto a resolucion completa (nitida, sin post-proceso)
    this.uiCanvas = document.getElementById('ui');
    this.uctx = this.uiCanvas.getContext('2d');

    // buffers a resolucion base
    this.base = document.createElement('canvas'); this.base.width = this.W; this.base.height = this.H;
    this.bctx = this.base.getContext('2d'); this.bctx.imageSmoothingEnabled = false;
    this.fxc = document.createElement('canvas'); this.fxc.width = this.W; this.fxc.height = this.H;
    this.fxCtx = this.fxc.getContext('2d'); this.fxCtx.imageSmoothingEnabled = false;

    Input.init();
    FX.init();
    Backdrop.init();

    // imagenes de referencia (retratos / cinematicas)
    this.img.M = new Image(); this.img.M.src = 'assets/lordM.png';
    this.img.Q = new Image(); this.img.Q.src = 'assets/lordQ.png';

    this.hint = document.getElementById('hint');

    this.setScene(new MenuScene(this));
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  },

  setScene(s) { this.scene = s; if (s.enter) s.enter(); },

  /* ---- flujo narrativo ---- */
  beginRun() {
    this.memories = 0;
    this.setScene(new CutsceneScene(this, STORY.intro, () => this.startLevel('M1')));
  },
  startLevel(key) { this.curLevel = key; this.setScene(new GameScene(this, key)); },
  levelDone() {
    switch (this.curLevel) {
      case 'M1':
        this.startLevel('M2');
        break;
      case 'M2': {
        // Fin del Acto I -> Stack Overflow -> Acto II
        const pages = STORY.stackOverflow.concat(STORY.actII);
        this.setScene(new CutsceneScene(this, pages, () => this.startLevel('Q1')));
        break;
      }
      case 'Q1':
        this.startLevel('Q2');
        break;
      case 'Q2':
      default:
        this.setScene(new CutsceneScene(this, STORY.ending, () => this.toMenu()));
    }
  },
  toMenu() { this.setScene(new MenuScene(this)); },

  loop(now) {
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.05) dt = 0.05; // clamp para evitar saltos

    // arranque de audio con el primer gesto del usuario
    if (!this.audioStarted && Input.anyKey) {
      Audio2.init(); Audio2.resume();
      this.audioStarted = true;
      Audio2.startMusic(this.scene.musicMood || 'Q');
      if (this.hint) this.hint.classList.add('hidden');
    }
    if (Input.justDown('mute') && this.audioStarted) Audio2.toggleMute();
    if (Input.justDown('back')) this.toMenu();

    // update
    if (this.scene && this.scene.update) this.scene.update(dt);

    // preparar capa de UI: limpiar y escalar para usar coordenadas base (320x180)
    const S = CONFIG.SCALE;
    this.uctx.setTransform(1, 0, 0, 1, 0, 0);
    this.uctx.clearRect(0, 0, this.uiCanvas.width, this.uiCanvas.height);
    this.uctx.setTransform(S, 0, 0, S, 0, 0);
    this.uctx.imageSmoothingEnabled = true;
    this.uctx.textBaseline = 'middle';

    // render mundo -> base (los textos se enrutan a la capa de UI)
    this.bctx.imageSmoothingEnabled = false;
    if (this.scene && this.scene.draw) this.scene.draw(this.bctx);

    // post-proceso -> fx
    FX.render(this.base, this.fxCtx, dt);

    // escalado a pantalla
    this.dctx.imageSmoothingEnabled = false;
    this.dctx.clearRect(0, 0, this.display.width, this.display.height);
    this.dctx.drawImage(this.fxc, 0, 0, this.W, this.H, 0, 0, this.display.width, this.display.height);

    Input.postUpdate();
    requestAnimationFrame((t) => this.loop(t));
  },
};

// musicMood por defecto en escenas
MenuScene.prototype.musicMood = 'Q';
GameScene.prototype.musicMood = undefined; // se define por charKey en enter via startMusic

window.addEventListener('load', () => Game.init());
