"""학습 자료: (머리말, 질문·사실) → 티코의 문장. 낱말의 절반은 지어낸 말이라 처음 보는 낱말도 베껴 쓰는 법을 배운다."""
import random as R
from ko import *
# 머리말: D 설명 Y 맞아 N 아니야 U 모름 L 외움 S 이야기 W 글 M 비교 C 잡담
SEP = '|'
W = lambda s: s.split()
NOUN = {
 '동물': W('고래 상어 펭귄 고양이 강아지 토끼 거북이 호랑이 사자 코끼리 기린 여우 늑대 곰 판다 다람쥐 고슴도치 독수리 참새 부엉이 까마귀 앵무새 오리 닭 개구리 뱀 도마뱀 악어 문어 오징어 해파리 나비 벌 개미 거미 잠자리 말 소 돼지 양 염소 원숭이 고릴라 너구리 수달 하마 낙타 치타 햄스터 돌고래 물개 공룡 두더지'),
 '식물': W('장미 해바라기 민들레 소나무 은행나무 선인장 튤립 벚나무 대나무 이끼 고사리 연꽃 무궁화 단풍나무 라벤더 국화 버섯'),
 '광물': W('석영 자수정 황철석 형석 방해석 금 은 구리 다이아몬드 루비 사파이어 에메랄드 오팔 흑요석 공작석 남동석 전기석 토파즈 석류석 장석 운모 활석 석고 자철석 적철석 황 옥 마노 화강암 현무암'),
 '음식': W('김치 떡볶이 라면 피자 치킨 햄버거 김밥 비빔밥 사과 바나나 딸기 포도 수박 귤 초콜릿 아이스크림 빵 케이크 과자 우유 주스 떡 만두 돈가스 카레 국수 치즈 샌드위치 젤리 사탕'),
 '우주': W('태양 달 지구 화성 목성 토성 금성 수성 천왕성 해왕성 명왕성 혜성 은하 블랙홀 별 북극성 유성'),
 '물건': W('연필 지우개 책 의자 책상 컴퓨터 로봇 자전거 자동차 비행기 기차 배 시계 우산 안경 칫솔 냉장고 피아노 기타 축구공 망치 가방 모자 신발 거울 카메라 전화기 풍선 연 자석'),
 '곳': W('바다 산 숲 강 사막 동굴 하늘 들판 호수 섬 학교 도서관 병원 공원 시장 북극 남극 정글 화산 땅속 물속 집 우주 놀이터 농장'),
 '사람': W('별이 민준 서연 하늘 지우 도윤 세종대왕 이순신 선생님 우리 형 내 동생 엄마 아빠 할머니 요리사 과학자 의사 소방관 마법사 탐험가 대장장이 고블린 기사'),
 '나라': W('대한민국 프랑스 일본 중국 미국 영국 독일 이집트 브라질 인도 캐나다 호주 이탈리아 스페인 몽골 케냐'),
}
NOUN['사람'] += ['우리 형', '내 동생', '우리 반 친구']; NOUN['사람'] = [x for x in NOUN['사람'] if x not in ('우리', '형', '내', '동생')]
KIND = {'동물': W('포유류 새 물고기 곤충 파충류 양서류 동물 맹수 바다동물 애완동물'), '식물': W('꽃 나무 식물 풀 허브'), '광물': W('광물 보석 금속 돌 암석 결정'), '음식': W('음식 과일 간식 디저트 채소 음료수'), '우주': W('행성 별 천체 위성'), '물건': W('도구 기계 악기 장난감 탈것 물건 발명품'), '곳': W('장소 자연 곳'), '사람': W('사람 친구 왕 영웅 게이머 천재 개발자'), '나라': W('나라 섬나라')}
ALLN = [n for v in NOUN.values() for n in v] + [n for v in KIND.values() for n in v]
SY = [c for n in ALLN for c in n if c != ' ']
K2 = [bytes([a, b]).decode('euc-kr') for a in range(0xB0, 0xC9) for b in range(0xA1, 0xFF)]
ADJ = W('착한 멋진 작은 커다란 귀여운 빠른 조용한 비싼 희귀한 딱딱한 맛있는 달콤한 무서운 신기한 유명한 오래된 똑똑한 힘센 투명한 반짝이는 단단한')
def made():
    n = R.choice([1, 2, 2, 2, 3, 3, 3, 4, 5]); w = ''.join(R.choice(SY) if R.random() < .55 else R.choice(K2) for _ in range(n))
    if R.random() < .06: w = R.choice([w + str(R.randint(1, 99)), ''.join(R.choice('abcdefghijklmnopqrstuvwxyz') for _ in range(R.randint(2, 7))), str(R.randint(1, 3000)) + R.choice(W('개 명 도 년 살 층 번 원 미터 시간 킬로 등'))])
    return w
def noun(c=None, p=.5):
    if R.random() < p: w = made(); return w + ' ' + made() if R.random() < .1 else w
    return R.choice(NOUN[c] if c else ALLN)
def kind(c=None):
    w = made() if R.random() < .35 else R.choice(KIND[c] if c else R.choice(list(KIND.values())))
    return R.choice(ADJ) + ' ' + w if R.random() < .2 else w
# 서술어: (앞말 틀, 어간, 품사)  {n} 아무 이름씨 {p} 곳 {f} 음식 {k} 갈래
P = [('{p}에','살','v'),('{p}에서','살','v'),('{p}에','있','a'),('{p}에서','자라','v'),('{p}에서','나오','v'),('{p}에서','자','v'),('{p}에','숨','v'),('{f}를','먹','v'),('{f}를','좋아하','v'),('{n}를','좋아하','v'),('{n}를','싫어하','v'),('{n}를','먹','v'),('{n}를','만들','v'),('{n}가','있','a'),('{n}가','없','a'),('{n}가','많','a'),('{n}를','무서워하','v'),('{n}를','가지고 있','a'),
 ('{n}를','발견하','v'),('{n}를','찾','v'),('{n}를','키우','v'),('{n}를','모으','v'),('{n}를','지키','v'),('{n}를','잡','v'),('{n}와','싸우','v'),('{n}와','친하','a'),('{n}를','쓰','v'),('{n}로','만들','v'),('{n}로','이루어져 있','a'),('{n}를','도와주','v'),('{n}보다','크','a'),('{n}보다','작','a'),('{n}보다','빠르','a'),('{n}보다','무겁','a'),('{n}보다','단단하','a'),('{n}보다','비싸','a'),('{n}보다','강하','a'),
 ('','빠르','a'),('아주','빠르','a'),('','느리','a'),('','크','a'),('아주','크','a'),('','작','a'),('몸집이','크','a'),('몸집이','작','a'),('키가','크','a'),('다리가','길','a'),('목이','길','a'),('귀가','크','a'),('꼬리가','길','a'),('털이','부드럽','a'),('털이','많','a'),('이빨이','날카롭','a'),('색이','예쁘','a'),('색이','빨갛','a'),('색이','노랗','a'),('색이','파랗','a'),('색이','하얗','a'),('색이','까맣','a'),('','빨갛','a'),('','노랗','a'),('','하얗','a'),('','파랗','a'),('','까맣','a'),
 ('','귀엽','a'),('','무섭','a'),('','무겁','a'),('','가볍','a'),('','단단하','a'),('','부드럽','a'),('','뜨겁','a'),('','차갑','a'),('','춥','a'),('','덥','a'),('','맵','a'),('','달','a'),('','시','a'),('','맛있','a'),('','비싸','a'),('','예쁘','a'),('','아름답','a'),('','똑똑하','a'),('','조용하','a'),('','시끄럽','a'),('','위험하','a'),('','투명하','a'),('','둥글','a'),('','재미있','a'),('','어렵','a'),('','밝','a'),('','어둡','a'),('','희귀하','a'),('','유명하','a'),('','착하','a'),('힘이','세','a'),('냄새가','좋','a'),('눈이','좋','a'),('맛이','좋','a'),('모양이','둥글','a'),
 ('새끼를','낳','v'),('알을','낳','v'),('젖을','먹','v'),('풀을','먹','v'),('고기를','먹','v'),('물을','마시','v'),('물을','좋아하','v'),('하늘을','날','v'),('높이','날','v'),('헤엄을 잘','치','v'),('노래를 잘','하','v'),('그림을 잘','그리','v'),('요리를 잘','하','v'),('축구를 잘','하','v'),('게임을','만들','v'),('게임을','좋아하','v'),('나무를 잘','타','v'),('빨리','달리','v'),('천천히','걷','v'),('밤에','자','v'),('낮에','자','v'),('밤에','돌아다니','v'),('겨울잠을','자','v'),('날개가','있','a'),('날개가','없','a'),('줄무늬가','있','a'),('뿔이','있','a'),('독이','있','a'),('가시가','있','a'),('꼬리가','있','a'),('고리가','있','a'),('씨가','있','a'),('잎이','넓','a'),('꽃이','피','v'),('봄에','피','v'),('여름에','자라','v'),('빛을','내','v'),('빛이','나','v'),('반짝반짝','빛나','v'),('햇빛을','받','v'),('물에','뜨','v'),('물에','녹','v'),('불에','타','v'),('쉽게','깨지','v'),('잘','부러지','v'),('100도에서','끓','v'),('0도에서','얼','v'),('땅속에서','만들어지','v'),('지구를','돌','v'),('태양을','돌','v'),('태양 주위를','돌','v'),('사람을','돕','v'),('사람을','구하','v'),('전기로','움직이','v'),('소리를','내','v'),('음악을','듣','v'),('집을','짓','v'),('무리를','지어 다니','v'),('색이','변하','v'),('자기 몸을','숨기','v'),('먹이를','사냥하','v'),('매일','운동하','v'),('책을 많이','읽','v'),('학교에','가','v'),('집에','오','v'),('친구가','많','a'),('비를','막아 주','v'),('시간을','알려 주','v'),('글씨를','쓰','v'),('글씨를','지우','v')]
P += [x for x in P if x[1].split(' ')[-1] in ('살', '날', '달', '둥글', '길', '만들', '돌', '얼') or x[1] in BI] * 2
ADV = ['아주 ', '가끔 ', '매일 ', '혼자 ', '밤마다 ', '친구랑 ', '햇빛을 받아서 ', '열심히 ', '정말 ', '조금 ', '언제나 ', '여럿이 ']
def pred(raw=False):
    fr, s, k = R.choice(P)
    if '{' in fr:
        h, t = fr.split('}'); w = {'n': noun, 'p': lambda: noun('곳', .3), 'f': lambda: noun('음식', .4), 'k': kind}[h[1]]()
        w = noun(p=.3) if w[-1].isascii() and R.random() < .8 else w
        fr = {'를': eul(w), '가': i(w), '와': wa(w), '로': ro(w)}.get(t, w + t)
    fr = fr + ' ' if fr else ''; c = R.random()
    if R.random() < .08: fr = R.choice(ADV) + fr
    if raw: return (fr, s, k)
    if c < .03: return (noun() + '처럼 ', '생기', 'v', 1)
    if c < .09 and s[-1] not in '있없': return (fr, s + ('지 못하' if k == 'v' and R.random() < .6 else '지 않'), k)
    if c < .22 and k == 'v': return (fr, s, k, 1)
    return (fr, s, k)
PASTE = {'다': '다', '아': '어', '고': '고', '지': '지', '니까': '으니까', '구나': '구나', '대': '대', '는데': '는데', '거든': '거든', '네': '네', '었어': '어', '었는데': '는데', '습니다': '습니다', '아요': '어요'}
def g(p, e):
    if len(p) == 3: return p[0] + f(p[1], p[2], e)
    return p[0] + (sub(opn(p[1]), t='ㄴ') if e == '는' else past(p[1]) + PASTE[e])
def neg(p, e='아'):
    if len(p) == 4: return p[0] + p[1] + ('지 않았어' if e == '아' else R.choice(['지 않았다', '지 못했다']))
    fr, s, k = p
    if s.endswith('있'): return fr + s[:-1] + ('없어' if e == '아' else '없다')
    if s.endswith('없'): return fr + s[:-1] + ('있어' if e == '아' else '있다')
    if e == '다': return fr + s + R.choice(['지 않는다' if k == 'v' else '지 않다', '지 못한다' if k == 'v' else '지 않다'])
    return fr + f(s, k, '지않')
def told(p): return g(p, R.choice(['다', '다', '다', '아', '아', '습니다', '아요', '대']))   # 사람이 가르치는 말투
def isa(v): return R.choice([ya(v), ya(v), ya(v), j(v, '이다', '다'), v + '입니다', j(v, '이에요', '예요')])
ATTR = W('수도 이름 색 크기 무게 나이 생일 별명 굳기 온도 가격 높이 길이 모양 맛 별자리 주인 취미 꿈 특기 약점 친구 위성 인구 대장 비밀번호 무기 보물 화학식 줄무늬색 고향')
WH = {'이름': '뭐', '수도': '어디', '고향': '어디', '나이': '몇 살', '생일': '언제', '가격': '얼마', '주인': '누구', '친구': '누구', '대장': '누구'}
def factA(): e = noun(); a = R.choice(ATTR) if R.random() < .8 else made(); v = noun(p=.7); return (e, a, v)
def own(e, a): return R.choice([f'{e}의 {a}', f'{e}의 {a}', f'{e} {a}', f'{i(e)} 좋아하는 {a}'] if a in ('색', '친구', '무기', '맛') else [f'{e}의 {a}', f'{e} {a}'])
def ask(s): return R.choice([f'{i(s)} 뭐야?', f'{eun(s)} 뭐야?', f'{s} 알려줘', f'{s} 뭐야', f'{s}에 대해 알려줘', f'{i(s)} 뭔지 알아?', f'{s}?', f'{i(s)} 누구야?', f'{eun(s)} 어때?', f'{s} 설명해줘', f'{s}에 대해 말해봐', f'티코야 {i(s)} 뭐야?', f'너 {s} 알아?'])
def tail_(p=.35):
    return ' ' + R.choice(['신기하지?', '재미있지?', '나 잘 외웠지?', '배운 거 까먹지 않았어!', '더 알고 싶으면 물어봐!', '나도 직접 보고 싶어.', '멋지지 않아?', '또 물어봐!', '헤헤.', '이건 자신 있어!']) if R.random() < p else ''
def head(): return R.choice(['', '', '', '', '', '음, ', '아, 그건 알아! ', '내가 배운 바로는 ', '그건 말이야, ', '맞다, ', '알지! ', '잘 들어 봐. '])
def inp(*a): return SEP.join(a)

def D_def():
    s = noun(); k = kind(); a, b = pred(), pred(); n = R.choice([1, 1, 2, 2, 3, 3]); fs = [f'{eun(s)} {isa(k)}'] + [f'{eun(s)} {told(x)}' for x in (a, b)][:n - 1]
    h, S = head(), eun(s)
    if n == 1: o = R.choice([f'{S} {ya(k)}.', f'{S} {ya(k)}!', f'{s}? {ya(k)}!', f'{S} {j(k, "이래", "래")}.', f'{S} 바로 {ya(k)}.', f'{S} {k} 중 하나야.', f'{i(s)} 뭐냐면, {ya(k)}!', f'{S} {j(k, "이라고", "라고")} 배웠어.'])
    else:
        A = R.choice([f'{S} {g(a,"는")} {ya(k)}.', f'{S} {j(k,"인데","인데")}, {g(a,"아")}.', f'{S} {j(k,"이고","고")} {g(a,"아")}.', f'{S} {ya(k)}. {R.choice(["그리고 ","게다가 ",""])}{g(a,"아")}.', f'{s}? {g(a,"는")} {ya(k)}!', f'{g(a,"는")} {ya(k)}. 그게 바로 {ya(s)}!', f'{S} {ya(k)}. {g(a,"는데")}, 알고 있었어?'])
        o = A if n == 2 else R.choice([A + ' ' + R.choice([f'그리고 {g(b,"아")}!', f'{g(b,"기도") if 0 else g(b,"아")}.', f'또 {g(b,"아")}.', f'참, {g(b,"지")}!', f'게다가 {g(b,"대")}.']), f'{S} {g(a,"는")} {ya(k)}. {g(b,"거든")}!', f'{S} {g(a,"고")} {g(b,"는")} {ya(k)}.', f'{S} {j(k,"인데","인데")}, {g(a,"고")} {g(b,"아")}.'])
        if h and A[0:1] == s[0:1] and R.random() < .3: h = ''
    return 'D', inp(ask(s), *fs), h + o + tail_()
def D_mix():
    s = noun(); k = kind(); a, v = R.choice(ATTR), noun(p=.7); p = pred(); S = eun(s); c = R.random()
    if c < .6: return 'D', inp(ask(s), f'{S} {isa(k)}', f'{eun(s + "의 " + a)} {isa(v)}'), head() + R.choice([f'{S} {ya(k)}. {eun(a)} {ya(v)}!', f'{S} {j(k,"이고","고")}, {eun(a)} {ya(v)}.', f'{S} {j(k,"인데","인데")}, {eun(a)} {j(v,"이래","래")}.']) + tail_()
    return 'D', inp(ask(s), f'{S} {i(k)} 아니야', f'{S} {told(p)}'), head() + R.choice([f'{S} {i(k)} 아니야. {g(p,"아")}!', f'{S} {g(p,"아")}. {i(k)} 아니야!']) + tail_()
def D_why():
    s, m = noun(), kind(); p = pred(); S = eun(s); q = R.choice([f'왜 {S} {g(p,"아")}?', f'{S} 왜 {g(p,"아")}?', f'{i(s)} 왜 {g(p,"아")}?', f'{S} 왜 {g(p,"는")} 거야?', f'왜 {i(s)} {g(p,"아")}?'])
    return 'D', inp(q, f'{S} {isa(m)}', f'{eun(m)} {told(p)}'), R.choice(['', '', '그건 말이야, ', '음, ', '왜냐면 ']) + R.choice([f'{S} {m}{"이" if bat(m) else ""}라서 {g(p,"아")}.', f'{i(s)} {m}{"이" if bat(m) else ""}니까! {eun(m)} {g(p,"거든")}.', f'{eun(m)} {g(p,"는데")}, {s}도 {ya(m)}!', f'{S} {ya(m)}. {eun(m)} {g(p,"거든")}!', f'{m}{"이" if bat(m) else ""}라서 그래. {eun(m)} {g(p,"아")}!']) + tail_(.15)
def D_pred():
    s = noun(); a, b = pred(), pred(); n = R.choice([1, 1, 2]); S = eun(s); fs = [f'{S} {told(x)}' for x in (a, b)][:n]
    fr = a[0].strip(); q = R.choice([ask(s), f'{eun(s)} 어떻게 {g(("",)+a[1:],"아")}?', f'{eun(s)} 뭐 해?', f'{eun(s)} 어떤 거야?', f'{eun(s)} {R.choice(["어디에","뭘","왜","어떻게","무엇을"])} {g(("",)+a[1:],"아")}?', f'{i(s)} {R.choice(["어디서","뭘","어디에"])} {g(("",)+a[1:],"아")}?', f'누가 {g(a,"아")}?', f'뭐가 {g(a,"아")}?'])
    one = [f'{S} {g(a,"아")}.', f'{S} {g(a,"아")}!', f'{S} {g(a,"대")}.', f'{S} {g(a,"지")}!', f'{s}? {g(a,"아")}.', f'{S} {g(a,"는")} 걸로 알고 있어.']
    if q[0] in '누뭐': one = [f'{i(s)} {g(a,"아")}!', f'바로 {ya(s)}! {i(s)} {g(a,"거든")}.', f'{ya(s)}!', f'{g(a,"는")} 건 {ya(s)}.']
    o = R.choice(one) if n == 1 else R.choice([f'{S} {g(a,"고")} {g(b,"아")}.', f'{S} {g(a,"아")}. 그리고 {g(b,"아")}.', f'{S} {g(a,"는데")}, {g(b,"기도 해") if 0 else g(b,"아")}!', f'{S} {g(a,"아")}! {g(b,"대")}.'])
    return 'D', inp(q, *fs), head() + o + tail_()
def D_attr():
    e, a, v = factA(); x = own(e, a) ; F = f'{eun(x)} {isa(v)}'; w = WH.get(a, '뭐'); w = w if R.random() < .7 else '뭐'
    q = R.choice([f'{eun(x)} {w}야?', f'{i(x)} {w}야?', f'{x} 알려줘', f'{x} {w}야', f'{eun(x)}?', f'{e} {eun(a)} {w}야?', f'티코야 {x} 알아?']).replace('몇 살야', '몇 살이야')
    if R.random() < .2: q = R.choice([f'{eun(v)} 누구의 {ya(a)}?', f'{eun(v)} 뭐야?', f'{i(v)} 뭐야?']); o = R.choice([f'{eun(v)} {e}의 {ya(a)}.', f'{ya(e+"의 "+a)}!', f'{i(v)} 바로 {e}의 {ya(a)}!'])
    else: o = R.choice([f'{ya(v)}!', f'{eun(x)} {ya(v)}.', f'{eun(x)} {ya(v)}!', f'바로 {ya(v)}!', f'{ya(v)}. {e}의 {i(a)} {v}{"이" if bat(v) else ""}거든.', f'{e}의 {eun(a)} {j(v,"이래","래")}.', f'{eun(a)} {ya(v)}!', f'{e}? {eun(a)} {ya(v)}.', f'{eun(x)} {j(v,"이라고","라고")} 배웠어.'])
    return 'D', inp(q, F), head() + o + tail_(.25)
def yq(s, p=None, k=None): return R.choice([f'{eun(s)} {ya(k)}?', f'{s} {ya(k)}?', f'{i(s)} {ya(k)}?', f'{eun(s)} {k} 맞아?'] if k else [f'{eun(s)} {g(p,"아")}?', f'{s} {g(p,"아")}?', f'{i(s)} {g(p,"아")}?', f'{eun(s)} {g(p,"지")}?'])
YES = ['응! ', '응, ', '맞아! ', '응응! ', '그럼! ', '맞아, ', '당연하지! ']
NO = ['아니, ', '아니야. ', '아닐걸? ', '아니! ', '그건 아니야. ']
def Y():
    s = noun(); m = kind(); c = R.random(); y = R.choice(YES); S = eun(s)
    if c < .25: p = pred(); return 'Y', inp(yq(s, p), f'{S} {told(p)}'), y + R.choice([f'{S} {g(p,"아")}.', f'{g(p,"아")}!', f'{S} {g(p,"지")}!', f'{S} {g(p,"대")}.', f'{g(p,"는")} 거 맞아.']) + tail_(.2)
    if c < .4: return 'Y', inp(yq(s, k=m), f'{S} {isa(m)}'), y + R.choice([f'{S} {ya(m)}.', f'{ya(m)}!', f'{S} {m} 맞아.', f'{S} {j(m,"이라고","라고")} 배웠어.']) + tail_(.2)
    if c < .72: p = pred(); return 'Y', inp(yq(s, p), f'{S} {isa(m)}', f'{eun(m)} {told(p)}'), y + R.choice([f'{S} {m}{"이" if bat(m) else ""}니까 {g(p,"아")}.', f'{S} {ya(m)}. {eun(m)} {g(p,"거든")}!', f'{eun(m)} {g(p,"는데")}, {i(s)} 바로 {ya(m)}!', f'{S} {j(m,"이고","고")}, {eun(m)} {g(p,"아")}. 그러니까 {s}도 {g(p,"아")}!', f'{i(s)} {m}{"이" if bat(m) else ""}라서 {g(p,"아")}.']) + tail_(.15)
    k = kind(); return 'Y', inp(yq(s, k=k), f'{S} {isa(m)}', f'{eun(m)} {isa(k)}'), y + R.choice([f'{S} {j(m,"이고","고")}, {eun(m)} {ya(k)}. 그러니까 {s}도 {ya(k)}!', f'{S} {m}{"이" if bat(m) else ""}니까 {ya(k)}.', f'{eun(m)} {k}{"이" if bat(k) else ""}거든. {s}도 {ya(m)}!', f'{i(s)} {m}{"이" if bat(m) else ""}라서 {k}도 맞아.']) + tail_(.15)
def N():
    s = noun(); S = eun(s); n = R.choice(NO); c = R.random()
    if c < .45: k = kind(); return 'N', inp(yq(s, k=k), f'{S} {i(k)} {R.choice(["아니야","아니다","아닙니다"])}'), n + R.choice([f'{S} {i(k)} 아니야.', f'{i(k)} 아니야!', f'{S} {i(k)} 아니라고 배웠어.', f'{S} {k}처럼 보여도 {i(k)} 아니야.']) + tail_(.15)
    p = pred(True); fr = p[0]; q = R.choice([yq(s, p), f'{eun(s)} {fr}{opn(p[1]) if p[2]=="v" and not p[1][-1] in "있없" else ""}'.strip()]) ; q = yq(s, p)
    if p[2] == 'v' and R.random() < .4:
        o_ = opn(p[1]); cn = (sub(o_, t='ㄹ') if o_[-1] != '없' else o_) if o_[-1] not in '있없' else p[1] + '을'; q = f'{eun(s)} {fr}{cn} 수 있어?'; return 'N', inp(q, f'{S} {fr}{p[1]}지 못한다'), n + R.choice([f'{S} {fr}{p[1]}지 못해.', f'{S} {fr}{cn} 수 없어.', f'{fr}{p[1]}지 못해!'])
    return 'N', inp(q, f'{S} {neg(p,"다")}'), n + R.choice([f'{S} {neg(p)}.', f'{neg(p)}!', f'{S} {neg(p)}. 그렇게 배웠어.']) + tail_(.15)
def U():
    s = noun(); q = R.choice([ask(s)] * 3 + [yq(s, pred()), yq(s, k=kind()), f'{s}의 {eun(R.choice(ATTR))} 뭐야?', f'{eun(s)} 왜 그래?']); S = eun(s)
    if R.random() < .7: return 'U', inp(q, s), R.choice([f'{S} 아직 안 배웠어. 가르쳐 줄래?', f'{s}? 처음 들어 봐! 그게 뭐야?', f'음, {S} 아직 모르겠어. 알려 줘!', f'으, {s}... 머리를 굴려 봐도 모르겠어. 뭔데?', f'{s}에 대해선 아직 배운 게 없어. 네가 알려 줘!', f'{i(s)} 뭔지 궁금해! 가르쳐 줘.', f'앗, 그건 몰라. {i(s)} 뭐야?', f'{S} 처음 듣는 말이야. 설명해 줄래?', f'미안, {S} 아직 몰라. 알려 주면 꼭 외울게!'])
    p = pred(); return 'U', inp(q, s, f'{S} {told(p)}'), R.choice([f'그건 아직 안 배웠어. {i(s)} {g(p,"는")} 건 아는데!', f'음, 거기까진 몰라. {S} {g(p,"는")} 것만 배웠어.', f'그건 모르겠어. {S} {g(p,"아")}. 여기까지만 알아!', f'{S} {g(p,"는데")}, 그건 아직 못 배웠어. 알려 줄래?'])
def Lr():
    c = R.random(); w = R.choice(['외웠어!', '기억할게!', '잘 외워 둘게.', '머리에 쏙 넣었어!', '알려 줘서 고마워!', '하나 더 똑똑해졌다!', '잊지 않을게.', '메모했어!'])
    pre = R.choice(['오, ', '와, ', '아하, ', '헉, ', '그렇구나! ', '', '', '오호, ', '우와! '])
    if c < .3: s, p = noun(), pred(); F = f'{eun(s)} {told(p)}'; return 'L', F, pre + R.choice([f'{eun(s)} {g(p,"구나")}! {w}', f'{i(s)} {g(p,"는")} 거구나. {w}', f'{s}, {g(p,"아")}. {w}', f'{i(s)} {g(p,"대")}! {w}', f'{i(s)} {g(p,"네")}? {w}'])
    if c < .37: s, k = noun(), kind(); return 'L', f'{eun(s)} {i(k)} {R.choice(["아니야","아니다","아닙니다"])}', pre + R.choice([f'{eun(s)} {i(k)} 아니구나! {w}', f'{i(s)} {i(k)} 아니라니! {w}', f'{s}, {i(k)} 아니야. {w}'])
    if c < .57: s, k = noun(), kind(); F = f'{eun(s)} {isa(k)}'; return 'L', F, pre + R.choice([f'{eun(s)} {j(k,"이구나","구나")}! {w}', f'{i(s)} {k}{"이" if bat(k) else ""}라니! {w}', f'{s}, {ya(k)}. {w}', f'{i(s)} {j(k,"이었구나","였구나")}. {w}'])
    if c < .75: s, k, x = noun(), kind(), kind(); return 'L', inp(f'{eun(s)} {isa(k)}', f'{eun(s)} {ya(x)}'), pre + R.choice([f'{eun(s)} {j(k,"이구나","구나")}! 그럼 {s}도 {k}{"이" if bat(k) else ""}니까 {ya(x)}!', f'{eun(s)} {j(k,"이구나","구나")}! 그럼 {ya(x)}? {w}', f'{i(s)} {k}{"이" if bat(k) else ""}면 {x}{"이" if bat(x) else ""}기도 하네! {w}', f'{eun(s)} {ya(k)}. 그러면 {s}도 {j(x,"이겠네","겠네")}! {w}'])
    e, a, v = factA(); x = own(e, a); return 'L', f'{eun(x)} {isa(v)}', pre + R.choice([f'{eun(x)} {j(v,"이구나","구나")}! {w}', f'{e}의 {i(a)} {j(v,"이구나","구나")}. {w}', f'{x}, {ya(v)}! {w}', f'{i(x)} {v}{"이" if bat(v) else ""}라니! {w}'])
def facts(s, n):
    ps, ks, seen = [], None, set()
    while len(ps) < n:
        p = pred()
        if p[1] not in seen: seen.add(p[1]); ps.append(p)
    return ps
def Wr():
    s = noun(); k = kind(); ps = facts(s, R.choice([1, 2, 3])); S = eun(s); isk = R.random() < .75
    fs = ([f'{S} {isa(k)}'] if isk else []) + [f'{S} {told(p)}' for p in ps]
    q = R.choice([f'{s}에 대해 글 써줘', f'{s} 자세히 알려줘', f'{s}에 대해 다 말해줘', f'{s} 소개해줘', f'{s} 설명문 써줘', f'{s}에 대해 길게 말해줘'])
    o = R.choice([f'{s}에 대해 알려 줄게! ', f'{s} 이야기를 해 볼게. ', f'오늘의 주인공은 {ya(s)}! ', f'{s}, 내가 아는 걸 다 말해 줄게. ', ''])
    at = R.random() < .4
    if at: a, v = R.choice(ATTR), noun(p=.7); fs.append(f'{eun(s + "의 " + a)} {isa(v)}')
    if isk: o += R.choice([f'{S} {ya(k)}. ', f'{S} {g(ps[0],"는")} {ya(k)}. '])
    st = 1 if isk and g(ps[0], '는') in o else 0; con = ['그리고 ', '게다가 ', '또 ', '참, ', '놀랍게도 ', '']; R.shuffle(con)
    for t, p in enumerate(ps[st:]): o += (S + ' ' if t == 0 and not isk else con[t]) + g(p, R.choice(['아', '아', '지', '대'])) + R.choice(['. ', '! '])
    if at: o += R.choice(['그리고 ', '', '참, ']) + R.choice([f'{eun(a)} {ya(v)}! ', f'{s}의 {eun(a)} {ya(v)}. ', f'{eun(a)} {j(v, "이래", "래")}. '])
    return 'W', inp(q, *fs), o + R.choice(['어때, 재미있지?', f'{eun(s)} 정말 신기해!', '여기까지가 내가 배운 거야.', f'더 알려 주면 {s} 박사가 될 거야!', '다음엔 네가 더 알려 줘!'])
def S():
    s = noun(); ps = facts(s, R.choice([1, 2, 2])); S_ = eun(s); two = R.random() < .4; b = noun(); bp = pred(); pl = noun('곳', .2)
    fs = [f'{S_} {told(p)}' for p in ps] + ([f'{eun(b)} {told(bp)}'] if two else [])
    q = R.choice([f'{s} 이야기 지어줘', f'{s} 이야기 해줘', '이야기 해줘', '재미있는 이야기 들려줘', f'{i(s)} 나오는 이야기 만들어줘', '옛날이야기 해줘', '동화 지어줘'])
    o = R.choice([f'옛날 옛날에 {i(s)} 있었어. ', f'어느 날, {i(s)} 길을 떠났어. ', f'깊은 숲속에 {i(s)} 살았어. ', f'아주 먼 곳에 {i(s)} 있었대. '])
    o += R.choice([f'이 {eun(s)} {g(ps[0],"었어")}. ', f'그 {eun(s)} {g(ps[0],"었는데")}, 친구들이 모두 부러워했어. ', f'{eun(s)} {g(ps[0],"는")} 걸로 유명했지. '])
    if len(ps) > 1: o += R.choice([f'게다가 {g(ps[1],"었어")}! ', f'그리고 {g(ps[1],"었어")}. '])
    if two: o += R.choice([f'그러다 {eul(b)} 만났어. {eun(b)} {g(bp,"었어")}. 둘은 금방 친구가 됐지. ', f'그때 {i(b)} 나타났어! {eun(b)} {g(bp,"었는데")}, {rang(s)} 함께 모험을 떠났어. '])
    else: o += R.choice([f'그런데 갑자기 비가 왔어. {eun(s)} 큰 나무 밑에서 노래를 불렀지. ', f'어느 밤, 별똥별을 보고 소원을 빌었어. ', f'{eun(s)} 반짝이는 보물을 찾아 떠났어. ', '그러다 길을 잃었지만, 울지 않고 씩씩하게 걸었어. '])
    return 'S', inp(q, *fs), o + R.choice(['그리고 모두 행복하게 살았대. 끝!', '그날 밤은 정말 즐거웠대. 끝!', '그 뒤로 매일 함께 놀았대. 끝!', '지금도 거기 살고 있을지 몰라! 끝!', '다음 이야기는 네가 지어 줘!'])
def M():
    a, b = noun(), noun(); c = R.random(); q = R.choice([f'{rang(a)} {b} 비교해줘', f'{wa(a)} {i(b)} 뭐가 달라?', f'{rang(a)} {eun(b)} 뭐가 달라?', f'{wa(a)} {b}의 차이가 뭐야?', f'{rang(a)} {b} 차이 알려줘'])
    x, y = pred(), pred()
    if c < .45: k, m = kind(), kind(); return 'M', inp(q, f'{eun(a)} {isa(k)}', f'{eun(b)} {isa(m)}'), R.choice([f'{eun(a)} {k}인데, {eun(b)} {ya(m)}!', f'{eun(a)} {ya(k)}. 하지만 {eun(b)} {ya(m)}.', f'{a} 쪽은 {j(k,"이고","고")}, {b} 쪽은 {ya(m)}.']) + tail_(.2)
    return 'M', inp(q, f'{eun(a)} {told(x)}', f'{eun(b)} {told(y)}'), R.choice([f'{eun(a)} {g(x,"는데")}, {eun(b)} {g(y,"아")}.', f'{eun(a)} {g(x,"고")}, {eun(b)} {g(y,"아")}.', f'{eun(a)} {g(x,"아")}. 반대로 {eun(b)} {g(y,"아")}!']) + tail_(.2)
from chat import CHAT
def fill(t, m):
    for k, v in m.items(): t = t.replace('{' + k + '}', v).replace('{' + k + '은}', eun(v)).replace('{' + k + '이}', i(v)).replace('{' + k + '을}', eul(v)).replace('{' + k + '야}', ya(v)).replace('{' + k + '랑}', rang(v)).replace('{' + k + '구나}', j(v, '이구나', '구나'))
    return t
from scene import E, FU, BODY, GOOD, BAD, HAPPY, SAD
BI |= {'아쉽'}
FAM = W('엄마 아빠 동생 친구 누나 언니 할머니 할아버지 선생님 짝꿍 사촌'); WHEN = ['', '', '', '오늘 ', '어제 ', '나 ', '나 오늘 ', '아까 ', '방금 ', '나 어제 ', '주말에 ', '있잖아, ', '근데 ']
def pf(p, s): return p[0] + past(p[1]) + s
def rl(p): o = opn(p[1]); return p[0] + (sub(o, t='ㄹ') if not dec(o[-1])[2] else o)       # 갈, 먹을
def sc_(fact=False):
    gr = R.choice(list(E)); a, s, k = R.choice(E[gr]); c = R.random(); nm = None
    if R.random() < .12 and not fact:            # 처음 보는 동사: 아는 척하지 않고 되짚기만
        gr = '모름'; s = ''.join(R.choice(SY) for _ in range(R.choice([1, 2]))) + R.choice(['하', '하', '리', '지', '기', '치', '먹', '내']); k = 'v'; a = R.choice(['{n}를', '{n}가', '{n}에', ''])
    if '{' in a:
        h, t = a.split('}'); ty = h[h.index('{') + 1]; pre = h[:h.index('{')]
        nm = noun(p=.4) if ty == 'n' else noun('음식', .3) if ty == 'f' else noun('곳', .3) if ty == 'p' else R.choice(BODY) if ty == 'b' else R.choice(FAM + NOUN['사람'])
        if ty == 'n' and R.random() < .12: nm = made() + ' ' + made()
        js = {'를': eul, '가': i, '랑': rang}; full = pre + (js[t](nm) if t in js else nm + t); bare_ = pre + nm + (t if t not in js or t == '랑' else '')
        if t == '랑': bare_ = full
        if t == '에' and gr == '감': bare_ = pre + nm
    elif a in ('모기에', '치과에', '병원에', '놀이공원에', '학교에', '노래방에', '감기에', '벌에', '학원에'): full = a; bare_ = a[:-1]
    else: full = a; bare_ = a[:-1] if a and a[-1] in '를을이가' and not a.endswith('이') and len(a) > 1 else a
    P0 = (full + ' ' if full else '', s, k); U0 = ((full if R.random() < .5 else bare_) + ' ' if full else '', s, k)
    own_ = R.choice(['', '', '', '', '', '내 ', '우리 집 ', '우리 ']) if nm and a.startswith('{n}') else ''
    U0 = (own_ + U0[0],) + U0[1:]; w = R.choice(WHEN); good, bad = gr in GOOD, gr in BAD
    A = k == 'a'; fu = FU[gr]; ho = '' if gr == '모름' else R.choice(['', '', '우와, ', '오, ']) if not bad else R.choice(['', '', '앗, ', '저런, '])
    x_ = R.random()
    if x_ < .13 and full and gr != '모름':       # ~해서 신나 / ~해서 슬퍼
        hp = R.random() < .5 if gr not in BAD and gr != '끝남' else False; fs, fk = R.choice(HAPPY if hp else SAD); why = R.choice(['', '', '안 ']) if gr not in BAD and not hp else ''
        u = R.choice(['', '', '오늘 ', '나 ']) + U0[0] + why + ao(s) + '서 ' + f(fs, fk, R.choice(['아', '아', '다', '네'])) ; ew = P0[0] + why + ao(s) + '서 '; ec = [ho_ + ew + f(fs, fk, '구나') + ('!' if hp else '.') for ho_ in (['', '우와, '] if hp else ['', '저런, '])] + [ew + f(fs, fk, '아') + '?']; fu = FU['좋음'][:3] if hp else ['그럴 수 있지.', '마음이 안 좋았겠다.', '지금은 괜찮아?', '더 얘기해 줘!']
    elif x_ < .2 and k == 'v' and gr != '모름':  # ~한 것 같아 / ~한대
        if R.random() < .5: q_ = sub(opn(s), t='ㄴ') + ' 것 같'; u = w + U0[0] + q_ + R.choice(['아', '다', '은데']); ec = [ho + P0[0] + q_ + '아?', P0[0] + q_ + '구나.' if bad else P0[0] + q_ + '구나!']
        else: u = R.choice(['', '내일 ', '이따 ', '나 ']) + U0[0] + f(s, k, '대'); ec = [ho + P0[0] + f(s, k, '대') + '?', P0[0] + f(s, k, '구나') + ('.' if bad else '!')]; fu = fu if bad or gr == '끝남' else ['기대되겠다!', '정말 잘됐다!', '언제 그런대?', '누가 그랬어?']
    elif c < .5 or A and c < .6: u = w + pf(U0, R.choice(['어', '어', '어', '다', '음', '지', '는데'])) if not (len(past(s)) and False) else ''; ec = [ho + pf(P0, '구나') + ('.' if bad else '!'), ho + pf(P0, '어') + '?', pf(P0, '구나') + ('.' if bad else '!')]
    elif A: u = w + g(U0, R.choice(['아', '아', '다', '네'])); ec = [ho + g(P0, '구나') + ('.' if bad else '!'), g(P0, '구나') + ('.' if bad else '!'), ho + g(P0, '아') + '?']; fu = [x for x in fu if not any(z in x for z in ('었어?', '했어?', '했네'))] or FU['모름'][:2]
    elif c < .62: u = R.choice(['', '나 ', '지금 ', '요즘 ', '나 지금 ']) + U0[0] + s + R.choice(['고 있어', '고 있어', '고 있는 중']) if R.random() < .6 else R.choice(['', '지금 ']) + g(U0, '는') + R.choice([' 중이야', ' 중']); ec = [P0[0] + s + '고 있구나!', P0[0] + s + '고 있어?']; fu = FU['중'] if not bad else fu
    elif c < .74 and not bad: u = R.choice(['', '나 ', '나도 ']) + U0[0] + s + R.choice(['고 싶어', '고 싶다', '고 싶은데']); ec = [P0[0] + s + '고 싶구나!', P0[0] + s + '고 싶어?']; fu = FU['바람']
    elif c < .82 and not bad and gr not in ('이김', '칭찬', '얻음'): u = R.choice(['', '나 ', '아 ']) + U0[0] + s + R.choice(['기 싫어', '기 싫다', '기 귀찮아']); ec = [P0[0] + s + '기 싫구나.', P0[0] + s + '기 싫어?']; fu = FU['싫음']
    elif c < .92 and not bad: u = R.choice(['', '내일 ', '이따 ', '나 내일 ', '주말에 ']) + rl(U0) + R.choice([' 거야', ' 거야', ' 거다', '래']); ec = [rl(P0) + ' 거구나!', rl(P0) + ' 거야?']; fu = FU['앞날']
    elif bad and c > .8: u = R.choice(['', '오늘 ', '지금 ', '자꾸 ', '계속 ']) + g(U0, R.choice(['아', '아', '네', '다'])); ec = [ho + g(P0, '구나') + '.', g(P0, '구나') + '.', ho + g(P0, '아') + '?']; fu = [x for x in fu if not any(z in x for z in ('었어?', '했어?', '놀랐지'))] or fu
    elif bad: u = w + pf(U0, '어'); ec = [ho + pf(P0, '구나') + '.', ho + pf(P0, '어') + '?']
    else:
        ng = R.choice(['안 ', '안 ', '못 ']); u = w + U0[0] + ng + past(s) + '어'; ec = [P0[0] + ng + past(s) + '구나.', P0[0] + ng + past(s) + '어?']; fu = FU['안함']
        if ng == '못 ': fu = fu[:3] + fu[4:]
    if full and R.random() < .1 and u.count(U0[0]) == 1 and U0[0]: u = u.replace(U0[0], U0[0] + R.choice(['너무 ', '진짜 ', '정말 ', '또 ', '좀 ']))
    u = u.replace('해 주', '해주').replace('해 줬', '해줬') if R.random() < .5 else u
    e = R.choice(ec); z = R.choice(fu); q = R.random()
    r = e + ' ' + z if q < .72 else e + ' ' + z + ' ' + R.choice(['더 얘기해 줘!', '나한테도 들려줘!']) if q < .8 and '얘기' not in z and '들려' not in z else z if q < .9 and gr != '모름' else e
    if fact: 
        s2, p = nm, pred(); r = e + ' ' + R.choice([f'참, {eun(s2)} {g(p,"아")}!', f'{eun(s2)} {g(p,"는")} 거 알아?', f'{eun(s2)} {g(p,"대")}!', f'나도 배웠어! {eun(s2)} {g(p,"아")}.']) if s2 else r
        if s2: return inp(u, f'{eun(s2)} {told(p)}'), r
        return None
    return u, r
def C():
    if R.random() < .12:
        x = None
        while not x: x = sc_(True)
        return 'C', x[0], x[1]
    if R.random() < .62: u, r = sc_()
    else:
        us, rs = R.choice(CHAT); m = {'n': (made() + ' ' + made() if R.random() < .12 else noun(p=.45)), 'f': noun('음식', .15), 'p': noun('곳', .3), 'a': R.choice(FAM + NOUN['사람'])}; u, r = fill(R.choice(us), m), fill(R.choice(rs), m)
        if R.random() < .2: u = R.choice(['오늘 ', '나 ', '아 ', '야 ', '근데 ', '진짜 ', '너무 ']) + u if len(u) < 9 and '?' not in u else u
    if R.random() < .3: u = R.choice(['', '티코야 ']) + u + R.choice(['!', '~', 'ㅋㅋ', '...', 'ㅎㅎ', 'ㅠㅠ', '.', '', ' 티코야'])
    return 'C', u, r
FN = [(D_def, 20), (D_pred, 14), (D_attr, 13), (D_mix, 5), (D_why, 7), (Y, 15), (N, 9), (U, 8), (Lr, 13), (Wr, 9), (S, 11), (M, 6), (C, 78)]
def sample():
    while 1:
        m, x, y = R.choices([a for a, _ in FN], [b for _, b in FN])[0]()
        if R.random() < .15: x = x.replace('?', '')
        if len(x) <= 150 and len(y) <= 120: return m, x, ' '.join(y.split())
if __name__ == '__main__':
    R.seed(4)
    for _ in range(3): 
        for a, _w in FN: print(*a(), sep='  ⇒  ')
