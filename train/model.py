"""티코의 말하기 모델: 글자(자모) 단위 인코더-디코더 트랜스포머 + 베껴 쓰기."""
import jax, jax.numpy as jnp, numpy as np, json, os, math
MODES = 'DYNULWSMC'; Dm, H, FF, NE, ND, LX, LY, HB = 128, 4, 320, 2, 2, 160, 128, 64
class Vocab:
    def __init__(s, chars): s.c = ['<pad>', '<s>', '</s>'] + list(MODES) + [c for c in chars]; s.i = {c: n for n, c in enumerate(s.c)}
    def feat(s, ch):                           # 글자 → (고유번호, 초성, 중성, 종성) ; 0 = 없음
        own = s.i.get(ch, 0); n = ord(ch) - 0xAC00 if len(ch) == 1 else -1
        if 0 <= n < 11172: return own, n // 588 + 1, n % 588 // 28 + 1, n % 28 + 1
        return (own, 0, 0, 0) if own else (len(s.c) + ord(ch) % HB, 0, 0, 0)
def init(key, nv):
    ks = iter(jax.random.split(key, 200)); n = lambda *s, g=1.: jax.random.normal(next(ks), s) * g / math.sqrt(s[0])
    att = lambda: {'q': n(Dm, Dm), 'k': n(Dm, Dm), 'v': n(Dm, Dm), 'o': n(Dm, Dm, g=.5)}; ff = lambda: {'a': n(Dm, FF), 'b': n(FF, Dm, g=.5), 'c': jnp.zeros(FF)}; e = lambda k: jax.random.normal(next(ks), (k, Dm)) * .1
    return {'own': e(nv + HB), 'cho': e(20), 'jung': e(22), 'jong': e(29), 'seg': e(8), 'px': e(LX), 'py': e(LY), 'cx1': n(Dm, Dm, g=.3), 'cx2': n(Dm, Dm, g=.3), 'cx3': n(Dm, Dm, g=.3), 'cy1': n(Dm, Dm, g=.3), 'cy2': n(Dm, Dm, g=.3),
            'enc': [{'n1': jnp.ones(Dm), 's': att(), 'n2': jnp.ones(Dm), 'f': ff()} for _ in range(NE)], 'dec': [{'n1': jnp.ones(Dm), 's': att(), 'n3': jnp.ones(Dm), 'x': att(), 'n2': jnp.ones(Dm), 'f': ff()} for _ in range(ND)],
            'ne': jnp.ones(Dm), 'nd': jnp.ones(Dm), 'cq': n(Dm, Dm), 'ck': n(Dm, Dm), 'gate': jnp.zeros(Dm), 'gb': jnp.zeros(()), 'bias': jnp.zeros(nv)}
norm = lambda x, g: x * g / jnp.sqrt((x * x).mean(-1, keepdims=True) + 1e-6)
def emb(p, F): return p['own'][F[..., 0]] * (F[..., 0:1] > 0) + sum(p[k][F[..., n]] * (F[..., n:n + 1] > 0) for n, k in ((1, 'cho'), (2, 'jung'), (3, 'jong')))
def att(p, x, y, m):
    B, T, _ = x.shape; r = lambda z: z.reshape(B, -1, H, Dm // H).transpose(0, 2, 1, 3); q, k, v = r(x @ p['q']), r(y @ p['k']), r(y @ p['v'])
    a = jax.nn.softmax(jnp.where(m, q @ k.transpose(0, 1, 3, 2) / math.sqrt(Dm // H), -1e9), -1); return (a @ v).transpose(0, 2, 1, 3).reshape(B, T, Dm) @ p['o']
ffn = lambda p, x: jax.nn.relu(x @ p['a'] + p['c']) @ p['b']
sh = lambda x, k: jnp.pad(x, ((0, 0), (k, 0), (0, 0)))[:, :x.shape[1]]
def encode(p, X, seg):
    e = emb(p, X); m = (X.sum(-1) > 0); x = e + sh(e, 1) @ p['cx1'] + sh(e, 2) @ p['cx2'] + jnp.pad(e, ((0, 0), (0, 1), (0, 0)))[:, 1:] @ p['cx3'] + p['px'][:X.shape[1]] + p['seg'][seg]; M = m[:, None, None]
    for l in p['enc']: z = norm(x, l['n1']); x = x + att(l['s'], z, z, M); x = x + ffn(l['f'], norm(x, l['n2']))
    return norm(x, p['ne']), m
def decode(p, E, m, Y, src):                   # → 글자별 로그확률 재료
    e = emb(p, Y); T = Y.shape[1]; y = e + sh(e, 1) @ p['cy1'] + sh(e, 2) @ p['cy2'] + p['py'][:T]; C = jnp.tril(jnp.ones((T, T), bool))[None, None]; M = m[:, None, None]
    for l in p['dec']: z = norm(y, l['n1']); y = y + att(l['s'], z, z, C); y = y + att(l['x'], norm(y, l['n3']), E, M); y = y + ffn(l['f'], norm(y, l['n2']))
    y = norm(y, p['nd']); return y @ p['OUT'].T + p['bias'], jnp.where(m[:, None], (y @ p['cq']) @ (E @ p['ck']).transpose(0, 2, 1) / math.sqrt(Dm), -1e9), y @ p['gate'] + p['gb']
def prep(p, OF): return {**p, 'OUT': emb(p, OF)}
def loss(p, b, OF):
    p = prep(p, OF); E, m = encode(p, b['X'], b['S']); lg, cp, g = decode(p, E, m, b['Y'], None)
    lv = jnp.where(b['t'] > 0, jnp.take_along_axis(jax.nn.log_softmax(lg), b['t'][..., None], -1)[..., 0], -1e9) + jax.nn.log_sigmoid(g)
    lc = jax.nn.logsumexp(jnp.where(b['src'][:, None] == b['tc'][..., None], jax.nn.log_softmax(cp), -1e9), -1) + jax.nn.log_sigmoid(-g)
    w = b['tc'] > 0; return -(jnp.maximum(jnp.logaddexp(lv, lc), -30) * w).sum() / w.sum()
def pack(V, S, lx, ly):
    B = len(S); X = np.zeros((B, lx, 4), np.int32); Sg = np.zeros((B, lx), np.int32); sr = np.zeros((B, lx), np.int32); Y = np.zeros((B, ly, 4), np.int32); t = np.zeros((B, ly), np.int32); tc = np.zeros((B, ly), np.int32)
    for n, (m, x, y) in enumerate(S):
        X[n, 0] = (V.i[m], 0, 0, 0); s = 0
        for k, c in enumerate(x, 1): X[n, k] = V.feat(c); s += c == '|'; Sg[n, k] = min(s, 7); sr[n, k] = ord(c) if c != '|' else 0
        Y[n, 0] = (1, 0, 0, 0)
        for k, c in enumerate(y): Y[n, k + 1] = V.feat(c); t[n, k] = V.i.get(c, 0); tc[n, k] = ord(c)
        t[n, len(y)] = 2; tc[n, len(y)] = 1       # 끝맺음 표시(코드 1)
    return dict(X=X, S=Sg, src=sr, Y=Y, t=t, tc=tc)
