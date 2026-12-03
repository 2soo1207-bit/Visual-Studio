# MediaPipe assets for WaterTouch

Runtime: @mediapipe/tasks-vision 1.2.3 (Apache-2.0), pinned in package.json and package-lock.json.
The two vision_wasm_module_internal files are copied without modification from that package's wasm/ directory.

Official hand landmark model (float16, version 1):
https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task

Official documentation:
https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js

These assets are served locally; video frames and landmark inference stay on the user's device.
When upgrading the npm package, update both Wasm runtime files together.

MineCraft point-selected object segmentation:
- `magic_touch.tflite`: Google's official MagicTouch float32 version 1 model, used by `InteractiveSegmenterLegacy` from the existing pinned runtime.
- Source: https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite
- Model card: https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MagicTouch.pdf
- Used in an independent worker only by MineCraft. Inference and cropped inventory photos remain on the device; inventory thumbnails use browser local storage.
