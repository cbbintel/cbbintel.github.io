"""Bind published HTML to content versions of its local scripts and styles."""
import hashlib
import pathlib
import re
import sys

def version_assets(root):
    root = pathlib.Path(root)
    pattern = re.compile(r'((?:src|href)=["\'])([^"\'?#]+\.(?:js|css))(?:\?[^"\']*)?(["\'])')
    def replace(match):
        path = root / match[2]
        if not path.is_file():
            return match[0]
        digest = hashlib.sha256(path.read_bytes()).hexdigest()[:16]
        return f'{match[1]}{match[2]}?v={digest}{match[3]}'
    for path in root.glob('*.html'):
        path.write_text(pattern.sub(replace, path.read_text(encoding='utf-8')), encoding='utf-8')

if __name__ == '__main__':
    version_assets(sys.argv[1])
