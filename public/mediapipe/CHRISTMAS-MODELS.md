# Christmas tracking models

Added for the independent Christmas example on 2026-11-14. Existing hand models
and the installed `@mediapipe/tasks-vision` 1.2.3 runtime are unchanged. Models
are served from this project; camera frames do not need an external model CDN.

| Local file | Official source | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| `face_landmarker.task` | https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task | 3758596 | `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff` |
| `selfie_segmenter.tflite` | https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite | 249537 | `191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b` |

The versioned URLs intentionally use `1`, rather than `latest`.

## API and mask handling

- Face Landmarker provides 478 face landmarks. Use `runningMode: 'VIDEO'`,
  `numFaces: 1`, and monotonically increasing millisecond timestamps for camera
  frames. Its built-in smoothing is available with one face.
- Selfie Segmenter is the square 256 × 256 model. Its embedded `labels.txt`
  contains the single label `selfie`. Its output is a single-channel **person
  confidence** image, not the multi-class model's numbered categories. Read
  `confidenceMasks[0]`; values near 1 represent the person, values near 0 the
  background. Do not request the nonexistent second confidence mask.
- Configure `outputConfidenceMasks: true`, `outputCategoryMask: false`.
  Within `segmentForVideo(frame, timestamp, callback)`, use the returned mask's
  `width`, `height`, and `getAsFloat32Array()`. Copy the typed array while the
  callback is running when retaining it or sending it to another thread; callback
  masks are only guaranteed to remain valid for the callback's duration.
- The mask uses source-image coordinates. Apply the same mirror and cover-crop
  transform used for camera rendering, face landmarks, and hand landmarks.

Official references:

- Face API: https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker/web_js
- Image Segmenter API: https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter/web_js
- Selfie model card: https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MediaPipe%20Selfie%20Segmentation.pdf
- Official face model URL usage: https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/tasks/web/vision/README.md

## Licenses

The Selfie Segmentation model card explicitly identifies Apache License 2.0 as
the model license. The MediaPipe Tasks Vision JavaScript package and official
sample source code are Apache-2.0. The face task archive contains no separate
license text; retain its official provenance rather than inferring a distinct
license from the documentation page's license.

Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0

## Official sample images for local QA

These images are **not** automatically loaded by the Christmas example:

- Face: https://raw.githubusercontent.com/google-ai-edge/mediapipe-samples-web/main/public/face_model.png
- Body and arms: https://raw.githubusercontent.com/google-ai-edge/mediapipe-samples-web/main/public/pose_model.png
- Frontal portrait: https://raw.githubusercontent.com/google-ai-edge/mediapipe-samples-web/main/public/images/id_photos/passport_compliant_female.jpg

Sample repository: https://github.com/google-ai-edge/mediapipe-samples-web
