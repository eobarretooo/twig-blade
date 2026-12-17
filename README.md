<div align="center">

# ⚔️ Twig Blade

**A pixel art samurai sandbox for the browser. Start with a twig, dig for iron, and forge your way to a real katana.**

![three.js](https://img.shields.io/badge/three.js-r186-black?logo=three.js&logoColor=white)  ![JavaScript](https://img.shields.io/badge/JavaScript-ES2020-f7df1e?logo=javascript&logoColor=black)  ![License](https://img.shields.io/github/license/eobarretooo/twig-blade)

<img src="media/combat.gif" alt="Takeru chaining a three hit katana combo with a cinematic finisher, then a dash strike" width="720"/>

</div>

Twig Blade is a 2D side view exploration and mining game that runs in any modern browser, phone or desktop. You play Takeru, a ronin who walks into the valley of Hanaori with nothing but a twig. The whole game ships as one self contained HTML file, rendered with three.js and animated with [PixelFX](https://github.com/patch-gg/pixelfx) strike effects.

## ✨ Features

- **Dig and build** in a block world with surface hills, deep caves, iron and coal ores, trees that fall when you cut the trunk, and a cherry blossom village.
- **Forge progression**: bring materials to Gorō the smith to go from Twig to Bokken to Iron Katana. Each weapon mines harder blocks and hits harder.
- **Cinematic combos**: tap attack three times to chain strikes. The katana finisher slows time and zooms the camera, and the Dash Strike cuts through everything in its path.
- **Living sky**: a full day and night cycle with sun, crescent moon, stars, layered mountains with haze, fireflies at night, and forge embers.
- **Weather**: wind, rain with splashes, and lightning that flashes twice before the thunder.
- **Physics everywhere**: broken blocks burst into bouncing bits, leaves drift on the wind, grass bends as you walk through it, and the red scarf is a rope with gravity.
- **Weighted movement**: acceleration, skids when you turn, heavy landings, double jump, wall climbing and step up over one block ledges.
- **Lighting** with colored light from the sky, the samurai's lantern and the forge fire.
- **Sound and music** made on the fly with WebAudio: strikes, steps, digging, rain, thunder and a calm koto theme.
- **Levels and health**: defeat slimes to level up, gaining max health and stronger strikes.
- **Touch controls** for a phone in landscape, plus keyboard controls. Progress is saved in the browser.

## 🎬 Showcase

| Forging the katana with Gorō | Day turning into night |
| :---: | :---: |
| <img src="media/forge.gif" alt="Gorō the smith forging the Iron Katana" width="420"/> | <img src="media/daynight.gif" alt="Time lapse from day to dusk to night" width="420"/> |
| **Rain and lightning at night** | **Cutting a tree and digging** |
| <img src="media/storm.gif" alt="Takeru walking in the rain as lightning flashes" width="420"/> | <img src="media/mining.gif" alt="Takeru chops a tree that falls whole, then digs into the ground" width="420"/> |

## 🧊 Twig Blade 3D

Twig Blade also comes as a full 3D version, built from scratch with three.js. The first chapter is the same story in an open block world: walk the valley of Hanaori behind Takeru, dig and build anywhere, fight slimes with cinematic combos, and forge the bokken and the Iron Katana with Gorō. Characters use pixel textures and the scene is rendered at a low internal resolution, so it keeps the pixel look.

**[▶ Play Twig Blade 3D](https://eobarretooo.github.io/twig-blade/3d/dist/)**, or open `3d/dist/index.html` offline.

| Three hit combo against slimes | The village at Gorō's forge |
| :---: | :---: |
| <img src="media/3d-combat.gif" alt="Takeru in 3D chaining sword strikes against two slimes" width="420"/> | <img src="media/3d-village.png" alt="Takeru walking through the 3D village under sakura trees" width="420"/> |

On a desktop, move with WASD, look with the mouse, attack with J or left click, dig with R or right click, jump with Space, dash with Shift, and talk with E. Arrow keys also turn the camera. On a phone, drag the left side to move and the right side to look.

To rebuild it, run `npm run build:3d` after `npm install`.

## 🚀 Quick Start

**[▶ Play Twig Blade in your browser](https://eobarretooo.github.io/twig-blade/)**, on a phone in landscape or on a desktop.

To play offline, download or clone the repository and open `dist/index.html` in your browser.

```bash
git clone https://github.com/eobarretooo/twig-blade.git
cd twig-blade
```

Then open `dist/index.html`. On a phone, turn it sideways.

## 🎮 Controls

| Action | Touch | Keyboard |
| --- | --- | --- |
| Walk | Left and right arrows | `A` / `D` or arrow keys |
| Jump, double jump | Up arrow | `Space`, `W` or up arrow |
| Climb a wall | Push toward the wall and hold jump | Same |
| Attack, combo | Sword button, tap repeatedly | `J` |
| Dash Strike (katana) | Dash button | `K` |
| Talk to Gorō | Talk button | `E` |
| Break a block | Hold your finger on a block near Takeru | Hold the mouse on a block |
| Build | Tap a material in the bag, then tap near Takeru | `Q` switches mode |

The pause menu has **Back to the village**, music on or off, fullscreen and **Start over**.

## 📖 Story

The Ash Oni stole the Eternal Ember, and the valley's forge fell asleep. Takeru comes down the mountain with a twig in hand. Gorō, the old smith, can still carve a bokken and fold iron if someone brings him the materials. This first chapter ends with the Iron Katana. The sealed moon crystal grottoes, the Moon Katana and the Ash Oni himself are planned for the next chapters.

## 📦 Building from source

**Requirements:** Node.js 18 or newer.

```bash
npm install
npm run build
```

This bundles `src/` with esbuild and writes the single file game to `dist/index.html`.

## 🗂️ Project Structure

```text
twig-blade/
├── src/
│   ├── main.js          # World, rendering, lighting, physics, combat, UI and saving
│   ├── samurai.js       # Samurai and smith sprites drawn from the PixelFX 3D rig
│   └── audio.js         # WebAudio sound effects and koto music
├── vendor/pixelfx/      # PixelFX core and effects (MIT, with small changes)
├── index.template.html  # Page, HUD and touch controls
├── tools/build.mjs      # Build script that inlines everything into one HTML file
├── 3d/                  # Twig Blade 3D
│   ├── src/main.js      # Scene, player, camera, combat, story, HUD and saving
│   ├── src/world.js     # Voxel world: terrain, caves, village and forge
│   ├── src/models.js    # Takeru, Gorō, slimes and weapons as pixel textured boxes
│   ├── src/textures.js  # Block types and the procedural pixel texture atlas
│   └── dist/index.html  # The built 3D game, ready to play
├── media/               # GIFs for this README
└── dist/index.html      # The built game, ready to play
```

Open `dist/index.html?debug` to expose a `window.__lg` hook used by automated tests, or `3d/dist/index.html?debug` for `window.__lg3`.

## 🤝 Contributing

Pull requests are welcome. For larger changes, open an issue first to talk about the idea.

## 🙏 Credits

- [PixelFX](https://github.com/patch-gg/pixelfx) by Patch, MIT License. Strike effects, particles, the pixel font and the 3D rig. The rig was modified for this game, see [vendor/pixelfx/MODIFICATIONS.md](vendor/pixelfx/MODIFICATIONS.md).
- [Sprite Fusion pixel art VFX](https://www.spritefusion.com/pixel-art-vfx) by Hugo Duprez, MIT License, adapted inside PixelFX.
- [Hollow Crown](https://github.com/rehan-remade/hollow-crown) by rehan-remade, MIT License, whose skill timing PixelFX adapts.
- [three.js](https://threejs.org), MIT License.

The Patch Pixel font from PixelFX's gallery is not part of this project.

## 📄 License

[MIT](LICENSE) © 2026 eobarretooo. Third party code in `vendor/pixelfx` keeps its own license, see [vendor/pixelfx/LICENSE](vendor/pixelfx/LICENSE) and [NOTICE.md](vendor/pixelfx/NOTICE.md).
