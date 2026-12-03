# MineCraft references

The textures are original Minecraft Java Edition 1.20.1 resources by Mojang, retrieved from the version-pinned [Minecraft assets mirror](https://github.com/InventivetalentDev/minecraft-assets/tree/1.20.1/assets/minecraft). They are not AI-generated.

- `diamond-sword.png`: `textures/item/diamond_sword.png`, used by both the hotbar and the extruded 3D sword.
- `widgets.png`: `textures/gui/widgets.png`, used for the 182×22 hotbar and selected slot.
- `icons.png`: `textures/gui/icons.png`, used for hearts, armor, food, XP and crosshair.
- `ascii.png`: `textures/font/ascii.png`, used for pixel HUD numerals.

Motion references are the original game implementation, viewed through a mapped client-code mirror:

- [ItemInHandRenderer](https://github.com/mahtomedi/minecraft/blob/main/src/main/java/net/minecraft/client/renderer/ItemInHandRenderer.java): first-person swing translations and ordered Y/Z/X/Y rotations, with square-root and squared-progress sine curves.
- [LivingEntity](https://github.com/mahtomedi/minecraft/blob/main/src/main/java/net/minecraft/world/entity/LivingEntity.java): unmodified 6-tick swing; 10-tick hurt duration. At 20 ticks/s these correspond to 300 ms and 500 ms.
- [handheld.json](https://github.com/InventivetalentDev/minecraft-assets/blob/1.20.1/assets/minecraft/models/item/handheld.json): first-person right-hand transform and 0.68 item scale.
- [ItemModelGenerator](https://github.com/mahtomedi/minecraft/blob/main/src/main/java/net/minecraft/client/renderer/block/model/ItemModelGenerator.java): an item has a one-pixel depth, with side faces at opaque sprite boundaries, rather than a flat billboard.
- [OverlayTexture](https://github.com/mahtomedi/minecraft/blob/main/src/main/java/net/minecraft/client/renderer/texture/OverlayTexture.java) and [LivingEntityRenderer](https://github.com/mahtomedi/minecraft/blob/main/src/main/java/net/minecraft/client/renderer/entity/LivingEntityRenderer.java): red overlay during hurt time.

The new example reimplements these motions in Three.js. Human segmentation substitutes for the game's entity collision system, and the red overlay is applied to the live person mask. Camera projection and real-person movement differ from the original game's world renderer, so this is not a claim of pixel-identical output across all Minecraft versions/resource packs.
