"""海路网重排：先近后远、不凑远线（2026-11-17 主人令）。

主人原话：「同意优先连接近的，如果不能满就算了。」「好的，请执行。」
口径见 docs/02-design/港口与海路的规则.md §三.2a。

跑法（输入由 tsx 导出，输出写临时文件，不直接覆盖仓库）：
  npx tsx --import ./tools/sim-preload.mjs tools/export-sea-inputs.mts <tmp>/sea_inputs.json
  py tools/rebuild-sea-network-near-first-2026-11-17.py <tmp>/sea_inputs.json <tmp>/VectorSeaRouteData.ts <tmp>/report.json

步骤：
  1. 硬保留：知名商路（TourRoutes）海路跳段、史实航线台账里点名的航线。
  2. 近线：航程 ≤ NEAR_KM、航程/直线 ≤ MAX_RATIO、中途不跳过更近的港口；从近到远依次加，到分级上限为止。
  3. 史实长线：现有查过年份（不是默认 -3000）的长线，近线网要绕 ≥ LONG_DETOUR 倍才留。
  4. 补下限：不到分级下限的港口按近到远补最近的港。
  5. 补连通：仍断开的海区，用现有线里最短的一条接上；没有就生成最短的一条。
"""
import sys, json, math, heapq
sys.path.insert(0, 'C:/MAPWARSJ/tools')
import sea_route_core as core

INP, OUT_TS, REPORT = sys.argv[1], sys.argv[2], sys.argv[3]
NEAR_KM = 400.0
MAX_RATIO = 2.0         # 沿岸航行海岸本来就弯，1.5–2 倍常见；只挡绕整个半岛的（安菲波利斯—奥林索斯 4 倍）
SKIP_SLACK = 1.1          # A—C—B 不长于 A—B 的 1.1 倍 → A—B 跳过了中间港 C
LONG_DETOUR = 1.3
LAND_LIMIT = 40.0         # 新生成线允许的穿陆公里（掩膜误差、河口港）
CUTOFF = 40000.0       # 太平洋孤岛（复活节岛、大溪地）也要找得到邻港
CAP = {'big_city': (6, 9), 'medium_city': (3, 6), 'small_city': (2, 6), 'pass': (2, 6), 'stockade': (2, 4)}

# 史实航线台账（docs/02-design/海路网-单一口径-2026-10-24.md 第三节 ＋ 必保普通线）：按据点名配对
HISTORIC = [
    ('阿卡普尔科', '阿加尼亚'), ('阿加尼亚', '马尼拉'), ('阿加尼亚', '帕拉帕格'), ('特尔德', '哈瓦那'),
    ('里斯本', '里贝拉'), ('里贝拉', '萨尔瓦多'), ('海牙', '新阿姆斯特丹'), ('阿姆斯特丹', '新阿姆斯特丹'),
    ('巴拿马', '利马'), ('利马', '阿卡普尔科'), ('卡塔赫纳', '哈瓦那'), ('里斯本', '安格拉'), ('安格拉', '里斯本'),
    ('阿努拉德', '马六甲'), ('巴士拉', '卡拉奇'), ('吉达', '塞拉'), ('麦加', '塞拉'), ('麦加', '贝雷尼斯'), ('吉达', '贝雷尼斯'),
    ('加的斯', '安格拉'), ('君士坦丁堡', '瓦尔纳'), ('君士坦丁堡', '特拉布宗'), ('贝雷尼斯', '塞拉'),
    ('普里', '阿努拉德'), ('韦拉克鲁斯', '卡塔赫纳'), ('圣维森特', '圣胡利安港'), ('瓜纳巴拉', '圣胡利安港'),
    ('圣胡利安港', '利马'), ('特林', '白主'), ('大城', '马六甲'), ('马杜赖', '普里'),
    ('雅典', '干地亚要塞'), ('干地亚要塞', '亚历山大'),
]

# 🔴 [2026-11-17 主人「规则第一是符合历史；远洋孤岛的线长不重要，重要的是符合历史；下限 2 条，不能只有 1 条」]
# 补下限按「最近」补出来的远洋线逐条过史实：没有史实往来的判否，换成史上真有的航线（按据点名配对）。
HISTORIC_NO = {
    frozenset(('南马都尔', '镰仓')),          # 波纳佩与日本前近代无往来
    frozenset(('复活节岛', '康塞普西翁')),    # 智利吞并复活节岛自瓦尔帕莱索出发（1888），留瓦尔帕莱索
    frozenset(('基尔瓦', '毛里求斯')),        # 毛里求斯 1598 年前无人居住，与斯瓦希里海岸无往来
    frozenset(('埃尔米纳', '特尔德')),        # 米纳商站直航里斯本，不经加那利
    frozenset(('新阿姆斯特丹', '哈瓦那')),    # 荷兰只在哈瓦那外海劫宝藏船队（1628），不是航线
    frozenset(('圣奥古斯丁', '新阿姆斯特丹')),  # 西属佛罗里达靠哈瓦那补给，与新阿姆斯特丹无航线
}
HISTORIC_ADD = [
    ('南马都尔', '马尼拉', '1886 年西班牙自马尼拉出兵占领波纳佩（西属加罗林群岛）'),
    ('开普敦', '毛里求斯', '1638 年起荷兰东印度公司经营毛里求斯，补给自开普与巴达维亚'),
    ('里斯本', '埃尔米纳', '1482 年起葡萄牙圣若热·达米纳商站，米纳船队直航里斯本（米纳商馆）'),
    ('新阿姆斯特丹', '奥林达', '1630–1654 年荷属巴西（伯南布哥），荷兰西印度公司大西洋航线'),
    ('新阿姆斯特丹', '埃尔米纳', '荷兰西印度公司 1637 年夺米纳，自几内亚湾运人到新阿姆斯特丹'),
]

D = json.load(open(INP, encoding='utf-8'))
ports = {p['id']: p for p in D['ports']}
name2ids = {}
for p in ports.values():
    name2ids.setdefault(p['name'], []).append(p['id'])
land_pairs = {frozenset(x) for x in D['land']}
old = {}
for e in D['sea']:
    old[frozenset((e['startConnection'], e['endConnection']))] = e
cur_geo = {frozenset((e['startConnection'], e['endConnection'])): e for e in D.get('curSea', [])}
g = core.SeaGraph()
lo = lambda p: CAP[ports[p]['type']][0]
hi = lambda p: CAP[ports[p]['type']][1]
hav = lambda a, b: core.haversine(ports[a]['lat'], ports[a]['lng'], ports[b]['lat'], ports[b]['lng'])

# ── 逐港全图最短水路（真实公里） ──
links = {p: g.port_links(ports[p]['lat'], ports[p]['lng']) for p in ports}
sea_km = {}
for p in ports:
    dist, real, seen, pq = {}, {}, set(), []
    for i, (w, r) in links[p].items():
        dist[i] = w; real[i] = r
        heapq.heappush(pq, (w, i))
    while pq:
        d, u = heapq.heappop(pq)
        if u in seen:
            continue
        seen.add(u)
        if real[u] > CUTOFF:
            continue
        for v, w, r in g.adj[u]:
            nd = d + w
            if nd < dist.get(v, math.inf):
                dist[v] = nd; real[v] = real[u] + r
                heapq.heappush(pq, (nd, v))
    row = {}
    for q in ports:
        if q == p:
            continue
        best, bestr = math.inf, 0.0
        for i, (w, r) in links[q].items():
            if i in dist and dist[i] + w < best:
                best, bestr = dist[i] + w, real[i] + r
        if bestr and bestr <= CUTOFF:
            row[q] = bestr
    sea_km[p] = row
km = lambda a, b: min(sea_km[a].get(b, math.inf), sea_km[b].get(a, math.inf))
graph_km = {p: dict(r) for p, r in sea_km.items()}   # 只走真实水路的航程（海图已删运河）；下面的旧线覆盖不改它
PORT_EXIT_KM = 80.0     # 与规则 §二.2 感潮河口大港特许 ≤ 80km 一致


def mid_land_km(c):
    """穿陆公里：两端出城那段连续陆地 ≤ PORT_EXIT_KM 免算（河港/感潮港自己出海，如占卑、巨港、伦敦），
    见水之后再压上的陆地、中间每一段的陆地照算（core.route_land_km 只免 25km，会把河港近线全部误杀）"""
    if len(c) < 2:
        return 0.0

    def exit_part(city, node):
        first, later = core.link_land_km(city, node)
        return max(0.0, first - PORT_EXIT_KM) + later

    if len(c) == 2:
        return exit_part(c[0], c[1])
    tot = exit_part(c[0], c[1]) + exit_part(c[-1], c[-2])
    for i in range(1, len(c) - 2):
        tot += core.land_km(c[i], c[i + 1])
    return tot


# 近处的港口对按「拉直后」的真实航线计（与最终生成航线同一函数 g.route）：
# 逐港最短路用的是未拉直的海图折线，群岛一带海图粗，会把 89km 的伊卡里亚—纳克索斯算成数百公里而误杀
route_cache = {}
for a_ in ports:
    for b_ in ports:
        if a_ < b_ and hav(a_, b_) <= NEAR_KM and km(a_, b_) <= 3 * NEAR_KM:
            c_, k_ = g.route(ports[a_]['lat'], ports[a_]['lng'], ports[b_]['lat'], ports[b_]['lng'])
            if c_:
                route_cache[frozenset((a_, b_))] = (c_, a_)   # 折线按 a_→b_ 方向
                if k_ < km(a_, b_) and mid_land_km(c_) <= LAND_LIMIT:
                    sea_km[a_][b_] = k_; sea_km[b_][a_] = k_
print(f'近处港口对拉直重算 {len(route_cache)} 对')
# 旧线有实测折线的，取两者短的（海图在半岛、窄水道处会绕远，如雅典—卡里斯托斯）
for k_, e_ in old.items():
    a_, b_ = e_['startConnection'], e_['endConnection']
    if a_ in ports and b_ in ports:
        ok_ = core.path_km(e_['coords'])
        if ok_ < km(a_, b_):
            sea_km[a_][b_] = ok_; sea_km[b_][a_] = ok_
print(f'港口 {len(ports)}，逐港水路算完')

adj = {p: set() for p in ports}
edges = {}   # frozenset -> dict


def coords_for(a, b):
    e = old.get(frozenset((a, b)))
    cg = cur_geo.get(frozenset((a, b)))
    if cg:   # 当前文件已有这对港口：沿用其折线（保住手工修复），属性仍取基线 e
        c = cg['coords'] if cg['startConnection'] == a else list(reversed(cg['coords']))
        c = core.straighten(c)
        return c, core.path_km(c), core.route_land_km(c), e
    if e:
        c = e['coords'] if e['startConnection'] == a else list(reversed(e['coords']))
        c = core.straighten(c)
        return c, core.path_km(c), core.route_land_km(c), e
    hit = route_cache.get(frozenset((a, b)))
    if hit:
        c = hit[0] if hit[1] == a else list(reversed(hit[0]))
        return c, core.path_km(c), core.route_land_km(c), None
    c, k = g.route(ports[a]['lat'], ports[a]['lng'], ports[b]['lat'], ports[b]['lng'])
    if not c:
        return None, 0, 0, None
    return c, k, core.route_land_km(c), None


OLD_LAND_LIMIT = 100.0   # 旧线穿陆上限（挪威峡湾、感潮河口港的掩膜误差在这以内）
# 运河禁令（规则 §三.5）：苏伊士地峡 1869、巴拿马地峡 1914 才通，任何海路折线不得经过
CANAL_BOX = [(29.6, 31.3, 31.9, 32.7), (8.6, 9.5, -80.1, -79.4)]


# 地峡两侧的港：海图删运河时把苏伊士湾北段也删了，苏伊士港在海图上会就近接到塞得港一侧，
# 必须明确规定它只连红海／印度洋一侧；巴拿马同理只连太平洋一侧
def _red_sea_side(q):
    return q['lat'] < 29.9 and 32.2 <= q['lng'] <= 80


def _pacific_side(q):
    return q['lng'] < -80 or q['lat'] < 8.5 or q['lng'] > 100


ISTHMUS_SIDE = {'苏伊士': _red_sea_side, '巴拿马': _pacific_side}


def wrong_side(a, b):
    for x, y in ((a, b), (b, a)):
        f = ISTHMUS_SIDE.get(ports[x]['name'])
        if f and not f(ports[y]):
            return True
    return False


def crosses_canal(c):
    # 只看离两端 20km 以外的中段：苏伊士港、巴拿马港本身就在框里，从它们出港南下是合法的
    ends = (c[0], c[-1])
    mid = [p for p in c if all(core.haversine(p[1], p[0], e[1], e[0]) > 20 for e in ends)]
    return any(la0 <= y <= la1 and lo0 <= x <= lo1 for x, y in mid for la0, la1, lo0, lo1 in CANAL_BOX)


def add(a, b, reason, force=False):
    k = frozenset((a, b))
    if a == b or k in edges or k in land_pairs or wrong_side(a, b) \
            or frozenset((ports[a]['name'], ports[b]['name'])) in HISTORIC_NO:
        return False
    if not force and (len(adj[a]) >= hi(a) or len(adj[b]) >= hi(b)):
        return False
    c, k_km, land, oe = coords_for(a, b)
    if not c or crosses_canal(c):
        return False
    ml = mid_land_km(c)
    if oe is None and ml > LAND_LIMIT and not force:
        return False
    if oe is not None and reason not in ('商路', '史实台账'):
        if ml > OLD_LAND_LIMIT:
            return False
        # 旧线比真实水路短一截 = 在陆上抄近道（苏伊士—亚历山大走尼罗河三角洲、地峡、半岛）
        gk = min(graph_km[a].get(b, math.inf), graph_km[b].get(a, math.inf))
        if gk < math.inf and k_km < 0.6 * gk:
            return False
    edges[k] = {'a': a, 'b': b, 'coords': c, 'km': k_km, 'land': land, 'reason': reason, 'old': oe}
    adj[a].add(b); adj[b].add(a)
    return True


def evict_for(p, protect):
    """p 满了：挤掉 p 最长的一条非保留线（对方挤完仍 ≥ 下限）"""
    cand = []
    for q in adj[p]:
        e = edges[frozenset((p, q))]
        if e['reason'] in protect or len(adj[q]) - 1 < lo(q):
            continue
        cand.append((e['km'], q))
    if not cand:
        return False
    _, q = max(cand)
    del edges[frozenset((p, q))]
    adj[p].discard(q); adj[q].discard(p)
    return True


# 1. 硬保留
tour_hits = 0
for a, b in D['tourSea']:
    if a in ports and b in ports and frozenset((a, b)) in old:
        tour_hits += add(a, b, '商路', force=True)
hist_hits = []
for na, nb in HISTORIC:
    for a in name2ids.get(na, []):
        for b in name2ids.get(nb, []):
            if frozenset((a, b)) in old and add(a, b, '史实台账', force=True):
                hist_hits.append(f'{na}—{nb}')
for na, nb, _why in HISTORIC_ADD:
    for a in name2ids.get(na, []):
        for b in name2ids.get(nb, []):
            if add(a, b, '史实台账', force=True):
                hist_hits.append(f'{na}—{nb}（补）')
            else:
                print(f'🔴 史实补线没加上：{na}—{nb}')
# 编年史 GG 分段核校写到的相邻停靠港（有史料出处），一律当史实台账连上；两城已有陆路的照「陆海不重复」挡住，只报告
gg_add, gg_land = 0, []
for x in D.get('ggSeaPairs', []):
    a, b = x['pair']
    if a not in ports or b not in ports or frozenset((a, b)) in edges:
        continue
    if frozenset((a, b)) in land_pairs:
        gg_land.append(f"{ports[a]['name']}—{ports[b]['name']}")
        continue
    gg_add += add(a, b, '史实台账', force=True)
print(f'编年史史实海路段：补 {gg_add} 条；两城已有陆路、被陆海不重复挡住 {len(gg_land)} 条：{"、".join(gg_land)}')
print(f'硬保留：商路 {tour_hits} 条，史实台账 {len(hist_hits)} 条')

# 2. 近线
cands = []
for a in ports:
    for b, k in sea_km[a].items():
        if a < b and k <= NEAR_KM:
            k = km(a, b)
            d = hav(a, b)
            if d > 1 and k / d > MAX_RATIO:
                continue
            if frozenset((a, b)) in land_pairs:
                continue
            skip = any(c not in (a, b) and km(a, c) < k and km(c, b) < k and km(a, c) + km(c, b) <= SKIP_SLACK * k
                       for c in sea_km[a] if sea_km[a][c] < k)
            if skip:
                continue
            cands.append((k, a, b))
cands.sort()
near_n = sum(add(a, b, '近线') for _, a, b in cands)
print(f'近线候选 {len(cands)}，加入 {near_n}')


def net_km(a, b):
    dist, pq = {a: 0.0}, [(0.0, a)]
    while pq:
        d, u = heapq.heappop(pq)
        if u == b:
            return d
        if d > dist.get(u, math.inf):
            continue
        for v in adj[u]:
            nd = d + edges[frozenset((u, v))]['km']
            if nd < dist.get(v, math.inf):
                dist[v] = nd; heapq.heappush(pq, (nd, v))
    return math.inf


# 3. 史实长线：近线网绕 ≥ LONG_DETOUR 才留，短的先留
#    · 查过年份的旧长线：不限长度（大航海、季风航线）
#    · 年份是默认 -3000 的旧长线：只留 ≤ REGIONAL_KM 且航程 ≤ 直线 MAX_RATIO 倍的地区性海上干线
#      （亚历山大—阿卡、文登—开城、里伯—海牙这类）；通贝斯—大光 26226km 这类凑数线不留
REGIONAL_KM = 1500.0
longs = []
for e in D['sea']:
    a, b = e['startConnection'], e['endConnection']
    if a not in ports or b not in ports:
        continue
    k = core.path_km(e['coords'])
    if k <= NEAR_KM:
        continue
    if e.get('startYear') == -3000 and (k > REGIONAL_KM or k / max(hav(a, b), 1) > MAX_RATIO):
        continue
    longs.append((k, e['id'], a, b))
longs.sort()
long_n = 0
for k, _id, a, b in longs:
    if frozenset((a, b)) in edges:
        continue
    if net_km(a, b) >= LONG_DETOUR * k:
        long_n += add(a, b, '史实长线')
print(f'史实长线候选 {len(longs)} 条，留 {long_n}')

# 4. 补下限（反复补到全部达标）
#    只在近处窗口里找：最近一座可连港的 2.5 倍、至少 600km；窗口内港满了先挤它一条线，
#    窗口内实在补不上（远洋孤岛）才放宽。先前不设窗口，沓氏（辽东）会一路连到 6158km 外的占卑。
#    第 1 轮只找有空位的港；第 2 轮起才许挤线（一上来就挤，会把群岛近线成片挤走）。
low_n = 0
PROTECT = {'商路', '史实台账', '补下限', '补连通'}
for rnd in range(8):
    short = [p for p in ports if len(adj[p]) < lo(p)]
    if not short:
        break
    for p in sorted(short, key=lambda x: len(adj[x])):
        row = [(k, q) for q, k in sea_km[p].items() if frozenset((p, q)) not in land_pairs]
        row.sort()
        if not row:
            continue
        window = math.inf if rnd >= 5 else max(600.0, 2.5 * row[0][0])
        for k, q in row:
            if len(adj[p]) >= lo(p) or k > window:
                break
            if q in adj[p]:
                continue
            if len(adj[q]) >= hi(q) and (rnd == 0 or not evict_for(q, PROTECT)):
                continue
            low_n += add(p, q, '补下限')
print(f'补下限 {low_n}')


# 5. 补连通
def comps():
    seen, out = set(), []
    for p in ports:
        if p in seen:
            continue
        st, c = [p], []
        seen.add(p)
        while st:
            u = st.pop(); c.append(u)
            for v in adj[u]:
                if v not in seen:
                    seen.add(v); st.append(v)
        out.append(c)
    return sorted(out, key=len, reverse=True)


bridge = []
while True:
    cs = comps()
    if len(cs) == 1:
        break
    main = set(cs[0])
    best = None
    for c in cs[1:]:
        cset = set(c)
        for e in D['sea']:
            a, b = e['startConnection'], e['endConnection']
            if ((a in cset and b in main) or (b in cset and a in main)) and frozenset((a, b)) not in land_pairs:
                k = core.path_km(e['coords'])
                if best is None or k < best[0]:
                    best = (k, a, b, '旧线')
        for a in c:
            for b, k in sea_km[a].items():
                if b in main and frozenset((a, b)) not in land_pairs and (best is None or k < best[0] * 0.8):
                    best = (k, a, b, '新生成')
    if not best:
        print('🔴 有海区接不上:', [ports[x]['name'] for x in cs[1]])
        break
    k, a, b, kind = best
    for p in (a, b):
        if len(adj[p]) >= hi(p):
            evict_for(p, PROTECT)
    if not add(a, b, '补连通', force=True):
        print('🔴 补连通失败', ports[a]['name'], ports[b]['name']); break
    bridge.append(f"{ports[a]['name']}—{ports[b]['name']} {round(k)}km（{kind}）")
print(f'补连通 {len(bridge)}：', bridge)

# ── 输出 ──
bad = [(ports[p]['name'], ports[p]['type'], len(adj[p])) for p in ports if not (lo(p) <= len(adj[p]) <= hi(p))]
final = []
for e in edges.values():
    oe = e['old']
    a, b = e['a'], e['b']
    if oe:
        f = {'name': oe['name'], 'id': oe['id'], 'a': oe['startConnection'], 'b': oe['endConnection'], 'coords': e['coords'] if oe['startConnection'] == a else list(reversed(e['coords'])),
             'startYear': oe.get('startYear'), 'endYear': oe.get('endYear')}
    else:
        f = {'name': f"{ports[a]['name']}-{ports[b]['name']}", 'id': f'sea_{a}_{b}_20261117', 'a': a, 'b': b, 'coords': e['coords']}
    f['km'] = round(e['km']); f['reason'] = e['reason']; f['land'] = round(e['land'], 1)
    final.append(f)
final.sort(key=lambda f: f['id'])
removed = [{'name': e['name'], 'km': round(core.path_km(e['coords']))} for k, e in old.items() if k not in edges]
deg = {}
for p in ports:
    deg[len(adj[p])] = deg.get(len(adj[p]), 0) + 1
by_reason = {}
for f in final:
    by_reason[f['reason']] = by_reason.get(f['reason'], 0) + 1
kms = sorted(f['km'] for f in final)
report = {'routes': len(final), 'old_routes': len(old), 'deg_dist': dict(sorted(deg.items())), 'by_reason': by_reason,
          'kept_old': sum(1 for f in final if f['id'] in {e['id'] for e in old.values()}),
          'new': sum(1 for f in final if f['id'].endswith('_20261117')), 'removed': len(removed),
          'km_median': kms[len(kms) // 2], 'over_400': sum(1 for k in kms if k > 400), 'over_1500': sum(1 for k in kms if k > 1500),
          'bad_degree': bad, 'components': [len(c) for c in comps()], 'bridges': bridge, 'historic_hits': hist_hits,
          'edges': [{'name': f['name'], 'km': f['km'], 'reason': f['reason'], 'land': f['land']} for f in final],
          'land_top': sorted(({'name': f['name'], 'land': f['land']} for f in final), key=lambda x: -x['land'])[:12],
          'removed_long': sorted((r for r in removed if r['km'] > 400), key=lambda r: -r['km'])}
json.dump(report, open(REPORT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def fmt(f):
    out = '        {\n            type: "Feature",\n            properties: {\n'
    out += f'                name: "{f["name"]}",\n                type: "sea",\n                id: "{f["id"]}",\n'
    out += f'                startConnection: "{f["a"]}",\n                endConnection: "{f["b"]}"'
    if f.get('startYear') is not None:
        out += f',\n                startYear: {f["startYear"]}'
    if f.get('endYear') is not None:
        out += f',\n                endYear: {f["endYear"]}'
    out += '\n            },\n            geometry: {\n                type: "LineString",\n                coordinates: [\n'
    out += ''.join(f'                    [{c[0]}, {c[1]}],\n' for c in f['coords'])
    out += '                ]\n            }\n        },\n'
    return out


ts = ("export interface SeaRouteFeature {\n    type: 'Feature';\n    properties: {\n        name: string;\n        type: 'sea';\n"
      "        color?: string;\n        id: string;\n        startYear?: number;\n        endYear?: number;\n"
      "        startConnection?: string;\n        endConnection?: string;\n    };\n    geometry: {\n        type: 'LineString';\n"
      "        coordinates: [number, number][];\n    };\n}\n\n"
      "export const SEA_ROUTE_DATA: { type: 'FeatureCollection', features: SeaRouteFeature[] } = {\n"
      "    type: 'FeatureCollection',\n    features: [\n")
ts += ''.join(fmt(f) for f in final) + '    ]\n};\n'
open(OUT_TS, 'w', encoding='utf-8', newline='\n').write(ts)
print(json.dumps({k: report[k] for k in ('routes', 'deg_dist', 'by_reason', 'kept_old', 'new', 'removed', 'km_median', 'over_400', 'over_1500', 'components')}, ensure_ascii=False))
print('分级违规', bad[:20], len(bad))
