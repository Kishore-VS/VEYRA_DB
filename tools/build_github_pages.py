"""Build the static, read-only GitHub Pages site in build/github-pages."""
import os
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
OUTPUT = os.path.join(ROOT, "build", "github-pages")


os.makedirs(OUTPUT, exist_ok=True)
for name in os.listdir(SITE):
    source = os.path.join(SITE, name)
    target = os.path.join(OUTPUT, name)
    if os.path.isdir(source):
        shutil.copytree(source, target, dirs_exist_ok=True)
    else:
        shutil.copy2(source, target)

demo_state = os.path.join(OUTPUT, "demo-state.json")
if os.path.exists(demo_state):
    os.remove(demo_state)

print(f"GitHub Pages site built in {OUTPUT}")
