"""Build a read-only GitHub Pages demo in build/github-pages."""
import json
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
OUTPUT = os.path.join(ROOT, "build", "github-pages")
sys.path.insert(0, os.path.join(ROOT, "mock"))
from mock_veyra_device import Device  # noqa: E402


os.makedirs(OUTPUT, exist_ok=True)
for name in os.listdir(SITE):
    source = os.path.join(SITE, name)
    target = os.path.join(OUTPUT, name)
    if os.path.isdir(source):
        shutil.copytree(source, target, dirs_exist_ok=True)
    else:
        shutil.copy2(source, target)

with open(os.path.join(OUTPUT, "demo-state.json"), "w", encoding="utf-8", newline="\n") as f:
    json.dump(Device("cattle_fever").state(), f, ensure_ascii=False, separators=(",", ":"))
    f.write("\n")

print(f"GitHub Pages demo built in {OUTPUT}")
