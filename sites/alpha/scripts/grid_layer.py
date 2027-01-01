"""Alpha's 8-point grid (1 Jan 2027, design step 2 of 6).

Two jobs, one rounding rule:
  --fix FILE...     rewrite spacing in Alpha's own stylesheets in place;
  --layer FILE...   read the home's stylesheets in the order the page loads them (shared ones, which Tripwire and LockedFree
                    also load, and Alpha's own) (which Tripwire and LockedFree also load) and print an Alpha-only layer that
                    restates every off-grid spacing value on the grid, scoped to :where(html[data-site=alpha]), so the other apps are untouched.
Rule: padding, margin, gap and min-height lengths in px go to the nearest multiple of 8 (4 is kept as the half step for tight text
stacks; 1-5 px becomes 4). A tie goes up for padding and min-height (room to breathe) and down for margin and gap. 0 stays 0; negative margins stay as they are.
Positions (top, inset...), widths, heights, radii and borders are left alone.
"""
import re, sys

PROP = re.compile(r'(?<![\w-])(padding(?:-[a-z-]+)?|margin(?:-[a-z-]+)?|gap|row-gap|column-gap|min-height)(\s*:\s*)([^;}]+)')
PX = re.compile(r'(-?)(\d*\.?\d+)px')

def snap(x: float, up: bool) -> int:
    if x == 0: return 0
    if x <= 5: return 4
    lo, hi = int(x // 8) * 8, int(x // 8) * 8 + 8
    if x - lo < hi - x: return lo
    if x - lo > hi - x: return hi
    return hi if up else lo

def fix_value(prop: str, v: str) -> str:
    up = prop.startswith('padding') or prop == 'min-height'
    # negative margins are optical alignment or full-bleed pulls matched to a neighbour's size: left as they are
    return PX.sub(lambda m: m.group(0) if m.group(1) or float(m.group(2)) == snap(float(m.group(2)), up) else f"{snap(float(m.group(2)), up)}px", v)

def fix_text(css: str) -> str:
    # spacing inside declarations only; keyframes are motion, not layout
    out, i = [], 0
    for m in re.finditer(r'@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}', css):
        out.append(PROP.sub(lambda d: d.group(1) + d.group(2) + fix_value(d.group(1), d.group(3)), css[i:m.start()])); out.append(m.group(0)); i = m.end()
    out.append(PROP.sub(lambda d: d.group(1) + d.group(2) + fix_value(d.group(1), d.group(3)), css[i:]))
    return ''.join(out)

def scope(sel: str, weigh: bool = False) -> str | None:
    sel = sel.strip()
    if not sel or sel.startswith('@') or sel in ('from', 'to') or re.fullmatch(r'[\d.%, ]+', sel): return None
    ids = re.findall(r'data-id=["\']?(\w+)', sel)
    if ids and 'notebook' not in ids: return None              # another app's identity never reaches Alpha
    if re.search(r'data-site=["\']?(?!alpha)\w', sel) and 'alpha' not in sel: return None
    # :where() adds no specificity: each restated rule weighs exactly what the original did, so it wins over the original by
    # coming later and still loses to Alpha's own more specific rules (which --fix has put on the grid already).
    if sel.startswith(':root'): return ':root:where([data-site=alpha])' + sel[5:]
    if sel.startswith('html'):
        m = re.match(r'html((?:\[[^\]]*\]|:is\([^)]*\)|:not\([^)]*\)|:where\([^)]*\))*)', sel)
        return 'html' + m.group(1) + ':where([data-site=alpha])' + sel[m.end():]
    # A component's own stylesheet is bundled after the page's (it is imported by the island), so its restatement needs one
    # attribute of weight to win.
    return ('html[data-site=alpha] ' if weigh else ':where(html[data-site=alpha]) ') + sel

def rules(css: str):
    """(media or None, selector, body) for plain rules, one @media level deep."""
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    css = re.sub(r'@(import|charset)[^;]*;', '', css)            # an @import is listed as its own file, in its place
    i, n = 0, len(css)
    def block(j):
        depth = 0
        for k in range(j, n):
            if css[k] == '{': depth += 1
            elif css[k] == '}':
                depth -= 1
                if depth == 0: return k
        return n
    while i < n:
        b = css.find('{', i)
        if b < 0: break
        head = css[i:b].strip(); e = block(b)
        if head.startswith('@media') or head.startswith('@supports') or head.startswith('@container'):
            inner = css[b + 1:e]
            for s, body in re.findall(r'([^{}]+)\{([^{}]*)\}', inner): yield head, s, body
        elif not head.startswith('@'):
            yield None, head, css[b + 1:e]
        i = e + 1

def layer(files, force_weigh=False):
    out = []
    for f in files:
        chunk = []
        weigh = force_weigh or '/components/' in f or f.endswith('position.css')
        for media, sel, body in rules(open(f).read()):
            decls = []
            for p, _, v in PROP.findall(body):
                # every spacing declaration, on the grid already or not: the layer replays the whole cascade for these
                # properties in its original order, so a later file's value is never undone by an earlier file's restatement
                decls.append(f"{p}:{fix_value(p, v.strip())}")
            if not decls: continue
            sels = [x for x in (scope(s, weigh) for s in re.split(r',(?![^()]*\))', sel)) if x]
            if not sels: continue
            rule = f"{','.join(sels)}{{{';'.join(decls)}}}"
            chunk.append(f"{media}{{{rule}}}" if media else rule)
        if chunk: out.append(f"/* from {f.split('src/')[-1]} */\n" + '\n'.join(chunk))
    return '\n'.join(out)

# ── Step 3 (1 Jan 2027): four type sizes. Same replay, for font-size and the size inside the font shorthand. ──
FS = re.compile(r'(?<![\w-])(font-size)(\s*:\s*)([^;}]+)')
FONT = re.compile(r'(?<![\w-])(font)(\s*:\s*)([^;}]+)')
SIZE = re.compile(r'(clamp\([^)]*\)|-?\d*\.?\d+(?:px|rem))')

def step(px: float) -> str:
    if px >= 28: return 'var(--t-display)'
    if px > 16: return 'var(--t-title)'
    if px >= 13.5: return 'var(--t-body)'
    return 'var(--t-caption)'

def size_px(tok: str):
    if tok.startswith('clamp'):
        vals = [float(v) * (16 if u == 'rem' else 1) for v, u in re.findall(r'(\d*\.?\d+)(px|rem)', tok)]
        return max(vals) if vals else None
    m = re.fullmatch(r'(-?\d*\.?\d+)(px|rem)', tok)
    return float(m.group(1)) * (16 if m.group(2) == 'rem' else 1) if m else None

def type_decls(body: str):
    out = []
    for p, _, v in FS.findall(body):
        v = v.strip(); m = SIZE.match(v)
        px = size_px(m.group(1)) if m else None
        if px is not None: out.append(f"font-size:{step(px)}{v[m.end():]}")
    for p, _, v in FONT.findall(body):
        v = v.strip(); m = SIZE.search(v)
        if not m or v.startswith('var('): continue
        px = size_px(m.group(1))
        if px is None: continue
        rest = v[m.end():]
        lh = re.match(r'\s*/\s*([^\s,]+)', rest)
        tail = ' !important' if v.endswith('!important') else ''
        out.append(f"font-size:{step(px)}{tail}" + (f";line-height:{lh.group(1).replace('!important','')}{tail}" if lh else ''))
    return out

def type_layer(files, force_weigh=False):
    out = []
    for f in files:
        chunk = []
        weigh = force_weigh or '/components/' in f or f.endswith('position.css')
        for media, sel, body in rules(open(f).read()):
            # SVG labels (a rule that paints with fill) are sized in the drawing's own units, scaled with the chart: left alone
            if re.search(r'(?<![\w-])fill\s*:', body) or re.search(r'(^|[\s>])(text|tspan)\b', sel): continue
            decls = type_decls(body)
            if not decls: continue
            sels = [x for x in (scope(s, weigh) for s in re.split(r',(?![^()]*\))', sel)) if x]
            if not sels: continue
            rule = f"{','.join(sels)}{{{';'.join(decls)}}}"
            chunk.append(f"{media}{{{rule}}}" if media else rule)
        if chunk: out.append(f"/* from {f.split('src/')[-1]} */\n" + '\n'.join(chunk))
    return '\n'.join(out)

if __name__ == '__main__':
    mode, files = sys.argv[1], sys.argv[2:]
    force = '--weigh' in files
    files = [f for f in files if f != '--weigh']
    if mode == '--fix':
        for f in files:
            t = open(f).read(); u = fix_text(t)
            if u != t: open(f, 'w').write(u); print('fixed', f)
    elif mode == '--type':
        print(type_layer(files, force))
    else:
        print(layer(files, force))
