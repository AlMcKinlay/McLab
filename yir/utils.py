import os
from pathlib import Path
import tempfile


def atomic_write_text(path: Path, content: str):
    fd, tmp_path = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(content)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, path)
    except Exception:
        os.unlink(tmp_path)
        raise
