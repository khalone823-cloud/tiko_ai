"""한국어 활용: 어간에서 여러 말끝을 만든다."""
L = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'; V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'; T = ['', *'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']
def dec(c): n = ord(c) - 0xAC00; return (L[n // 588], V[n % 588 // 28], T[n % 28]) if 0 <= n < 11172 else None
def com(l, v, t=''): return chr(0xAC00 + L.index(l) * 588 + V.index(v) * 28 + T.index(t))
def bat(w):
    c = w[-1]; d = dec(c)
    if d: return d[2]
    if c.isdigit(): return {'0': 'ㅇ', '1': 'ㄹ', '3': 'ㅁ', '6': 'ㄱ', '7': 'ㄹ', '8': 'ㄹ'}.get(c, '')
    return {'l': 'ㄹ', 'm': 'ㅁ', 'n': 'ㄴ', 'L': 'ㄹ', 'M': 'ㅁ', 'N': 'ㄴ'}.get(c, '')
def j(w, a, b): return w + (a if bat(w) else b)
def eun(w): return j(w, '은', '는')
def i(w): return j(w, '이', '가')
def eul(w): return j(w, '을', '를')
def wa(w): return j(w, '과', '와')
def rang(w): return j(w, '이랑', '랑')
def ya(w): return j(w, '이야', '야')
def ro(w): return w + ('으로' if bat(w) not in ('', 'ㄹ') else '로')
BI = set('춥 덥 맵 가볍 무겁 아름답 귀엽 무섭 어렵 쉽 눕 굽 고맙 뜨겁 차갑 부드럽 두껍 가깝 더럽 즐겁 반갑 사납 날카롭 새롭 외롭 시끄럽 어둡 미끄럽 자랑스럽 사랑스럽 싱그럽 해롭 이롭 까다롭 돕'.split())
DI = {'걷', '듣', '싣', '깨닫'}; SI = {'짓', '낫', '붓', '잇'}; HI = {'빨갛', '노랗', '하얗', '까맣', '파랗'}
def irr(s, S): w = s.split(' ')[-1]; return w in S
def sub(s, v=None, t=None, l=None): a = dec(s[-1]); return s[:-1] + com(l or a[0], v or a[1], a[2] if t is None else t)
def opn(s):                                    # '으'가 붙는 말끝 앞의 꼴: 추우, 걸으, 사(ㄹ 탈락), 먹으
    if irr(s, BI): return sub(s, t='') + '우'
    if irr(s, DI): return sub(s, t='ㄹ') + '으'
    if irr(s, SI): return sub(s, t='') + '으'
    if irr(s, HI): return sub(s, t='')
    t = dec(s[-1])[2]
    if t == 'ㄹ': return sub(s, t='')
    return s + '으' if t else s
def ao(s):                                     # 아/어
    a, v, t = dec(s[-1])
    if s[-1] == '하' : return s[:-1] + '해'
    if irr(s, BI): return sub(s, t='') + ('와' if s.split(' ')[-1] == '돕' else '워')
    if irr(s, DI): return sub(s, t='ㄹ') + '어'
    if irr(s, SI): return sub(s, t='') + ('아' if v in 'ㅏㅗ' else '어')
    if irr(s, HI): return sub(s, v='ㅒ' if v == 'ㅑ' else 'ㅐ', t='')
    if t: return s + ('아' if v in 'ㅏㅗㅑ' else '어')
    if s[-1] == '르' and s.split(' ')[-1] not in ('따르', '치르', '들르'):
        if s.split(' ')[-1] in ('푸르', '이르'): return s + '러'
        p = s[:-1]; return sub(p, t='ㄹ') + ('라' if dec(p[-1])[1] in 'ㅏㅗ' else '러')
    if v == 'ㅡ': return sub(s, v='ㅏ' if len(s) > 1 and dec(s[-2]) and dec(s[-2])[1] in 'ㅏㅗ' else 'ㅓ')
    if v in 'ㅏㅓㅐㅔㅕ': return s
    if v == 'ㅗ': return sub(s, v='ㅘ')
    if v == 'ㅜ': return sub(s, v='ㅝ')
    if v == 'ㅣ': return sub(s, v='ㅕ')
    if v == 'ㅚ': return sub(s, v='ㅙ')
    return s + '어'
def adjx(s, k): return k == 'a' or s[-1] in '있없'
def past(s): x = ao(s); return sub(x, t='ㅆ') if not dec(x[-1])[2] else x + '었'
def f(s, k, e):
    """s 어간, k 'v' 동사 / 'a' 형용사, e 말끝"""
    ex = s[-1] in '있없'; t = dec(s[-1])[2]; o = opn(s); cut = sub(s, t='') if t == 'ㄹ' else s; A = k == 'a' or ex
    if e == '다': return s + '다' if A else (sub(cut, t='ㄴ') + '다' if not t or t == 'ㄹ' else s + '는다')
    if e == '아': return ao(s)
    if e == '는': return s + '는' if ex else cut + '는' if k == 'v' else sub(o, t='ㄴ')
    if e == '고': return s + '고'
    if e == '지': return s + '지'
    if e == '거든': return s + '거든'
    if e == '니까': return o + '니까' if s[-1] not in '있없' else s + '으니까'
    if e == '구나': return s + '구나' if A else cut + '는구나'
    if e == '대': return s + '대' if A else (sub(cut, t='ㄴ') + '대' if not t or t == 'ㄹ' else s + '는대')
    if e == '는데': return s + '는데' if ex else cut + '는데' if k == 'v' else sub(o, t='ㄴ') + '데'
    if e == '네': return cut + '네'
    if e == '었어': return past(s) + '어'
    if e == '었는데': return past(s) + '는데'
    if e == '습니다': return (sub(o, t='ㅂ') if not t or t == 'ㄹ' else s + '습') + '니다'
    if e == '아요': return ao(s) + '요'
    if e == '지않': return s + '지 않아'
    if e == '지못': return s + '지 못해'
    if e == '냐': return ao(s) + '?'
    raise KeyError(e)
if __name__ == '__main__':
    for s, k in [('살', 'v'), ('먹', 'v'), ('크', 'a'), ('빠르', 'a'), ('춥', 'a'), ('좋아하', 'v'), ('있', 'a'), ('만들', 'v'), ('둥글', 'a'), ('예쁘', 'a'), ('마시', 'v'), ('빨갛', 'a'), ('걷', 'v'), ('낳', 'v'), ('푸르', 'a'), ('되', 'v'), ('키우', 'v'), ('오', 'v'), ('하얗', 'a')]:
        print(s, [f(s, k, e) for e in '다 아 는 고 니까 구나 대 는데 네 었어 습니다 지않'.split()])
