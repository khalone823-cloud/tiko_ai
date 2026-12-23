import sys, time, random as R, collections, pickle, optax
from model import *
import gen
mins = float(sys.argv[1]); R.seed(int(sys.argv[2]) if len(sys.argv) > 2 else 1)
if os.path.exists('ck.pkl') and '-r' in sys.argv: p, chars = pickle.load(open('ck.pkl', 'rb'))
else:
    c = collections.Counter(ch for _ in range(60000) for ch in gen.sample()[2]); chars = [k for k, v in c.most_common() if v >= 60 and k != '|']; p = None
V = Vocab(chars); OF = jnp.array([V.feat(c) if len(c) == 1 and c not in MODES else (n, 0, 0, 0) for n, c in enumerate(V.c)]); OF = OF.at[0].set(0)
if p is None: p = init(jax.random.key(0), len(V.c))
print('글자', len(V.c), '숫자', sum(x.size for x in jax.tree.leaves(p)), flush=True)
sched = lambda n: 1.
lr = float(os.environ.get('LR', 2e-3)); opt = optax.chain(optax.clip_by_global_norm(1.), optax.scale_by_adam(b2=.99), optax.scale(-1.)); st = opt.init(p)
@jax.jit
def step(p, st, b, lr):
    l, g = jax.value_and_grad(loss)(p, b, OF); u, st = opt.update(g, st, p); return jax.tree.map(lambda a, d: a + lr * d, p, u), st, l
BK = [(32, 32), (32, 64), (64, 40), (64, 72), (96, 64), (160, 128)]; q = {b: [] for b in BK}; t0 = time.time(); n = 0; ls = []
while (el := (time.time() - t0) / 60) < mins:
    s = gen.sample(); b = next(b for b in BK if len(s[1]) + 1 <= b[0] and len(s[2]) + 1 <= b[1]); q[b].append(s)
    if len(q[b]) < 48: continue
    r = el / mins; L = lr * min(1, (n + 1) / 200) * (.02 + .98 * .5 * (1 + math.cos(math.pi * r)))
    p, st, l = step(p, st, pack(V, q[b], *b), L); q[b] = []; ls.append(float(l)); n += 1
    if n % 250 == 0: print(n, f'{el:.1f}분', round(sum(ls[-250:]) / 250, 4), flush=True); pickle.dump((jax.tree.map(np.asarray, p), chars), open('ck.tmp', 'wb')); os.replace('ck.tmp', 'ck.pkl')
pickle.dump((jax.tree.map(np.asarray, p), chars), open('ck.pkl', 'wb')); print('끝', n, flush=True)
