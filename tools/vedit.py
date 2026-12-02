"""Helper de edição das views: substituições que toleram as linhas {' '} e a indentação."""
import re
def _pat(a):
    parts = [re.escape(x.strip()) for x in a.split('\n')]
    return r"\n(?:[ \t]*\{' '\}\n)*[ \t]*".join(parts)
def edit(path, pairs, count=1):
    s = open(path).read()
    for a, b in pairs:
        if '\n' in a:
            m = re.search(_pat(a), s)
            if not m: raise SystemExit(f'NOT FOUND in {path}: {a[:160]}')
            s = s[:m.start()] + b + s[m.end():]
        else:
            if a not in s: raise SystemExit(f'NOT FOUND in {path}: {a[:160]}')
            s = s.replace(a, b, count)
    open(path, 'w').write(s)

def replace_between(path, start_marker, end_marker, new, nth=0):
    """Substitui o conteúdo entre o n-ésimo start_marker e o end_marker seguinte (marcadores mantidos)."""
    s = open(path).read()
    i = -1
    for _ in range(nth + 1):
        i = s.index(start_marker, i + 1)
    a = i + len(start_marker)
    b = s.index(end_marker, a)
    s = s[:a] + '\n' + new + '\n' + s[b:]
    open(path, 'w').write(s)
