import importlib
import io
from pathlib import Path
from typing import Any, Final

import numpy as np
from PIL import Image

EDGE: Final = 224
EXPLICIT_INDEX: Final = 1


def to_input(data: bytes) -> np.ndarray:
    with Image.open(io.BytesIO(data)) as image:
        rgb = image.convert("RGB").resize((EDGE, EDGE), Image.Resampling.BILINEAR)
    pixels = (np.asarray(rgb, dtype=np.float32) / 255.0 - 0.5) / 0.5
    return np.expand_dims(pixels.transpose(2, 0, 1), 0)


def explicit_share(logits: np.ndarray) -> float:
    shifted = logits - logits.max()
    shares = np.exp(shifted) / np.exp(shifted).sum()
    return float(shares[EXPLICIT_INDEX])


class ExplicitImages:
    def __init__(self, model_path: Path) -> None:
        self.model_path = model_path
        self.session: Any = None

    def load(self) -> Any:
        if self.session is None:
            runtime = importlib.import_module("onnxruntime")
            self.session = runtime.InferenceSession(str(self.model_path), providers=["CPUExecutionProvider"])
        return self.session

    def score(self, data: bytes) -> float:
        session = self.load()
        name = session.get_inputs()[0].name
        return explicit_share(session.run(None, {name: to_input(data)})[0][0])
