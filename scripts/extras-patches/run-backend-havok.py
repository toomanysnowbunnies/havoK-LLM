"""havoK launcher for the Local Voice Studio backend.

ComfyUI's embedded Python runs isolated and ignores PYTHONPATH, so put the
bundled backend libraries (.havok-libs) and the backend package on sys.path
directly, then serve the app with uvicorn. Environment variables (data dirs,
ports) are set by scripts/server/extras.cjs; defaults below keep this file
usable on its own:  python run-backend-havok.py
"""

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
for candidate in (ROOT / ".havok-libs", ROOT / "backend"):
    entry = str(candidate)
    if entry not in sys.path:
        sys.path.insert(0, entry)

os.chdir(ROOT / "backend")

import uvicorn  # noqa: E402

if __name__ == "__main__":
    port = int(os.environ.get("HAVOK_LVS_PORT", "8010"))
    uvicorn.run("app.main:app", host="127.0.0.1", port=port)
