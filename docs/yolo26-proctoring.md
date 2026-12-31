# YOLO26 proctoring

The student browser runs the official YOLO26n detection and YOLO26n-pose
models through ONNX Runtime Web in a worker. Camera frames stay in the browser
for inference. Existing proctoring events can still send a small snapshot to
the API according to the application's configured rules.

The detector looks for the COCO phone and person classes. The pose model
checks shoulder alignment and nose position when those keypoints are visible.
MediaPipe face landmarks provide calibrated head direction and an approximate
iris-position estimate. Sustained gaze deviations are saved as `GAZE` events
for review and do not count toward automatic termination.

The system check requires a successful YOLO inference and visible eye
landmarks before calibration. Detection depends on the camera view. A phone
outside the frame, hidden behind a keyboard, or too small to recognize may
not be detected. Gaze estimates vary with lighting, glasses, camera position,
and normal reading movements. Review flagged events in context.

## Build and model assets

Run `npm run build` from the repository root. The assets step copies the
ONNX Runtime WASM files from the installed npm dependency. The exported
models live in `apps/web/public/vision/yolo26`.

To re-export the models, install `ultralytics`, `onnx`, and `onnxruntime`
in a Python environment and run `python scripts/export-yolo26.py`. The
checked-in exports were made with Ultralytics 8.4.268, at 640 pixels and
ONNX opset 17. Check output shapes and browser inference after changing
export versions.

Ultralytics offers AGPL and enterprise licensing. Review the applicable
terms before distributing or deploying the models.
