"""Builds models/photo-checks.onnx, the model behind the automated photo checks.

    python ml/train.py --backbone ../mobilenetv3.pytorch --photos ../photos

--backbone  A checkout of https://github.com/d-li14/mobilenetv3.pytorch, which contains
            MobileNetV3-Large trained on ImageNet.
--photos    A folder with train/<label>/*. The labels are listed below. "other" holds photos
            that show no environmental work.

The backbone is not changed. This script learns two small things on top of it: which action a
photo shows, and what an average photo looks like. Subtracting the average makes fingerprints of
different photos further apart.
"""

import argparse
import io
import pickle
import sys
import types
from pathlib import Path

import numpy as np
import onnx
import torch
from onnx import TensorProto, helper, numpy_helper
from PIL import Image, ImageEnhance, ImageOps
from sklearn.linear_model import LogisticRegression
from torch import nn
from torch.nn import functional as F

# The first five are the values of ACTION_TYPES in src/lib/action-types.ts, in the same order.
LABELS = [
    "community_cleanup",
    "tree_planting",
    "waste_segregation",
    "water_conservation",
    "awareness_drive",
    "other",
]
SIDE = 320
THUMBNAIL_SIDE = 480
LAST_MIDDLE_LAYER = 12
SMALLEST_FLOAT16_TENSOR = 256


class TensorsOnly(pickle.Unpickler):
    """The backbone is an old pickle file, which can run code when loaded. This allows only data."""

    ALLOWED = {
        ("collections", "OrderedDict"),
        ("torch._utils", "_rebuild_tensor_v2"),
        ("torch", "FloatStorage"),
        ("torch", "LongStorage"),
    }

    def find_class(self, module, name):
        if (module, name) not in self.ALLOWED:
            raise pickle.UnpicklingError(f"Refusing to load {module}.{name}")
        return super().find_class(module, name)


def load_backbone(folder: Path) -> nn.Module:
    sys.path.insert(0, str(folder))
    from mobilenetv3 import mobilenetv3_large

    safe_pickle = types.SimpleNamespace(
        __name__="tensors_only",
        Unpickler=TensorsOnly,
        UnpicklingError=pickle.UnpicklingError,
        load=lambda file, **options: TensorsOnly(file, **options).load(),
    )
    weights = torch.load(
        folder / "pretrained" / "mobilenetv3-large-1cd25616.pth",
        map_location="cpu",
        weights_only=False,
        pickle_module=safe_pickle,
    )
    model = mobilenetv3_large()
    model.load_state_dict(weights)
    return model.eval()


class PhotoChecks(nn.Module):
    """Takes one RGB photo as bytes and returns everything the checks need in a single pass."""

    def __init__(self, backbone: nn.Module):
        super().__init__()
        self.features = backbone.features
        self.last_layer = backbone.conv
        self.classifier = nn.Linear(960, len(LABELS))
        self.register_buffer("mean", torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1) * 255)
        self.register_buffer("deviation", torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1) * 255)
        self.register_buffer("average_appearance", torch.zeros(960))
        self.register_buffer("average_layout", torch.zeros(112 * 4 * 4))

    def describe(self, photo: torch.Tensor):
        x = (photo.permute(0, 3, 1, 2).float() - self.mean) / self.deviation
        for index, layer in enumerate(self.features):
            x = layer(x)
            if index == LAST_MIDDLE_LAYER:
                middle = x
        appearance = F.normalize(self.last_layer(x).mean((2, 3)), dim=1)
        layout = F.normalize(F.avg_pool2d(middle, 5).flatten(1), dim=1)
        return appearance, layout, middle

    def forward(self, photo: torch.Tensor):
        appearance, layout, middle = self.describe(photo)
        cells = middle.flatten(2).transpose(1, 2)
        cells = F.normalize(cells - cells.mean(1, keepdim=True), dim=2)
        return (
            appearance - self.average_appearance,
            layout - self.average_layout,
            cells,
            self.classifier(appearance).softmax(1),
        )


def as_jpeg(photo: Image.Image, quality: int) -> Image.Image:
    buffer = io.BytesIO()
    photo.save(buffer, "JPEG", quality=quality)
    return Image.open(buffer)


def crop(photo: Image.Image, left: float, top: float, size: float) -> Image.Image:
    width, height = photo.size
    return photo.crop(
        (
            int(left * width),
            int(top * height),
            int((left + size) * width),
            int((top + size) * height),
        )
    )


def variations(photo: Image.Image) -> list[Image.Image]:
    """The photo first, then the same photo after common edits."""
    return [
        photo,
        ImageOps.mirror(photo),
        crop(photo, 0.08, 0.03, 0.9),
        crop(photo, 0.05, 0.2, 0.75),
        ImageEnhance.Brightness(photo).enhance(1.35),
        ImageEnhance.Brightness(photo).enhance(0.65),
        as_jpeg(photo.resize((photo.width // 2, photo.height // 2)), 35),
        photo.rotate(4, expand=True, fillcolor="white"),
    ]


def to_input(photo: Image.Image) -> torch.Tensor:
    """Matches the app, which checks the stored thumbnail."""
    photo = photo.convert("RGB")
    photo.thumbnail((THUMBNAIL_SIDE, THUMBNAIL_SIDE))
    resized = photo.resize((SIDE, SIDE), Image.Resampling.LANCZOS)
    return torch.from_numpy(np.asarray(resized).copy()).unsqueeze(0)


def open_photo(path: Path) -> Image.Image:
    photo = ImageOps.exif_transpose(Image.open(path)).convert("RGBA")
    return Image.alpha_composite(Image.new("RGBA", photo.size, "white"), photo).convert("RGB")


@torch.no_grad()
def fit(model: PhotoChecks, folder: Path) -> None:
    appearances, layouts, labels, is_original = [], [], [], []
    for label, name in enumerate(LABELS):
        paths = sorted(path for path in (folder / name).iterdir() if path.is_file())
        print(f"{name}: {len(paths)} photos")
        for path in paths:
            for index, photo in enumerate(variations(open_photo(path))):
                appearance, layout, _ = model.describe(to_input(photo))
                appearances.append(appearance[0].numpy())
                layouts.append(layout[0].numpy())
                labels.append(label)
                is_original.append(index == 0)

    original = np.array(is_original)
    model.average_appearance.copy_(torch.from_numpy(np.array(appearances)[original].mean(0)))
    model.average_layout.copy_(torch.from_numpy(np.array(layouts)[original].mean(0)))

    classifier = LogisticRegression(C=3, max_iter=3000, class_weight="balanced")
    classifier.fit(np.array(appearances), labels)
    model.classifier.weight.copy_(torch.from_numpy(classifier.coef_).float())
    model.classifier.bias.copy_(torch.from_numpy(classifier.intercept_).float())


def halve_size(model: onnx.ModelProto) -> None:
    """Stores large weights as 16-bit numbers. They are converted back when the model loads."""
    casts = []
    for weight in model.graph.initializer:
        values = numpy_helper.to_array(weight)
        if weight.data_type != TensorProto.FLOAT or values.size < SMALLEST_FLOAT16_TENSOR:
            continue
        name = weight.name
        weight.CopyFrom(numpy_helper.from_array(values.astype(np.float16), f"{name}.half"))
        casts.append(helper.make_node("Cast", [f"{name}.half"], [name], to=TensorProto.FLOAT))
    for cast in reversed(casts):
        model.graph.node.insert(0, cast)


def export(model: PhotoChecks, path: Path) -> None:
    path.parent.mkdir(exist_ok=True)
    torch.onnx.export(
        model,
        torch.zeros(1, SIDE, SIDE, 3, dtype=torch.uint8),
        str(path),
        input_names=["photo"],
        output_names=["appearance", "layout", "cells", "types"],
        opset_version=17,
        dynamo=False,
    )
    exported = onnx.load(path)
    halve_size(exported)
    onnx.checker.check_model(exported)
    onnx.save(exported, path)
    print(f"Saved {path} ({path.stat().st_size / 1e6:.1f} MB)")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--backbone", type=Path, required=True)
    parser.add_argument("--photos", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=Path("models/photo-checks.onnx"))
    options = parser.parse_args()

    model = PhotoChecks(load_backbone(options.backbone)).eval()
    fit(model, options.photos / "train")
    export(model, options.output)


if __name__ == "__main__":
    main()
