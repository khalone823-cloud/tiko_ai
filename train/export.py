"""ck.pkl → voice.json (8비트로 줄인 숫자 + 말투 낱말 목록)"""
import pickle, json, base64, random as R, collections, re, numpy as np, sys
from model import *; import gen; from chat import CHAT
p, chars = pickle.load(open('ck.pkl', 'rb')); V = Vocab(chars); sh, by = [], b''
def put(n, a):
    global by
    a = np.atleast_2d(np.asarray(a)); s = np.maximum(np.abs(a).max(1), 1e-8) / 127; by += np.round(a / s[:, None]).astype(np.int8).tobytes(); sh.append([n, *a.shape, [float('%.5g' % x) for x in s]])
def walk(n, o):
    if isinstance(o, dict): [walk(n + ('.' if n and not n.endswith('.') else '') + k, v) for k, v in o.items()]
    elif isinstance(o, list): [walk(f'{n}{i}.', v) for i, v in enumerate(o)]
    else: put(n, o)
walk('', p)
# 말투 낱말: gen.py의 문장 틀에 직접 적힌 말 (빈칸에 들어가는 이름·서술어는 뺀다)
st = lambda s: re.sub(r'[.,?!~\'"…|]', ' ', s).split(); G = open('gen.py').read(); FNS = {'D': ['D_def', 'D_mix', 'D_pred', 'D_attr', 'head', 'tail_'], 'Y': ['Y', 'tail_'], 'N': ['N', 'tail_'], 'U': ['U'], 'L': ['Lr'], 'W': ['Wr'], 'S': ['S'], 'M': ['M', 'tail_'], 'C': ['C']}
def lits(fn):
    b = re.search(r'\ndef ' + fn + r'\(.*?(?=\n(?:def|from|YES|NO|FN|class|ATTR|WH) ?)', G, re.S).group(0); out = set()
    for t in re.findall(r"f?'((?:[^'\\]|\\.)*)'", b): out |= {w for w in st(re.sub(r'\S*\{[^}]*\}\S*', ' ', t)) if re.fullmatch('[가-힣]+', w)}
    return out
words = {m: set().union(*map(lits, f)) for m, f in FNS.items()}; words['Y'] |= {w for y in gen.YES for w in st(y)}; words['N'] |= {w for y in gen.NO for w in st(y)} | set('못해 않아 않았어 수 없어 있어'.split())
NG = {gen.f(a, k, e) for a in ('못하', '않') for k in 'va' for e in '다 아 는 고 지 거든 니까 구나 대 는데 네 었어 었는데'.split() if (a, k) != ('못하', 'a')} | {gen.g(('', a, 'v', 1), '는') for a in ('못하', '않')}
for m in 'DYWMSLUN': words[m] |= NG | {'건', '거구나'}
words['C'] |= {w for _, rs in CHAT for r in rs for w in st(r) if '{' not in w}
for m in words: words[m] -= {'해', '써', '말해', '설명해줘'} if m not in 'CW' else set()
words['W'] |= {'줘', '말해', '해', '볼게', '줄게'}; words['D'] |= {'있어'}; words['S'] |= {'끝'}
words = {m: sorted(w) for m, w in words.items()}; chat = sorted({u for us, _ in CHAT for u in us if '{' not in u})
json.dump(dict(D=Dm, H=H, FF=FF, NE=NE, ND=ND, HB=HB, chars=V.c, words=words, chat=chat, shape=sh, data=base64.b64encode(by).decode()), open('../server/voice.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(by), '바이트', {m: len(w) for m, w in words.items()}); print(words['D'], words['S'])
