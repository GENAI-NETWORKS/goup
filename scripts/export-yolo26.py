"""Export the two official YOLO26 models for local browser inference.

Run with ultralytics, onnx and onnxruntime installed in a Python environment.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import shutil
from ultralytics import YOLO

destination = Path(__file__).resolve().parents[1] / "apps/web/public/vision/yolo26"
destination.mkdir(parents=True, exist_ok=True)
with TemporaryDirectory() as work:
    previous = Path.cwd()
    try:
        os.chdir(work)
        for name in ("yolo26n", "yolo26n-pose"):
            model = YOLO(name + ".pt")
            exported = model.export(format="onnx", imgsz=640, opset=17, simplify=False, device="cpu")
            shutil.copyfile(exported, destination / (name + ".onnx"))
    finally:
        os.chdir(previous)
