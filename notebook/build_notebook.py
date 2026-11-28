"""Build notebook/crowds_referees_rules.ipynb from the readable sources in notebook/src/.

    python notebook/build_notebook.py            # build only
    python notebook/build_notebook.py --execute  # build and run top to bottom (needs jupyter/nbclient)
"""
import sys
from pathlib import Path

import jupytext

HERE = Path(__file__).resolve().parent
PARTS = ["part1_data.py", "part2_eda.py", "part3_model.py", "part4_conclusions.py"]
OUT = HERE / "crowds_referees_rules.ipynb"

source = "\n\n".join((HERE / "src" / p).read_text(encoding="utf-8").strip() for p in PARTS) + "\n"
nb = jupytext.reads(source, fmt="py:percent")
nb.metadata["kernelspec"] = {"name": "python3", "display_name": "Python 3", "language": "python"}
nb.metadata["colab"] = {"provenance": []}

if "--execute" in sys.argv:
    from nbclient import NotebookClient
    run_dir = Path(sys.argv[sys.argv.index("--execute") + 1]) if len(sys.argv) > sys.argv.index("--execute") + 1 else HERE
    NotebookClient(nb, timeout=900, kernel_name="python3", resources={"metadata": {"path": str(run_dir)}}).execute()

jupytext.write(nb, OUT)
print(f"wrote {OUT} ({len(nb.cells)} cells)")
