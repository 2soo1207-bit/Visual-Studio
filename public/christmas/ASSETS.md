# Christmas photographic costume assets

Generated with the built-in image_gen tool for this project. PNG alpha is preserved. These replace the previous code-drawn Santa accessories; no original user photo was used.

Final files:
- `public/christmas/santa-hat-photo.png`
- `public/christmas/santa-beard-photo.png`
- `public/christmas/santa-sunglasses-photo.png`

The beard mouth opening and the background around each cutout are transparent; the current sunglasses have dark smoke lenses. `src/christmas/costumes.ts` fits the cutouts to face and eye landmarks, grows the lower beard separately, and masks fingers passing in front. The round `santa-glasses-photo.png` below is an unused earlier variant.

## hat

File: `public/christmas/santa-hat-photo.png`

Use case: product-mockup. Asset type: photorealistic transparent PNG costume overlay for a webcam Santa try-on. One real premium Santa hat ONLY, seen perfectly straight-on at wearer eye level. No wearer, head, skin, face, display stand or mannequin. Rich deep crimson velvet with visible tiny textile pile and subtle fabric folds, realistic thick fluffy ivory faux-fur cuff, softly drooping hat tip to the right with a fluffy white pompom. Soft neutral studio light from upper left, subtle realistic self-shadowing, crisp individual fur wisps along edges. The bottom fur cuff must be horizontally level and wide, with the complete hat and pompom inside the frame. Transparent background including empty space below the cuff. Centered isolated product photograph, no cast shadow outside object, no text or graphics. Not cartoon, not vector, not illustration, not toy plastic. Keep generous transparent margin around all edges.

## beard

File: `public/christmas/santa-beard-photo.png`

Use case: product-mockup. Asset type: photorealistic transparent PNG wearable Santa beard and moustache overlay for live face tracking. One realistic premium professional white Santa beard with matching full moustache, straight-on front view. The beard forms a naturally tapered broad U shape, long flowing dense fluffy white hair with fine individual strands, subtle soft silver shadows and creamy highlights, gently wavy natural hair with no flat silhouette or cartoon curls. The moustache is connected to the beard at both sides, leaving a clearly TRANSPARENT small oval opening for the wearer's mouth at the top center. Empty face area above must be TRANSPARENT. No person, no face, no skin, no lips, no nose, no mannequin, no straps. Soft neutral studio light upper left, extremely realistic photography, detailed feathered stray hair edges. Entire beard and moustache visible with transparent margins. No text, no illustration, no background shadow.

## glasses

File: `public/christmas/santa-glasses-photo.png`

Use case: product-mockup. Asset type: photorealistic transparent PNG round Santa spectacles for webcam face overlay. A single pair of realistic thin antique gold wire round reading glasses, perfectly frontal view, symmetrical circular left and right rims with a delicate curved nose bridge, tiny clear nose pads, very short subtle temple ends angling away. Both lenses must be optically clear TRANSPARENT so a user's eyes remain fully visible, only very faint edge reflections, absolutely no white or gray fill inside lenses. No wearer, face, skin, nose, eyes, mannequin, stand. Soft studio light, polished fine golden metal with realistic highlights and micro-shadows. Isolated on genuinely transparent background with generous margins, complete frame in view. Sharp detailed product photography, not illustration, not vector, no text.

## Hat cleanup edit

Built-in image_gen edit of the generated hat. Final prompt: Preserve the exact hat, fabric shape, fur details, neutral lighting and pompom. Remove all red glow, haze, bloom, smoky atmosphere, white halo and backdrop pixels outside the actual hat and fur. Replace every background area with genuine transparency, keeping natural tiny fur wisps. Do not change the hat itself; no backdrop tint over the live webcam.

## User-provided audio

`public/sounds/santa-hohoho.mp3` and `public/sounds/BG.mp3` were provided by the user, not generated or replaced. Web Audio decodes these for immediate voice playback and a quiet looping completion soundtrack. The impact sound is synthesized locally.


## Oversized sunglasses — current Santa eyewear

Final file: `public/christmas/santa-sunglasses-photo.png`.
Generated with built-in `image_gen`, transparent PNG alpha preserved. This replaces the round reading glasses in the live experience; the earlier asset is retained as an unused source variant.

Final prompt:
Use case: product-mockup. Asset type: photorealistic transparent PNG sunglasses for a live webcam Santa face try-on. Primary request: a single pair of oversized, extremely stylish black Gentle Monster x Maison Margiela-inspired wraparound sunglasses, broad sculpted glossy black acetate, futuristic softly angular oval lenses, cool confident fashion-editorial look. Tiny silver four-stitch motifs on the outer rim corners. Perfectly straight-on frontal view at wearer eye level, symmetrical left and right, both lenses visible, a clearly fitted narrow nose bridge, only short subtle temple ends. Dark smoke-black lenses, optically shaded with small realistic softbox edge reflections, not transparent reading glasses. Large enough to cover the whole eye area, with realistic glossy highlights, fine material texture, soft self-shadowing. Genuine transparent background with modest clean transparent margins. No person, face, head, eyes, stand or mannequin. Complete sunglasses fully in frame. No background shadow, glow, halo, text or watermark. Real luxury eyewear product photography, not cartoon, vector or illustration.

The Cookie experience, its SVG instructions and its soundtrack playback have been removed. The user-provided `public/sounds/cookie.mp3` source file is retained and is no longer loaded by Christmas.

## Close-up Christmas tree background

This earlier background is retained as a reference only; the current experience uses the standalone tree below.

Final file: `public/christmas/christmas-tree-photo.png`.
Generated with built-in `image_gen` as an opaque photographic background. It is no longer loaded by the experience.

Final prompt:
Use case: photorealistic-natural. Asset type: full-screen background photograph behind a person in a live Christmas webcam experience. A very close-up, richly decorated real Christmas tree fills the ENTIRE horizontal frame edge to edge with dense natural dark emerald fir branches and fine individual needles. The tree is so close that the top and edges are cropped; no room, wall, floor or empty backdrop is visible. Many beautiful varied ornaments nestled naturally into branches: glossy deep red and champagne gold glass baubles, a few ribbed silver globes, tiny hanging gold stars, small velvet bows, a few delicate icicles and elegant candy canes. Many tiny warm-white fairy light bulbs, each a visible bright point with soft realistic golden light bloom, realistically reflected in the glass ornaments. Full, immersive layered needles, natural botanical detail, exceptionally realistic luxury Christmas editorial photography, tactile natural materials and subtle depth of field; foreground ornaments and needles sharp, some tiny light bokeh deeper between branches. Warm, welcoming, balanced exposure, no dark night effect and no artificial color tint over the image. All decorations belong to the same physical tree. No people, face, hands, text, signage, cartoon, illustration or frame. Landscape composition, high resolution.

## Standalone Christmas tree — current asset

Final file: `public/christmas/christmas-tree-cutout.png`.
Generated with built-in `image_gen` using the previous tree photograph as a style reference, with transparent alpha preserved. The same cutout is enlarged on the right of the original camera scene, with its lower/right portions cropped as in the close-up reference. MediaPipe person segmentation removes the tree from the foreground person, without modifying or replacing the camera background. Its photographed bulbs/reflections receive animated cached light blooms.

Final prompt:
Use case: product-mockup. The attached image is a STYLE REFERENCE ONLY: keep its natural emerald fir needles, rich red velvet bows, red and champagne-gold glass baubles, ribbed silver ornaments, delicate icicles, gold stars, candy canes, and warm white miniature fairy lights. Create a NEW photorealistic transparent-background cutout of ONE COMPLETE upright Christmas tree viewed straight on, the entire tree visible from a small gold star at its top to its dark bronze tree stand at its base, with a realistic tapered layered conical silhouette. A full lush real fir, beautifully and generously decorated in exactly the same sophisticated red/gold/silver character as the reference, individual fine needles and warm bulbs visible. This asset will stand beside a person in a live camera scene; it must be a self-contained object with a truly TRANSPARENT background, not a full-frame close-up. Tall portrait composition with a little transparent margin on all sides; no cropped branches, no room, wall, floor, people, gifts, text or surrounding decorations. Natural material detail, real glossy glass reflections without people reflected, gently glowing individual bulbs, premium product photography and realistic volume. No illustration, cartoon or broad outside glow.
