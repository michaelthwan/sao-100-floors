"""Optional static export. Run from any directory with an unused output path."""
from pathlib import Path
import hashlib, re, shutil, sys

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
if root == out or root in out.parents:
    raise SystemExit('Choose a fresh directory outside the source tree')
files = sorted(p for p in root.rglob('*') if p.is_file() and p.relative_to(root).parts[0] != 'tests')
digest = hashlib.sha256()
for p in files:
    digest.update(p.relative_to(root).as_posix().encode() + b'\0' + hashlib.sha256(p.read_bytes()).digest())
version = digest.hexdigest()[:16]
# A worker has no document import map. Stamp the same release on every local
# edge, including URL constructors, worker messages and dynamic templates.
edge = re.compile(r"""(['"`])((?:[.\w$/{}-]+)\.js)\1""")
def stamp(m):
    path = m[2]
    if path.startswith('three/') or not (p.parent / path).resolve().is_relative_to(root):
        return m[0]
    return m[1] + path + '?rev=' + version + m[1]

out.mkdir(parents=True)
for p in files:
    target = out / p.relative_to(root)
    target.parent.mkdir(parents=True, exist_ok=True)
    if p.suffix in ('.html', '.js'):
        target.write_text(edge.sub(stamp, p.read_text('utf8')), encoding='utf8')
    else:
        shutil.copyfile(p, target)
print(version, len(files))
