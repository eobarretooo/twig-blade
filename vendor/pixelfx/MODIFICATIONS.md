# Modifications

This folder is a copy of the `core/` and some `fx/` files from
[PixelFX](https://github.com/patch-gg/pixelfx) (MIT). Changes made for Twig Blade:

- `core/rig.js`: the renderer also returns which body part and shade each pixel belongs to,
  so the game can dress the 3D skeleton in its own outfit (kimono, straw hat, scarf).
- `core/rig.js`: added the `stick`, `bokken`, `katana` and `smithHammer` weapon shapes.

The Patch Pixel font from PixelFX's `gallery/fonts` is not included in this project.

- `core/rig.js`: wider kimono sleeves and baggy hakama legs (larger radii on the upper arm, elbow, thigh, knee and shin), and a few leaves along Takeru's twig.
