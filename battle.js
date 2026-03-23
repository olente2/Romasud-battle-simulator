/* ══════════════════════════════════════════════════
   battle.js  —  Battle Arena
   ══════════════════════════════════════════════════

   STRUTTURA FILE:
   1.  ASSETS CONFIG        → percorsi sprite, sfondo, audio
   2.  AUDIO SYSTEM         → musica + effetti sonori
   3.  SPRITE FALLBACK      → disegno pixel-art via canvas
   4.  TYPE SYSTEM          → tipi, efficacia
   5.  CHARACTER DATABASE   → personaggi
   6.  MOVE DATABASE        → mosse
   7.  AI STRATEGY          → logica nemico
   8.  BATTLE STATE         → stato partita
   9.  UI HELPERS           → aggiornamento DOM
   10. BATTLE LOGIC         → esecuzione mosse, turni
   11. TEAM SELECT          → schermata selezione
   12. INIT                 → avvio
   ══════════════════════════════════════════════════ */

'use strict';

/* ══════════════════════════════════════════════════
   1. ASSETS CONFIG
   ══════════════════════════════════════════════════
   Modifica i percorsi qui sotto per usare i tuoi file.
   Struttura cartelle consigliata:
     assets/
       sprites/
         swarmerone_front.png
         swarmerone_back.png
         darklughi_front.png
         darklughi_back.png
       bg/
         bg.png
       audio/
         music/
           battle_theme.ogg   ← musica battaglia (loop)
         sfx/
           hit_physical.ogg   ← colpo fisico
           hit_special.ogg    ← colpo speciale
           miss.ogg           ← mossa mancata
           stat_up.ogg        ← statistica aumentata
           stat_down.ogg      ← statistica diminuita
           heal.ogg           ← cura HP
           faint.ogg          ← personaggio esausto
           battle_start.ogg   ← inizio battaglia
           warning.ogg        ← avviso (ore acerbe, ecc.)
           move_swarmerone_raggio.ogg    ← (opzionale) mossa specifica
           move_darklughi_spricciottino.ogg
   ══════════════════════════════════════════════════ */
function playClickSound() {
    Audio.playSfx('ui_click');
}

const ASSETS = {
  sprites: {
    swarmerone: {
      front: 'assets/sprites/swarmerone_front.png',
      back:  'assets/sprites/swarmerone_back.png'
    },
    darklughi: {
      front: 'assets/sprites/darklughi_front.png',
      back:  'assets/sprites/darklughi_back.png'
    }
    // Aggiungi nuovi personaggi qui:
    // nuovo_personaggio: { front: '...', back: '...' }
  },
  background: 'assets/bg/bg.png',
  audio: {
    music: {
      battle: 'assets/audio/music/battle_theme.ogg'
      // Aggiungi altre tracce:
      // victory: 'assets/audio/music/victory.ogg'
    },
    sfx: {
      ui_click: 'assets/audio/sfx/ui_click.ogg',
      hit_physical:   'assets/audio/sfx/hit_physical.wav',
      hit_special:    'assets/audio/sfx/hit_special.wav',
      miss:           'assets/audio/sfx/miss.ogg',
      stat_up:        'assets/audio/sfx/stat_up.ogg',
      stat_down:      'assets/audio/sfx/stat_down.ogg',
      heal:           'assets/audio/sfx/heal.wav',
      faint:          'assets/audio/sfx/faint.wav',
      battle_start:   'assets/audio/sfx/battle_start.wav',
      warning:        'assets/audio/sfx/warning.wav',
      // Effetti per mosse specifiche (chiave = move id):
      raggio_programmante:  'assets/audio/sfx/move_raggio.ogg',
      spricciottinamento:   'assets/audio/sfx/move_spricciottino.ogg',
      high_kick_supremo:    'assets/audio/sfx/move_highkick.ogg',
      lanciasushi:          'assets/audio/sfx/move_sushi.ogg',
      camminata_storta:     'assets/audio/sfx/move_camminata.ogg',
      le_ore:               'assets/audio/sfx/move_leore.ogg',
      leg_day:              'assets/audio/sfx/move_legday.ogg',
      sushi_mensile:        'assets/audio/sfx/move_sushimensile.ogg'
    }
  }
};

/* ══════════════════════════════════════════════════
   2. AUDIO SYSTEM
   ══════════════════════════════════════════════════ */

const Audio = (() => {
  let bgMusic      = null;   // HTMLAudioElement per musica
  let musicVolume  = 0.2;    // 0.0 – 1.0
  let sfxVolume    = 0.7;
  let musicEnabled = true;
  let sfxEnabled   = true;

  // Cache degli sfx già caricati
  const sfxCache = {};

  /**
   * Avvia la musica di battaglia in loop.
   * Viene messa in pausa automaticamente se l'utente non ha
   * ancora interagito (policy autoplay browser); in quel caso
   * viene ripresa al primo click.
   */
  function playMusic(trackKey = 'battle') {
    if (!musicEnabled) return;
    const src = ASSETS.audio.music[trackKey];
    if (!src) return;

    stopMusic();
    bgMusic = new window.Audio(src);
    bgMusic.loop   = true;
    bgMusic.volume = musicVolume;
    bgMusic.play().catch(() => {
      // Autoplay bloccato: prova al prossimo input utente
      const resume = () => {
        bgMusic && bgMusic.play().catch(() => {});
        document.removeEventListener('pointerdown', resume);
        document.removeEventListener('keydown', resume);
      };
      document.addEventListener('pointerdown', resume, { once: true });
      document.addEventListener('keydown',     resume, { once: true });
    });
  }

  function stopMusic() {
    if (bgMusic) {
      bgMusic.pause();
      bgMusic.currentTime = 0;
      bgMusic = null;
    }
  }

  function pauseMusic() {
    if (bgMusic && !bgMusic.paused) bgMusic.pause();
  }

  function resumeMusic() {
    if (bgMusic && bgMusic.paused && musicEnabled) bgMusic.play().catch(() => {});
  }

  /**
   * Riproduce un effetto sonoro.
   * @param {string} key  chiave in ASSETS.audio.sfx
   * @param {number} [vol] volume opzionale (0-1), default sfxVolume
   */
  function playSfx(key, vol) {
    if (!sfxEnabled) return;
    const src = ASSETS.audio.sfx[key];
    if (!src) return;

    // Crea sempre un nuovo Audio per poter sovrapporre effetti
    const a = new window.Audio(src);
    a.volume = (vol !== undefined) ? vol : sfxVolume;
    a.play().catch(() => {});
  }

  /**
   * Sceglie l'effetto sonoro corretto per una mossa:
   *  1. Effetto specifico della mossa (per ID)
   *  2. Effetto per categoria (physical / special / status)
   */
  function playSfxForMove(move, resultType, volume) {
    // resultType: 'hit' | 'miss' | 'stat' | 'heal' | 'warning'
    if (resultType === 'miss') { playSfx('miss'); return; }

    // Effetto specifico della mossa
    if (ASSETS.audio.sfx[move.id]) {
      playSfx(move.id, volume);
      return;
    }
    // Fallback per categoria
    if (resultType === 'hit') {
      playSfx(move.category === 'special' ? 'hit_special' : 'hit_physical');
    } else if (resultType === 'stat') {
      // capisce se è buff o debuff dal nome (semplice euristica)
      playSfx('stat_up');
    } else if (resultType === 'heal') {
      playSfx('heal');
    } else if (resultType === 'warning') {
      playSfx('warning');
    }
  }

  // Espone le API pubbliche
  return {
    playMusic,
    stopMusic,
    pauseMusic,
    resumeMusic,
    playSfx,
    playSfxForMove,
    setMusicVolume(v)  { musicVolume = v;  if (bgMusic) bgMusic.volume = v; },
    setSfxVolume(v)    { sfxVolume   = v; },
    toggleMusic()      { musicEnabled = !musicEnabled; musicEnabled ? resumeMusic() : pauseMusic(); return musicEnabled; },
    toggleSfx()        { sfxEnabled  = !sfxEnabled;  return sfxEnabled; },
    isMusicEnabled()   { return musicEnabled; },
    isSfxEnabled()     { return sfxEnabled;  }
  };
})();

/* ══════════════════════════════════════════════════
   3. SPRITE FALLBACK (pixel-art canvas)
   Usato solo se il file PNG non viene trovato.
   ══════════════════════════════════════════════════ */

const SPRITE_DRAW = {
  swarmerone: {
    front(ctx, w, h) {
      ctx.fillStyle = '#00b4d8'; ctx.fillRect(w*.3, h*.25, w*.4, h*.45);
      ctx.fillStyle = '#0096b4'; ctx.fillRect(w*.35, h*.08, w*.3, h*.2);
      ctx.fillStyle = '#fff';
      ctx.fillRect(w*.38, h*.12, w*.08, h*.08);
      ctx.fillRect(w*.54, h*.12, w*.08, h*.08);
      ctx.fillStyle = '#001a33';
      ctx.fillRect(w*.41, h*.14, w*.04, h*.04);
      ctx.fillRect(w*.57, h*.14, w*.04, h*.04);
      ctx.fillStyle = '#00e5ff';
      ctx.fillRect(w*.46, h*.02, w*.04, h*.08);
      ctx.fillRect(w*.42, h*.02, w*.12, h*.03);
      ctx.fillStyle = '#007a94';
      ctx.fillRect(w*.32, h*.7, w*.12, h*.22);
      ctx.fillRect(w*.56, h*.7, w*.12, h*.22);
      ctx.fillStyle = '#009ab8';
      ctx.fillRect(w*.14, h*.3, w*.16, h*.08);
      ctx.fillRect(w*.7,  h*.3, w*.16, h*.08);
      ctx.fillStyle = '#333'; ctx.fillRect(w*.06, h*.36, w*.2, h*.12);
      ctx.fillStyle = '#555';
      for (let i=0;i<4;i++) for (let j=0;j<2;j++)
        ctx.fillRect(w*.07+i*w*.045, h*.37+j*h*.04, w*.035, h*.03);
      ctx.fillStyle = 'rgba(0,229,255,0.15)';
      ctx.beginPath(); ctx.arc(w*.5, h*.4, w*.35, 0, Math.PI*2); ctx.fill();
    },
    back(ctx, w, h) {
      ctx.fillStyle = '#007a94'; ctx.fillRect(w*.3, h*.25, w*.4, h*.45);
      ctx.fillStyle = '#006a84'; ctx.fillRect(w*.35, h*.08, w*.3, h*.2);
      ctx.fillStyle = '#005a74';
      ctx.fillRect(w*.4, h*.1, w*.08, h*.06);
      ctx.fillRect(w*.52, h*.1, w*.08, h*.06);
      ctx.fillStyle = '#00e5ff';
      ctx.fillRect(w*.46, h*.02, w*.04, h*.08);
      ctx.fillStyle = '#004a64';
      ctx.fillRect(w*.32, h*.7, w*.12, h*.22);
      ctx.fillRect(w*.56, h*.7, w*.12, h*.22);
      ctx.fillStyle = '#009ab8';
      ctx.fillRect(w*.14, h*.3, w*.16, h*.08);
      ctx.fillRect(w*.7,  h*.3, w*.16, h*.08);
      ctx.fillStyle = '#00c8e0';
      for (let i=0;i<4;i++) ctx.fillRect(w*.46, h*.28+i*h*.08, w*.08, h*.05);
    }
  },
  darklughi: {
    front(ctx, w, h) {
      ctx.fillStyle = '#2d1b4e'; ctx.fillRect(w*.28, h*.25, w*.44, h*.45);
      ctx.fillStyle = '#1e1035';
      ctx.beginPath(); ctx.ellipse(w*.5, h*.18, w*.2, h*.14, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#e94560';
      ctx.beginPath(); ctx.moveTo(w*.38,h*.08); ctx.lineTo(w*.34,h*-.02); ctx.lineTo(w*.44,h*.07); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w*.5, h*.06); ctx.lineTo(w*.5, h*-.04); ctx.lineTo(w*.56,h*.06); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w*.58,h*.08); ctx.lineTo(w*.64,h*-.01); ctx.lineTo(w*.62,h*.1);  ctx.fill();
      ctx.fillStyle = '#e94560';
      ctx.fillRect(w*.39, h*.14, w*.09, h*.07);
      ctx.fillRect(w*.52, h*.14, w*.09, h*.07);
      ctx.fillStyle = '#fff';
      ctx.fillRect(w*.41, h*.15, w*.04, h*.04);
      ctx.fillRect(w*.54, h*.15, w*.04, h*.04);
      ctx.fillStyle = '#3d2860';
      ctx.fillRect(w*.08, h*.28, w*.2, h*.1);
      ctx.fillRect(w*.72, h*.28, w*.2, h*.1);
      ctx.fillStyle = '#4a3070';
      ctx.fillRect(w*.04, h*.32, w*.1, h*.12);
      ctx.fillRect(w*.86, h*.32, w*.1, h*.12);
      ctx.fillStyle = '#1e1035';
      ctx.fillRect(w*.3, h*.7, w*.15, h*.25);
      ctx.fillRect(w*.55,h*.7, w*.15, h*.25);
      ctx.fillStyle = '#e94560';
      ctx.fillRect(w*.27, h*.9, w*.2, h*.1);
      ctx.fillRect(w*.53, h*.9, w*.2, h*.1);
      ctx.fillStyle = 'rgba(233,69,96,0.1)';
      ctx.beginPath(); ctx.arc(w*.5, h*.5, w*.45, 0, Math.PI*2); ctx.fill();
    },
    back(ctx, w, h) {
      ctx.fillStyle = '#1e1035'; ctx.fillRect(w*.28, h*.25, w*.44, h*.45);
      ctx.fillStyle = '#160d2a';
      ctx.beginPath(); ctx.ellipse(w*.5, h*.18, w*.2, h*.14, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#c0392b';
      ctx.beginPath(); ctx.moveTo(w*.38,h*.08); ctx.lineTo(w*.34,h*-.02); ctx.lineTo(w*.44,h*.07); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w*.5, h*.06); ctx.lineTo(w*.5, h*-.04); ctx.lineTo(w*.56,h*.06); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w*.58,h*.08); ctx.lineTo(w*.64,h*-.01); ctx.lineTo(w*.62,h*.1);  ctx.fill();
      ctx.fillStyle = '#2d1b4e';
      ctx.fillRect(w*.08, h*.28, w*.2, h*.1);
      ctx.fillRect(w*.72, h*.28, w*.2, h*.1);
      ctx.fillStyle = '#4a3070';
      ctx.fillRect(w*.04, h*.32, w*.1, h*.12);
      ctx.fillRect(w*.86, h*.32, w*.1, h*.12);
      ctx.fillStyle = '#160d2a';
      ctx.fillRect(w*.3, h*.7, w*.15, h*.25);
      ctx.fillRect(w*.55,h*.7, w*.15, h*.25);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(w*.27, h*.9, w*.2, h*.1);
      ctx.fillRect(w*.53, h*.9, w*.2, h*.1);
      ctx.fillStyle = 'rgba(233,69,96,0.2)';
      for (let i=0;i<4;i++) ctx.fillRect(w*.4, h*.28+i*h*.08, w*.2, h*.05);
    }
  }
  // Aggiungi nuovi personaggi qui
};

/**
 * Prova a caricare il PNG; se fallisce usa il canvas fallback.
 * @param {string} charId
 * @param {'front'|'back'} side
 * @param {HTMLImageElement} imgEl   elemento <img>
 * @param {HTMLCanvasElement} canvasEl elemento <canvas>
 */
function loadSprite(charId, side, imgEl, canvasEl) {
  // Annulla subito qualsiasi onload/onerror precedente ancora in volo
  imgEl.onload  = null;
  imgEl.onerror = null;
  imgEl.src     = '';

  // Rimuovi classi di animazione residue (es. 'fainted') da entrambi gli elementi
  const animClasses = ['fainted', 'hit-enemy', 'hit-player', 'flash-damage'];
  imgEl.classList.remove(...animClasses);
  canvasEl.classList.remove(...animClasses);

  // Mostra subito il canvas fallback: lo sprite è sempre visibile
  imgEl.style.display    = 'none';
  canvasEl.style.display = '';
  drawFallbackSprite(canvasEl, charId, side);

  const url = ASSETS.sprites[charId]?.[side];
  if (!url) return; // nessun PNG configurato, il canvas rimane visibile

  // Prova a caricare il PNG: se riesce sostituisce il canvas
  imgEl.onload = () => {
    imgEl.style.display    = '';
    canvasEl.style.display = 'none';
  };
  imgEl.onerror = () => {
    // Il canvas è già visibile, non serve fare nulla
  };
  imgEl.src = url;
}

function drawFallbackSprite(canvas, charId, side) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const drawFn = SPRITE_DRAW[charId]?.[side];
  if (drawFn) drawFn(ctx, w, h);
}

/**
 * Renderizza uno sprite su un canvas piccolo (es. slot team, miniatura).
 * Usa sempre il fallback canvas.
 */
function renderSpriteOnCanvas(canvas, charId, side) {
  drawFallbackSprite(canvas, charId, side);
}

/* ══════════════════════════════════════════════════
   4. TYPE SYSTEM
   Aggiungi nuovi tipi nell'oggetto TYPES ↓
   ══════════════════════════════════════════════════ */

const TYPES = {
  'Programmazione': {
    cssClass: 'type-prog',
    color: '#00b4d8',
    // effectiveness[tipoAvversario] = moltiplicatore danno
    effectiveness: {
      'Programmazione': 1.0,
      'Lotta':          0.5,
      'Normale':        2.0
    }
  },
  'Lotta': {
    cssClass: 'type-lotta',
    color: '#e94560',
    effectiveness: {
      'Programmazione': 2.0,
      'Lotta':          1.0,
      'Normale':        1.5
    }
  },
  'Normale': {
    cssClass: 'type-normale',
    color: '#adb5bd',
    effectiveness: {
      'Programmazione': 1.0,
      'Lotta':          1.0,
      'Normale':        1.0
    }
  }
  /* Esempio nuovo tipo:
  'Fuoco': {
    cssClass: 'type-fuoco',
    color: '#ff6b35',
    effectiveness: { 'Programmazione': 1.5, 'Lotta': 1.0, 'Normale': 1.0, 'Fuoco': 0.5 }
  } */
};

function getEffectiveness(moveType, defenderType) {
  return TYPES[moveType]?.effectiveness?.[defenderType] ?? 1.0;
}

/* ══════════════════════════════════════════════════
   5. CHARACTER DATABASE
   Aggiungi nuovi personaggi nell'oggetto CHARACTERS ↓
   ══════════════════════════════════════════════════ */

const CHARACTERS = {
  swarmerone: {
    id:         'swarmerone',
    name:       'Swarmerone',
    type:       'Programmazione',
    level:      50,
    baseStats: { hp: 310, atk: 70, spatk: 110, def: 65, spdef: 80, spd: 95 },
    moves:      ['camminata_storta', 'raggio_programmante', 'lanciasushi', 'sushi_mensile']
  },
  darklughi: {
    id:         'darklughi',
    name:       'Darklughi',
    type:       'Lotta',
    level:      50,
    baseStats: { hp: 350, atk: 130, spatk: 55, def: 90, spdef: 70, spd: 85 },
    moves:      ['spricciottinamento', 'high_kick_supremo', 'le_ore', 'leg_day']
  }
  /* Esempio nuovo personaggio:
  nuovo_eroe: {
    id:         'nuovo_eroe',
    name:       'Nuovo Eroe',
    type:       'Normale',
    level:      50,
    baseStats: { hp: 300, atk: 90, spatk: 90, def: 70, spdef: 70, spd: 100 },
    moves:      ['mossa1', 'mossa2', 'mossa3', 'mossa4']
  } */
};

/* ══════════════════════════════════════════════════
   6. MOVE DATABASE
   Aggiungi nuove mosse nell'oggetto MOVES ↓

   Struttura:
   {
     id:          string   (deve coincidere con la chiave)
     name:        string
     type:        string   (deve essere un tipo in TYPES)
     category:    'physical' | 'special' | 'status'
     power:       number | null
     accuracy:    number (0-100) | null  (null = sempre colpisce)
     pp:          number   (numero utilizzi)
     hits:        number   (colpi multipli, default 1)
     description: string   (testo UI)
     effect:      function | null
   }

   effect(user, target, state) → Array<{ log, cls }>
     cls: 'damage' | 'heal' | 'stat' | 'miss' | 'warning' | '' (normal)
   ══════════════════════════════════════════════════ */

const MOVES = {

  /* ─── SWARMERONE ─── */

  camminata_storta: {
    id: 'camminata_storta', name: 'Camminata Storta',
    type: 'Programmazione', category: 'status',
    power: null, accuracy: null, pp: 15,
    description: '-0.5x VEL  +1.5x SPATK',
    effect(user) {
      user.statMod.spd   *= 0.5;
      user.statMod.spatk *= 1.5;
      Audio.playSfxForMove(this, 'stat');
      return [{ log: `${user.name} cammina in modo storto! SPATK ↑  VEL ↓`, cls: 'stat' }];
    }
  },

  raggio_programmante: {
    id: 'raggio_programmante', name: 'Raggio Programmante',
    type: 'Programmazione', category: 'special',
    power: 80, accuracy: 100, pp: 10,
    description: 'SPEC 60 | ACC 100',
    effect: null
  },

  lanciasushi: {
    id: 'lanciasushi', name: 'Lanciasushi',
    type: 'Normale', category: 'physical',
    power: 30, accuracy: 80, pp: 15, hits: 3,
    description: 'FIS 30×3 | ACC 30',
    effect: null
  },

  sushi_mensile: {
    id: 'sushi_mensile', name: 'Sushi Mensile',
    type: 'Normale', category: 'status',
    power: null, accuracy: null, pp: 10,
    description: 'Cura 10% HP × colpi Lanciasushi (max 85%)',
    effect(user, _target, state) {
      const hits = state.lastLanciasushiHits ?? 0;
      if (hits === 0) {
        return [{ log: `${user.name} non ha sushi da mangiare... nessun effetto!`, cls: 'miss' }];
      }
      const pct  = Math.min(hits * 0.10, 0.85);
      const heal = Math.floor(user.maxHp * pct);
      user.currentHp = Math.min(user.maxHp, user.currentHp + heal);
      Audio.playSfxForMove(this, 'heal');
      return [{
        log: `${user.name} mangia ${hits} pezzi di sushi e recupera ${heal} HP! (${Math.floor(pct*100)}%)`,
        cls: 'heal'
      }];
    }
  },

  /* ─── DARKLUGHI ─── */

  spricciottinamento: {
    id: 'spricciottinamento', name: 'Spricciottinamento',
    type: 'Lotta', category: 'physical',
    power: 80, accuracy: 35, pp: 5,
    description: 'FIS 80 | ACC 20',
    effect: null
  },

  high_kick_supremo: {
    id: 'high_kick_supremo', name: 'High Kick Supremo',
    type: 'Lotta', category: 'physical',
    power: 60, accuracy: 100, pp: 10,
    description: 'FIS 60 | ACC 100',
    effect: null
  },

  le_ore: {
    id: 'le_ore', name: 'Le Ore',
    type: 'Normale', category: 'status',
    power: null, accuracy: null, pp: 5,
    description: 'Recupera 80% HP | Cooldown 6 turni',
    effect(user, _target, state) {
      const lastUsed   = user.moveCD['le_ore'] ?? -99;
      const turnsSince = state.turnCount - lastUsed;
      if (lastUsed > -99 && turnsSince < 6) {
        const wait = 6 - turnsSince;
        Audio.playSfxForMove(this, 'warning');
        return [{
          log: `Hai già fatto le ore ${turnsSince} turni fa, aspettare ${wait} turni o saranno ore acerbe`,
          cls: 'warning'
        }];
      }
      const heal = Math.floor(user.maxHp * 0.80);
      user.currentHp        = Math.min(user.maxHp, user.currentHp + heal);
      user.moveCD['le_ore'] = state.turnCount;
      Audio.playSfxForMove(this, 'heal');
      return [{ log: `${user.name} fa le ore e recupera ${heal} HP!`, cls: 'heal' }];
    }
  },

  leg_day: {
    id: 'leg_day', name: 'Leg Day',
    type: 'Lotta', category: 'status',
    power: null, accuracy: null, pp: 10,
    description: '+2x ATK | -10% HP',
    effect(user) {
      const damage = Math.floor(user.maxHp * 0.10);
      user.currentHp     = Math.max(1, user.currentHp - damage);
      user.statMod.atk  *= 2;
      Audio.playSfxForMove(this, 'stat');
      return [{ log: `${user.name} fa leg day! Perde ${damage} HP ma ATK ↑↑`, cls: 'stat' }];
    }
  }

  /* Aggiungi nuove mosse qui */
};

/* ══════════════════════════════════════════════════
   7. AI STRATEGY
   ══════════════════════════════════════════════════ */

function pickAIMove(ai, _player, state) {
  const moves  = ai.moves.map(id => MOVES[id]).filter(Boolean);
  const usable = moves.filter(m => (ai.movePP[m.id] ?? m.pp ?? 10) > 0);
  if (!usable.length) return moves[0] || MOVES[Object.keys(MOVES)[0]];

  // Cura se HP bassa
  if (ai.currentHp / ai.maxHp < 0.3) {
    const healMove = usable.find(m => m.category === 'status' && m.id !== 'leg_day' && m.id !== 'camminata_storta');
    if (healMove) return healMove;
  }
  // Mossa offensiva con danno maggiore
  const dmgMoves = usable
    .filter(m => m.category !== 'status')
    .sort((a, b) => (b.power || 0) - (a.power || 0));
  if (dmgMoves.length) return dmgMoves[0];
  return usable[Math.floor(Math.random() * usable.length)];
}

/* ══════════════════════════════════════════════════
   8. BATTLE STATE
   ══════════════════════════════════════════════════ */

const gameState = {
  playerTeam:           [],
  enemyTeam:            [],
  activePlayer:         null,
  activeEnemy:          null,
  turnCount:            0,
  phase:                'player',  // 'player' | 'enemy' | 'switch' | 'end'
  lastLanciasushiHits:  0,
  inputLocked:          false
};

function createBattler(charDef) {
  const s = charDef.baseStats;
  return {
    id:         charDef.id,
    name:       charDef.name,
    type:       charDef.type,
    level:      charDef.level,
    moves:      [...charDef.moves],
    maxHp:      s.hp,
    currentHp:  s.hp,
    baseAtk:    s.atk,   baseSpatk: s.spatk,
    baseDef:    s.def,   baseSpdef: s.spdef,
    baseSpd:    s.spd,
    statMod:    { atk: 1, spatk: 1, def: 1, spdef: 1, spd: 1 },
    movePP:     Object.fromEntries(charDef.moves.map(id => [id, MOVES[id]?.pp ?? 10])),
    moveCD:     {},
    fainted:    false
  };
}

// Stat effettive con modificatori
const getAtk   = b => Math.floor(b.baseAtk   * b.statMod.atk);
const getSpatk = b => Math.floor(b.baseSpatk * b.statMod.spatk);
const getDef   = b => Math.floor(b.baseDef   * b.statMod.def);
const getSpdef = b => Math.floor(b.baseSpdef * b.statMod.spdef);

function calcDamage(attacker, defender, move) {
  const atkStat = move.category === 'special' ? getSpatk(attacker) : getAtk(attacker);
  const defStat = move.category === 'special' ? getSpdef(defender) : getDef(defender);
  const base    = (((2 * attacker.level / 5 + 2) * move.power * atkStat / defStat) / 50) + 2;
  const eff     = getEffectiveness(move.type, defender.type);
  const rnd     = 0.85 + Math.random() * 0.15;
  return Math.max(1, Math.floor(base * eff * rnd));
}

/* ══════════════════════════════════════════════════
   9. UI HELPERS
   ══════════════════════════════════════════════════ */

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  // Gestione musica per schermata
  if (id === 'battle-screen') {
    Audio.playMusic('battle');
  } else if (id === 'title-screen' || id === 'gameover-screen') {
    Audio.stopMusic();
  }
}

function log(text, cls = '') {
  const box = document.getElementById('battle-log');
  const el  = document.createElement('div');
  el.className = 'log-line' + (cls ? ' ' + cls : '');
  el.textContent = text;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}

function updateHPBar(who) {
  const b = who === 'player' ? gameState.activePlayer : gameState.activeEnemy;
  if (!b) return;
  const pct  = Math.max(0, b.currentHp / b.maxHp);
  const bar  = document.getElementById(`${who}-hp-bar`);
  const txt  = document.getElementById(`${who}-hp-text`);
  bar.style.width      = (pct * 100) + '%';
  bar.style.background = pct > 0.5 ? 'var(--hp-high)' : pct > 0.25 ? 'var(--hp-med)' : 'var(--hp-low)';
  txt.textContent      = `${Math.max(0, b.currentHp)}/${b.maxHp}`;
}

function updateHUD(who, battler) {
  document.getElementById(`${who}-name`).textContent  = battler.name;
  document.getElementById(`${who}-level`).textContent = `Lv.${battler.level}`;
  const badge = document.getElementById(`${who}-type-badge`);
  const t     = TYPES[battler.type];
  badge.className   = `type-badge ${t?.cssClass || ''}`;
  badge.textContent = battler.type.substring(0,3);
  updateHPBar(who);
}

function renderBattleSprites() {
  const p = gameState.activePlayer;
  const e = gameState.activeEnemy;
  if (p) loadSprite(p.id, 'back',  document.getElementById('img-player'),  document.getElementById('canvas-player'));
  if (e) loadSprite(e.id, 'front', document.getElementById('img-enemy'),   document.getElementById('canvas-enemy'));
}

function renderMoves() {
  const container = document.getElementById('moves-container');
  container.innerHTML = '';
  const b = gameState.activePlayer;
  if (!b) return;
  b.moves.forEach(mid => {
    const m  = MOVES[mid];
    if (!m) return;
    const pp = b.movePP[mid] ?? m.pp ?? 10;
    const t  = TYPES[m.type];
    const btn = document.createElement('button');
    btn.className = 'move-btn';
    btn.style.setProperty('--type-color', t?.color || '#aaa');
    btn.disabled  = gameState.inputLocked || gameState.phase !== 'player' || pp <= 0;
    btn.innerHTML = `<span class="move-name">${m.name}</span>
                     <span class="move-meta">${m.description} | PP ${pp}</span>`;
    btn.addEventListener('click', () => playerUseMove(mid));
    container.appendChild(btn);
  });
}

function renderTeamPreview() {
  const box = document.getElementById('team-preview');
  box.innerHTML = '';
  gameState.playerTeam.forEach(b => {
    const dot = document.createElement('div');
    dot.className = 'team-dot'
      + (b.fainted       ? ' fainted' : '')
      + (b === gameState.activePlayer ? ' active'  : '');
    const cvs = document.createElement('canvas');
    cvs.width = cvs.height = 20;
    renderSpriteOnCanvas(cvs, b.id, 'front');
    dot.appendChild(cvs);
    box.appendChild(dot);
  });
}

function lockInput(lock) {
  gameState.inputLocked = lock;
  renderMoves();
}

function animSprite(who, type) {
  // Anima sia l'<img> che il <canvas> (uno dei due sarà visibile)
  ['img', 'canvas'].forEach(tag => {
    const el = document.getElementById(`${tag}-${who}`);
    if (!el || el.style.display === 'none') return;
    el.classList.remove('hit-enemy', 'hit-player', 'flash-damage', 'fainted');
    void el.offsetWidth; // reflow per resettare animazione
    if (type === 'hit') {
      el.classList.add(who === 'enemy' ? 'hit-enemy' : 'hit-player', 'flash-damage');
      setTimeout(() => el.classList.remove('hit-enemy', 'hit-player', 'flash-damage'), 400);
    } else if (type === 'fainted') {
      el.classList.add('fainted');
    }
  });
}

function delay(ms) {
  return new Promise(r => setTimeout(r, ms));
}

/* ══════════════════════════════════════════════════
   10. BATTLE LOGIC
   ══════════════════════════════════════════════════ */

async function playerUseMove(mid) {
  if (gameState.inputLocked || gameState.phase !== 'player') return;
  lockInput(true);

  const player = gameState.activePlayer;
  const enemy  = gameState.activeEnemy;
  const move   = MOVES[mid];
  if (!move) { lockInput(false); return; }

  player.movePP[mid] = (player.movePP[mid] ?? move.pp ?? 10) - 1;

  await delay(100);
  log(`${player.name} usa ${move.name}!`);
  await delay(400);

  const results = await executeMove(move, player, enemy, gameState);
  results.forEach(r => log(r.log, r.cls || ''));
  await delay(400);

  if (enemy.currentHp <= 0) {
    await handleFaint('enemy');
    return; // handleFaint continua il flusso
  }
  updateHPBar('enemy');

  await delay(400);
  await enemyTurn();
}

async function enemyTurn() {
  const enemy  = gameState.activeEnemy;
  const player = gameState.activePlayer;

  const move = pickAIMove(enemy, player, gameState);
  enemy.movePP[move.id] = (enemy.movePP[move.id] ?? move.pp ?? 10) - 1;

  log(`${enemy.name} usa ${move.name}!`);
  await delay(500);

  const results = await executeMove(move, enemy, player, gameState);
  results.forEach(r => log(r.log, r.cls || ''));
  await delay(400);

  if (player.currentHp <= 0) {
    await handleFaint('player');
    return;
  }
  updateHPBar('player');

  gameState.turnCount++;
  gameState.phase = 'player';
  lockInput(false);
  renderMoves();
}

async function handleFaint(who) {
  const battler = who === 'player' ? gameState.activePlayer : gameState.activeEnemy;
  battler.fainted = true;
  updateHPBar(who);
  animSprite(who, 'fainted');
  Audio.playSfx('faint');
  await delay(500);
  log(`${battler.name} è esausto!`, 'damage');
  await delay(600);

  if (who === 'enemy') {
    const next = gameState.enemyTeam.find(b => !b.fainted);
    if (!next) { endBattle(true); return; }
    gameState.activeEnemy = next;
    renderBattleSprites();
    updateHUD('enemy', next);
    log(`L'avversario manda in campo ${next.name}!`, 'system');
    await delay(600);
    await enemyTurn();
  } else {
    const next = gameState.playerTeam.find(b => !b.fainted);
    if (!next) { endBattle(false); return; }
    showSwitchPanel();
  }
}

async function executeMove(move, attacker, defender, state) {
  const results = [];

  /* ── Mosse di stato ── */
  if (move.category === 'status' && move.effect) {
    const effLogs = move.effect.call(move, attacker, defender, state);
    updateHPBar(attacker === state.activePlayer ? 'player' : 'enemy');
    updateHPBar(defender === state.activePlayer ? 'player' : 'enemy');
    return effLogs;
  }

  /* ── Mosse offensive ── */
  const totalHitCount = move.hits ?? 1;
  let   hitsLanded    = 0;

  for (let i = 0; i < totalHitCount; i++) {
    const roll = Math.random() * 100;
    if (roll > (move.accuracy ?? 100)) {
      Audio.playSfxForMove(move, 'miss');
      results.push({ log: `Colpo ${i + 1} mancato!`, cls: 'miss' });
      continue;
    }

    const dmg = calcDamage(attacker, defender, move);
    defender.currentHp = Math.max(0, defender.currentHp - dmg);
    hitsLanded++;

    const eff    = getEffectiveness(move.type, defender.type);
    let   effTxt = '';
    if      (eff > 1.5) effTxt = ' È superefficace!';
    else if (eff < 0.75) effTxt = ' Non è molto efficace...';

    const who = defender === state.activePlayer ? 'player' : 'enemy';
    animSprite(who, 'hit');
    Audio.playSfxForMove(move, 'hit');

    const dmgMsg = totalHitCount > 1
      ? `Colpo ${i + 1}: ${dmg} danni!${effTxt}`
      : `${defender.name} subisce ${dmg} danni!${effTxt}`;
    results.push({ log: dmgMsg, cls: 'damage' });

    updateHPBar(who);
    await delay(300);
  }

  if (totalHitCount > 1) {
    results.push({ log: `Colpi andati a segno: ${hitsLanded}/${totalHitCount}` });
    if (move.id === 'lanciasushi') state.lastLanciasushiHits = hitsLanded;
  }

  // Effetto post-danno (se presente su mossa offensiva)
  if (move.effect && move.category !== 'status') {
    const effLogs = move.effect.call(move, attacker, defender, state);
    effLogs.forEach(l => results.push(l));
    updateHPBar(attacker === state.activePlayer ? 'player' : 'enemy');
  }

  return results;
}

/* ── Switch panel ── */
function showSwitchPanel() {
  gameState.phase = 'switch';
  const panel = document.getElementById('switch-panel');
  const opts  = document.getElementById('switch-options');
  opts.innerHTML = '';

  gameState.playerTeam.forEach(b => {
    if (b === gameState.activePlayer && !b.fainted) return;
    const btn = document.createElement('button');
    btn.className = 'switch-btn';
    btn.disabled  = b.fainted;

    const cvs = document.createElement('canvas');
    cvs.width = cvs.height = 32;
    renderSpriteOnCanvas(cvs, b.id, 'front');
    btn.appendChild(cvs);
    btn.appendChild(document.createTextNode(
      `${b.name} ${b.fainted ? '(KO)' : `HP:${b.currentHp}/${b.maxHp}`}`
    ));
    btn.addEventListener('click', () => switchTo(b));
    opts.appendChild(btn);
  });

  panel.classList.add('visible');
}

async function switchTo(b) {
  document.getElementById('switch-panel').classList.remove('visible');
  gameState.activePlayer = b;
  renderBattleSprites();
  updateHUD('player', b);
  renderTeamPreview();
  renderMoves();
  log(`Vai, ${b.name}!`, 'system');
  await delay(400);

  if (gameState.phase === 'switch') {
    await delay(300);
    await enemyTurn();
  }
}

/* ── Fine partita ── */
function endBattle(playerWon) {
  gameState.phase = 'end';
  Audio.stopMusic();

  setTimeout(() => {
    showScreen('gameover-screen');
    const titleEl = document.getElementById('gameover-title');
    const subEl   = document.getElementById('gameover-sub');
    if (playerWon) {
      titleEl.textContent  = '🏆 VITTORIA!';
      titleEl.style.color  = 'var(--accent2)';
      subEl.textContent    = 'Hai sconfitto tutti gli avversari!';
    } else {
      titleEl.textContent  = '💀 SCONFITTA!';
      titleEl.style.color  = 'var(--accent)';
      subEl.textContent    = 'Tutti i tuoi personaggi sono esausti...';
    }
  }, 800);
}

/* ══════════════════════════════════════════════════
   11. TEAM SELECT
   ══════════════════════════════════════════════════ */

let selectedTeam = [];
const MAX_TEAM   = 6;

function buildTeamSelect() {
  const grid     = document.getElementById('chars-grid');
  const slotsBox = document.getElementById('team-slots');
  grid.innerHTML = slotsBox.innerHTML = '';

  // Slot dots
  for (let i = 0; i < MAX_TEAM; i++) {
    const dot = document.createElement('div');
    dot.className = 'slot-dot' + (selectedTeam[i] ? ' filled' : '');
    dot.id = `slot-${i}`;
    if (selectedTeam[i]) {
      const cvs = document.createElement('canvas');
      cvs.width = cvs.height = 24;
      renderSpriteOnCanvas(cvs, selectedTeam[i].id, 'front');
      dot.appendChild(cvs);
    }
    slotsBox.appendChild(dot);
  }

  // Character cards
  Object.values(CHARACTERS).forEach(char => {
    const isSelected = selectedTeam.some(c => c.id === char.id);
    const isFull     = selectedTeam.length >= MAX_TEAM && !isSelected;
    const card       = document.createElement('div');
    card.className   = 'char-card'
      + (isSelected ? ' selected'  : '')
      + (isFull     ? ' slot-full' : '');
    card.addEventListener('click', () => toggleChar(char));

    // Sprite: prova PNG, fallback canvas
    const spriteUrl = ASSETS.sprites[char.id]?.front;
    let spriteEl;
    if (spriteUrl) {
      spriteEl = document.createElement('img');
      spriteEl.className = 'card-sprite';
      spriteEl.src       = spriteUrl;
      spriteEl.alt       = char.name;
      spriteEl.onerror   = () => {
        const cvs = document.createElement('canvas');
        cvs.className = 'card-sprite';
        cvs.width = cvs.height = 80;
        renderSpriteOnCanvas(cvs, char.id, 'front');
        spriteEl.replaceWith(cvs);
      };
    } else {
      spriteEl = document.createElement('canvas');
      spriteEl.className = 'card-sprite';
      spriteEl.width = spriteEl.height = 80;
      renderSpriteOnCanvas(spriteEl, char.id, 'front');
    }

    const t          = TYPES[char.type];
    const nameDiv    = document.createElement('div');
    nameDiv.className = 'card-name';
    nameDiv.textContent = char.name;

    const typeDiv    = document.createElement('div');
    typeDiv.className = `card-type ${t?.cssClass || ''}`;
    typeDiv.textContent = char.type;

    const statsDiv   = document.createElement('div');
    statsDiv.className = 'card-stats';
    statsDiv.innerHTML = `HP: ${char.baseStats.hp} | ATK: ${char.baseStats.atk}<br>SPATK: ${char.baseStats.spatk} | VEL: ${char.baseStats.spd}`;

    card.append(spriteEl, nameDiv, typeDiv, statsDiv);
    grid.appendChild(card);
  });

  document.getElementById('start-btn').disabled = selectedTeam.length === 0;
}

function toggleChar(char) {
  const idx = selectedTeam.findIndex(c => c.id === char.id);
  if (idx >= 0) {
    selectedTeam.splice(idx, 1);
  } else {
    if (selectedTeam.length >= MAX_TEAM) return;
    selectedTeam.push(char);
  }
  buildTeamSelect();
}

/* ══════════════════════════════════════════════════
   START BATTLE
   ══════════════════════════════════════════════════ */

function startBattle() {
  if (selectedTeam.length === 0) return;

  gameState.playerTeam = selectedTeam.map(c => createBattler(c));
  gameState.activePlayer = gameState.playerTeam[0];

  // Costruisci squadra nemica con personaggi non selezionati
  const allChars   = Object.values(CHARACTERS);
  const enemyPool  = allChars.filter(c => !selectedTeam.find(s => s.id === c.id));
  const pool       = enemyPool.length ? enemyPool : allChars;
  const enemyCount = Math.min(selectedTeam.length, pool.length);
  gameState.enemyTeam = [];
  for (let i = 0; i < enemyCount; i++) {
    gameState.enemyTeam.push(createBattler(pool[i % pool.length]));
  }
  if (!gameState.enemyTeam.length) {
    gameState.enemyTeam = [createBattler(allChars[0])];
  }
  gameState.activeEnemy = gameState.enemyTeam[0];

  gameState.turnCount           = 0;
  gameState.phase               = 'player';
  gameState.inputLocked         = false;
  gameState.lastLanciasushiHits = 0;

  document.getElementById('battle-log').innerHTML = '';

  // Applica sfondo
  const field = document.getElementById('battle-field');
  const bgImg = new Image();
  bgImg.onload  = () => field.classList.remove('no-bg');
  bgImg.onerror = () => field.classList.add('no-bg');
  bgImg.src = ASSETS.background;

  showScreen('battle-screen'); // avvia anche la musica
  Audio.playSfx('battle_start');

  renderBattleSprites();
  updateHUD('player', gameState.activePlayer);
  updateHUD('enemy',  gameState.activeEnemy);
  renderMoves();
  renderTeamPreview();

  setTimeout(() => {
    log('Una battaglia feroce sta per iniziare!', 'system');
    log(`${gameState.activeEnemy.name} appare!`, 'system');
    log(`Vai, ${gameState.activePlayer.name}!`, 'system');
  }, 200);
}

/* ══════════════════════════════════════════════════
   12. INIT
   ══════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
  // Sprite titolo: prova PNG, fallback canvas
  ['swarmerone', 'darklughi'].forEach(id => {
    const imgEl    = document.querySelector(`.title-char-box:has(#title-${id}) img`) ||
                     // fallback selector se :has non è supportato
                     (() => {
                       const boxes = document.querySelectorAll('.title-char-box');
                       return Array.from(boxes).find(b => b.querySelector(`#title-${id}`))?.querySelector('img');
                     })();
    const canvasEl = document.getElementById(`title-${id}`);
    if (imgEl && canvasEl) {
      if (!imgEl.complete || imgEl.naturalWidth === 0) {
        imgEl.style.display   = 'none';
        canvasEl.style.display = '';
        drawFallbackSprite(canvasEl, id, 'front');
      }
    } else if (canvasEl) {
      canvasEl.style.display = '';
      drawFallbackSprite(canvasEl, id, 'front');
    }
  });

  buildTeamSelect();
  showScreen('title-screen');
});

/* Espone funzioni globali richiamate dall'HTML */
window.showScreen   = showScreen;
window.startBattle  = startBattle;
window.playerUseMove = playerUseMove;
window.switchTo     = switchTo;