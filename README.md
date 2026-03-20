# Battle Arena — Struttura File

```
battle_arena/
│
├── index.html          ← HTML principale
├── style.css           ← Tutti gli stili
├── battle.js           ← Tutta la logica di gioco
│
└── assets/
    │
    ├── sprites/
    │   ├── swarmerone_front.png   ← Sprite frontale (vista nemico)
    │   ├── swarmerone_back.png    ← Sprite da dietro (vista giocatore)
    │   ├── darklughi_front.png
    │   └── darklughi_back.png
    │
    ├── bg/
    │   └── bg.png                 ← Sfondo arena di battaglia
    │
    └── audio/
        ├── music/
        │   └── battle_theme.ogg   ← Musica battaglia (loop automatico)
        │
        └── sfx/
            ├── hit_physical.ogg
            ├── hit_special.ogg
            ├── miss.ogg
            ├── stat_up.ogg
            ├── heal.ogg
            ├── faint.ogg
            ├── battle_start.ogg
            ├── warning.ogg
            │
            ├── move_raggio.ogg          ← SFX Raggio Programmante
            ├── move_spricciottino.ogg   ← SFX Spricciottinamento
            ├── move_highkick.ogg        ← SFX High Kick Supremo
            ├── move_sushi.ogg           ← SFX Lanciasushi
            ├── move_camminata.ogg       ← SFX Camminata Storta
            ├── move_leore.ogg           ← SFX Le Ore
            ├── move_legday.ogg          ← SFX Leg Day
            └── move_sushimensile.ogg    ← SFX Sushi Mensile
```

## Note

- Se un file PNG non viene trovato, viene usato uno sprite generato automaticamente via canvas.
- Se bg.png non viene trovato, viene usato un gradiente CSS come sfondo.
- Se un file audio non viene trovato, viene silenziosamente ignorato (nessun errore).
- I file audio possono essere .ogg, .mp3 o .wav — basta aggiornare i percorsi in `ASSETS` dentro battle.js.

## Come aggiungere un nuovo personaggio

1. Aggiungi i PNG in `assets/sprites/nuovo_front.png` e `nuovo_back.png`
2. In `battle.js`, aggiungi a `ASSETS.sprites`: `nuovo: { front: '...', back: '...' }`
3. Aggiungi a `SPRITE_DRAW` la funzione di disegno fallback (opzionale)
4. Aggiungi a `CHARACTERS` la definizione del personaggio
5. Aggiungi le mosse a `MOVES`

## Come aggiungere un nuovo tipo

1. In `style.css`, aggiungi la classe `.type-nometipo { ... }`
2. In `battle.js`, aggiungi a `TYPES`: `'NomeTipo': { cssClass, color, effectiveness: {...} }`
