"""Content-specific, offline SVG covers for the two course galleries.

No image service or runtime dependency is required.  The drawings show small,
inspectable examples; labels are part of the example, not performance claims.
"""
from __future__ import annotations

from html import escape
from html.parser import HTMLParser
from pathlib import Path
from functools import lru_cache
import json
import math
import re

CHAPTER_SCENES = {
    'dsa': [
        ('學習與分析', 'complexity'), ('陣列與字串', 'two-pointers'),
        ('雜湊', 'hash-table'), ('鏈結串列', 'linked-list'),
        ('堆疊與佇列', 'stack-queue'), ('樹與圖', 'bfs'),
        ('堆積', 'heap'), ('貪婪', 'intervals'),
        ('二分搜尋', 'binary-search'), ('回溯', 'backtracking'),
        ('動態規劃', 'dp'), ('面試工具箱', 'coding'),
        ('進階補給', 'trie'), ('排序與選擇', 'merge-sort'),
        ('數學與組合', 'sieve'), ('字串比對與索引', 'kmp'),
        ('機率與取樣', 'reservoir'), ('區間與有序集合', 'segment-tree'),
        ('圖的連通與路徑', 'mst'), ('幾何與掃描線', 'geometry'),
        ('設計與串流', 'lru'), ('遊戲與不變量', 'minimax'),
        ('資料查詢與協作', 'sql'), ('列舉、折半與模擬', 'mitm'),
        ('AI 系統演算法', 'bpe'),
    ],
    'sd': [
        ('系統與需求', 'architecture'), ('容量與服務目標', 'latency'),
        ('硬體與效能', 'memory'), ('協定與通訊', 'protocol'),
        ('快取', 'cache'), ('佇列與非同步', 'queue'),
        ('儲存引擎', 'storage'), ('網路與傳輸', 'cdn'),
        ('重試與交付', 'quorum'), ('批次與壓縮', 'batch'),
        ('分區與熱點', 'partition'), ('限流與背壓', 'tokens'),
        ('逾時與隔離', 'circuit'), ('設計與驗證', 'tradeoff'),
        ('短網址服務', 'short-url'), ('安全與可觀測性', 'permissions'),
        ('大型 AI 系統', 'ml-lifecycle'), ('大型模型訓練', 'all-reduce'),
        ('LLM 推論服務', 'llm-serving'), ('RAG 與向量搜尋', 'retrieval'),
        ('AI Agent 平台', 'agent'), ('LLMOps 與評估', 'evaluation'),
        ('推薦與多模態', 'recommendation'), ('大型 LLM 系統實戰', 'llm-architecture'),
    ],
}

PALETTES = {
    'teal': ('#e8f3ef', '#173c3b', '#087c73', '#98c7b8', '#fffdf7'),
    'blue': ('#eaf0fb', '#253957', '#315cc0', '#abc0e8', '#fffdf8'),
    'clay': ('#f7eee4', '#503a31', '#b85b32', '#dfb397', '#fffdf8'),
    'violet': ('#f0edf8', '#3c3356', '#7651b5', '#c3b4df', '#fffdfb'),
    'olive': ('#edf1e3', '#35412e', '#5c7a35', '#b9c999', '#fffef7'),
    'slate': ('#eaf1f3', '#283f4b', '#34758f', '#a9c4cf', '#fffdfa'),
}
SCENE_PALETTES = {
    'complexity':'blue', 'two-pointers':'teal', 'hash-table':'violet', 'linked-list':'clay',
    'stack-queue':'slate', 'bfs':'blue', 'dfs':'olive', 'heap':'violet', 'intervals':'olive',
    'binary-search':'clay', 'backtracking':'violet', 'dp':'teal', 'coding':'slate',
    'trie':'olive', 'merge-sort':'blue', 'sieve':'clay', 'kmp':'violet', 'reservoir':'teal',
    'segment-tree':'blue', 'mst':'olive', 'geometry':'slate', 'lru':'clay', 'minimax':'violet',
    'sql':'teal', 'mitm':'blue', 'bpe':'clay', 'architecture':'teal', 'latency':'clay',
    'memory':'blue', 'protocol':'slate', 'cache':'olive', 'queue':'clay', 'storage':'violet',
    'cdn':'blue', 'quorum':'teal', 'batch':'slate', 'partition':'violet', 'tokens':'olive',
    'circuit':'clay', 'tradeoff':'blue', 'short-url':'teal', 'permissions':'violet',
    'ml-lifecycle':'olive', 'all-reduce':'blue', 'llm-serving':'violet', 'retrieval':'teal',
    'agent':'clay', 'evaluation':'slate', 'recommendation':'violet', 'llm-architecture':'blue',
    'daily':'teal', 'recall':'violet', 'review':'slate', 'progress':'olive', 'research':'clay',
    'native':'blue', 'principal':'teal', 'compiler':'violet', 'concurrency':'clay',
    'transaction':'slate', 'performance':'clay', 'prefix':'blue', 'window':'teal',
    'bits':'violet', 'pascal':'olive', 'gcd':'clay', 'suffix':'slate', 'shuffle':'blue',
    'distribution':'violet', 'rejection':'clay', 'fenwick':'teal', 'topological':'blue',
    'union-find':'olive', 'sweep':'clay', 'counting':'teal', 'quickselect':'violet',
    'recursion':'slate', 'memo':'olive', 'median':'blue', 'iterator':'clay', 'parity':'violet',
    'event':'slate', 'monotonic':'olive', 'scc':'violet', 'euler':'teal', 'shortest':'clay',
    'softmax':'blue', 'vector':'violet', 'checkpoint':'slate', 'trace':'teal',
    'bst':'olive','matrix':'blue','factorial':'clay','bucket':'violet','radix':'slate',
    'rolling-hash':'teal','polynomial-hash':'blue','unique-string':'violet',
    'biconnected':'clay','stone-game':'olive','enumeration':'blue','text-pipeline':'slate',
    'monotonic-queue':'teal','availability':'blue','replicas':'violet','retry':'clay',
    'idempotency':'teal','btree':'olive','index':'blue','time-series':'violet',
    'vector-clock':'slate','saga':'clay','training-memory':'blue','kv-cache':'violet',
    'attention':'teal','coordinate':'olive','throughput':'slate','flow':'blue',
    'convolution':'violet','difference':'teal',
    'fast-slow':'clay','list-splice':'blue','event-log':'slate','mod-power':'olive',
    'rag-index':'teal','multimodal':'violet',
    'workflow':'teal','api-contract':'blue','topology':'violet','references':'slate',
    'problem-contract':'blue','triangular-count':'violet','array-shift':'clay','loop-costs':'olive',
    'autograd':'violet',
    'cost-budget':'blue','migration':'teal',
    'compression':'clay','convex-hull-trick':'blue',
}

CAPTIONS = {
    'complexity':'同樣的輸入，為什麼操作量會拉開差距？',
    'two-pointers':'移動哪一端，才能保留所有可能的答案？',
    'hash-table':'兩個鍵落進同一個桶，下一步怎麼找？',
    'linked-list':'改掉箭頭之前，哪一個節點必須先留住？',
    'stack-queue':'先進後出與先進先出，會改變哪個結果？',
    'bfs':'第一次到達，為什麼就是最短距離？',
    'dfs':'走到底再返回，哪些狀態必須一起復原？',
    'heap':'只維持局部順序，怎麼保證最小值在頂端？',
    'intervals':'最早結束的區間，留下多少後續選擇？',
    'binary-search':'每次砍掉一半，答案為什麼還在範圍內？',
    'backtracking':'這條分支何時值得繼續，何時該停止？',
    'dp':'先解哪些小問題，才能算出這一格？',
    'trie':'共享前綴之後，一次查詢會走過哪些節點？',
    'merge-sort':'兩條有序序列，如何只掃一次完成合併？',
    'sieve':'劃掉倍數之後，留下的是哪些數？',
    'kmp':'比對失敗時，哪些字元已經不必重看？',
    'reservoir':'不知道串流多長，怎麼仍然公平取樣？',
    'segment-tree':'一次區間查詢，需要合併哪幾個節點？',
    'mst':'加進這條邊，會接起新節點還是形成環？',
    'geometry':'哪些點留在外框，哪些點可以跳過？',
    'lru':'讀取一筆資料後，誰會成為下次淘汰的對象？',
    'minimax':'假設對手也選最佳策略，這一步還划算嗎？',
    'sql':'分組、排序與排名的順序會如何改變結果？',
    'mitm':'把搜尋拆成兩半，怎麼重新拼成答案？',
    'bpe':'合併哪一對相鄰符號，能縮短 token 序列？',
    'architecture':'先說清楚限制，再決定資料要流向哪裡。',
    'latency':'平均很快時，最慢的請求正在等什麼？',
    'memory':'資料離 CPU 多遠，會改變哪一段等待？',
    'protocol':'請求、回覆與確認，分別保證了什麼？',
    'cache':'命中與未命中的請求，走過哪些不同路徑？',
    'queue':'進來比處理快，等待會累積在哪裡？',
    'storage':'一次寫入，如何從日誌走到可查詢的資料？',
    'cdn':'把內容放近使用者，哪些網路往返能省掉？',
    'quorum':'一個副本失聯，剩下的節點何時能提交？',
    'batch':'合併請求省下開銷，也多等了多久？',
    'partition':'加進一個節點，哪些資料真的需要搬家？',
    'tokens':'額度不足時，請求應等待還是立即拒絕？',
    'circuit':'失敗後先停止呼叫，何時再試一次？',
    'tradeoff':'多花資源換來的改善，在哪裡開始不划算？',
    'short-url':'一段短碼，如何可靠地找到原始網址？',
    'permissions':'身分相同的角色，為何仍有不同存取結果？',
    'ml-lifecycle':'線上資料改變後，哪個環節要重新驗證？',
    'all-reduce':'四張卡各有一份梯度，如何得到共同結果？',
    'llm-serving':'一個請求完成，下一個請求何時能補進來？',
    'retrieval':'找到相關片段後，如何排序並留下來源？',
    'agent':'工具失敗後，狀態、額度與下一步怎麼接續？',
    'evaluation':'整體改善時，哪些案例其實退步了？',
    'recommendation':'候選從千筆縮到十筆，哪一層最值得花時間？',
    'llm-architecture':'品質、延遲與成本，如何在同一條路徑上驗收？',
    'daily':'接續昨天的問題，今天留下新的解題證據。',
    'recall':'關上正文後，能不能自己重建剛學的推理？',
    'coding':'把邊界條件寫成能重跑的程式與案例。',
    'review':'哪個反例，會讓這一版的判斷改變？',
    'progress':'隔一段時間換個情境，還能獨立完成嗎？',
    'research':'先寫下會推翻假設的結果，再開始實驗。',
    'native':'誰握著鎖、誰在等待，如何影響截止時間？',
    'principal':'資源有限時，該推進、停止與交接哪些工作？',
    'compiler':'刪掉計算之前，如何保留所有可觀察行為？',
    'concurrency':'兩個都正確的操作，交錯之後為什麼出錯？',
    'transaction':'故障落在提交前後，恢復結果有何不同？',
    'performance':'先量出時間花在哪裡，再決定改哪一段。',
    'bst':'每次比較，能排除哪一整棵子樹？',
    'matrix':'最後一步只能從兩個方向來，先前的成本怎麼合併？',
    'factorial':'每一個尾端的零，缺的是因數 2 還是 5？',
    'bucket':'先按範圍分桶，桶內還要做哪些排序？',
    'radix':'數位相同時，為什麼一定要保留先前的順序？',
    'rolling-hash':'視窗向右一格，如何扣掉舊字元並加進新字元？',
    'polynomial-hash':'字元與位置如何共同決定雜湊值？',
    'unique-string':'重複值出現，左端應跳到哪個位置？',
    'biconnected':'拿掉這個點，原本相通的路會斷成幾塊？',
    'stone-game':'怎麼讓對手每次都拿到同一類不利局面？',
    'enumeration':'用什麼順序，能讓每組答案恰好出現一次？',
    'text-pipeline':'每一步的輸出，如何成為下一步的輸入？',
    'monotonic-queue':'過期的值與被新值超越的值，何時可以移除？',
    'availability':'少了一個區域，剩下的副本與容量能接住什麼？',
    'replicas':'寫入成功之後，哪一個讀取路徑還可能看到舊值？',
    'retry':'重試越來越慢，如何讓請求避免再次同時抵達？',
    'idempotency':'同一個請求再來一次，怎麼回到原本的工作？',
    'btree':'一次讀一頁，多個分隔鍵如何一起縮小範圍？',
    'index':'把查詢條件放進鍵的順序，哪些資料就不必掃？',
    'time-series':'多一個標籤，會增加多少組獨立序列？',
    'vector-clock':'兩份修改互不包含對方時，時間戳會長什麼樣子？',
    'saga':'後一步失敗，前一步的效果如何補償？',
    'training-memory':'模型參數之外，梯度與最佳化器還占多少空間？',
    'kv-cache':'序列變長與請求結束，會如何改變快取區塊？',
    'attention':'每個位置可以看見哪些 token，又必須遮住哪些？',
    'coordinate':'只保留相對順序，能省掉多少空白位置？',
    'throughput':'慢的階段多加一個 worker，整條路能快多少？',
    'flow':'剩餘容量在哪裡，還能再送多少流量？',
    'convolution':'固定一個輸出位置，需要加起哪些配對乘積？',
    'difference':'整段加值，為什麼只改兩個邊界就夠了？',
    'fast-slow':'同時出發後，快慢指標各走過多少節點？',
    'list-splice':'搬動中間節點，前驅與後繼的哪些箭頭要一起更新？',
    'event-log':'斷線前已處理到哪裡，重連後應從哪個位置接續？',
    'mod-power':'指數拆成二進位後，哪些平方結果需要乘進答案？',
    'rag-index':'文件更新後，哪些片段與向量需要一併替換？',
    'multimodal':'文字、影像與聲音，會在模型的哪一層合流？',
    'workflow':'收到工作與完成工作，分別在哪一個時刻回覆？',
    'api-contract':'輸入、狀態碼與結果欄位，如何一起描述服務契約？',
    'topology':'工作時間拉長後，哪一段應從同步請求移到背景？',
    'references':'這個設計判斷，在原始文件的哪個條件下成立？',
    'problem-contract':'答案是數值還是位置，哪些輸入條件要先寫清楚？',
    'triangular-count':'每列少一次比較，總次數如何從圖上加起來？',
    'array-shift':'移除第一個元素，後面還有幾個位置要搬動？',
    'loop-costs':'同樣八筆輸入，三種迴圈分別做多少工作？',
    'autograd':'沿著計算圖往回走，每一條邊要乘上哪個局部導數？',
    'cost-budget':'加上故障冗餘與儲存網路費用後，還剩多少預算？',
    'migration':'雙讀結果一致後，如何逐步切流並保留回退路徑？',
    'compression':'省下的網路時間，什麼時候會少於編解碼的 CPU 成本？',
    'convex-hull-trick':'把候選轉移寫成直線後，這個 x 的最小值落在哪一條線？',
}


class Drawing:
    def __init__(self, scene, title):
        self.scene, self.title = scene, title
        self.bg, self.ink, self.accent, self.soft, self.paper = PALETTES[SCENE_PALETTES.get(scene, 'teal')]
        self.parts = [f'<rect width="360" height="200" fill="{self.bg}"/>']
        self.orange = '#b9602e'
        self.red = '#b44743'
        self.green = '#28775c'

    def rect(self, x, y, w, h, fill=None, stroke=None, radius=7, width=1.5, opacity=None):
        extra = f' opacity="{opacity}"' if opacity is not None else ''
        self.parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" fill="{fill or self.paper}" stroke="{stroke or self.soft}" stroke-width="{width}"{extra}/>')

    def text(self, x, y, value, size=14, color=None, anchor='middle', weight=600, mono=False):
        family = 'ui-monospace,Consolas,monospace' if mono else 'system-ui,-apple-system,Segoe UI,sans-serif'
        self.parts.append(f'<text x="{x}" y="{y}" fill="{color or self.ink}" text-anchor="{anchor}" font-size="{size}" font-family="{family}" font-weight="{weight}">{escape(str(value))}</text>')

    def line(self, x1, y1, x2, y2, color=None, width=2, dash=None):
        extra = f' stroke-dasharray="{dash}"' if dash else ''
        self.parts.append(f'<path d="M{x1},{y1} L{x2},{y2}" fill="none" stroke="{color or self.soft}" stroke-width="{width}" stroke-linecap="round"{extra}/>')

    def path(self, d, color=None, width=2, fill='none', dash=None, opacity=None):
        extra = (f' stroke-dasharray="{dash}"' if dash else '') + (f' opacity="{opacity}"' if opacity is not None else '')
        self.parts.append(f'<path d="{d}" fill="{fill}" stroke="{color or self.accent}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"{extra}/>')

    def arrow(self, x1, y1, x2, y2, color=None, width=2, dash=None):
        color = color or self.accent
        self.line(x1,y1,x2,y2,color,width,dash)
        angle=math.atan2(y2-y1,x2-x1)
        x3,y3=x2-7*math.cos(angle-.48),y2-7*math.sin(angle-.48)
        x4,y4=x2-7*math.cos(angle+.48),y2-7*math.sin(angle+.48)
        self.path(f'M{x3:.1f},{y3:.1f} L{x2},{y2} L{x4:.1f},{y4:.1f}',color,width)

    def circle(self,x,y,r=17,fill=None,stroke=None,width=2):
        self.parts.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill or self.paper}" stroke="{stroke or self.accent}" stroke-width="{width}"/>')

    def node_arrow(self,p,q,r=20,color=None,width=2):
        dx,dy=q[0]-p[0],q[1]-p[1];length=math.hypot(dx,dy)
        self.arrow(p[0]+dx*r/length,p[1]+dy*r/length,q[0]-dx*(r+3)/length,q[1]-dy*(r+3)/length,color,width)

    def node(self,x,y,value,r=17,active=False,color=None):
        self.circle(x,y,r,self.accent if active else self.paper,color or self.accent)
        self.text(x,y+5,value,14,self.paper if active else self.ink)

    def box(self,x,y,w,h,label,active=False,fill=None,size=14):
        self.rect(x,y,w,h,fill or (self.accent if active else self.paper),self.accent if active else self.soft)
        self.text(x+w/2,y+h/2+5,label,size,self.paper if active else self.ink)

    def cells(self, values, x=28, y=78, w=38, h=35, active=(), gap=5, labels=False):
        for i,v in enumerate(values):
            self.box(x+i*(w+gap),y,w,h,v,i in active,size=15)
            if labels:self.text(x+i*(w+gap)+w/2,y+h+20,i,11,color=self.ink,mono=True,weight=500)

    def tag(self,value):
        self.text(22,25,value,11,anchor='start',mono=True,weight=700)

    def footer(self,value):
        self.text(180,182,value,12,weight=600,mono=True)

    def svg(self):
        return '<svg xmlns="http://www.w3.org/2000/svg" class="gallery-art" viewBox="0 0 360 200" role="img" aria-label="'+escape(self.title,quote=True)+'" data-scene="'+self.scene+'"><title>'+escape(self.title)+'</title>'+''.join(self.parts)+'</svg>'


# Specific examples for destinations and concepts that cannot share a chapter motif.
EXTRA = {
 'assessment-map': ('blue','同一個概念，能否預測、解釋，再處理新的邊界？'),
 'category-map': ('violet','從資料形狀與更新方式，找到下一個值得學的工具。'),
 'professional-evidence': ('teal','做出的作品，如何用測試、量測與答辯接受檢查？'),
 'learning-route': ('olive','現在的基礎，能接上哪一種實作與進階問題？'),
 'project-gallery': ('clay','想把哪個概念做成可以執行、量測與改進的作品？'),
 'career-project': ('blue','同一個作品持續演進，下一版要補上什麼證據？'),
 'independent-handoff': ('slate','接手的人只拿到文件與程式，能否自行部署、定位與回復？'),
 'range-bounds': ('blue','左端包含、右端不包含，長度如何直接由邊界算出？'),
 'stable-filter': ('teal','讀取與寫入的位置分開後，哪些值仍保留原來的順序？'),
 'budget-window': ('olive','新值讓總和超出預算時，要從左端移出多少？'),
 'shortest-window': ('clay','已經達標時，還能移除哪一個左端元素？'),
 'seen-repeat': ('violet','目前的值出現過嗎？這次查詢要先於哪個寫入？'),
 'pair-count': ('teal','第三個相同值到來，會新增幾對不同位置？'),
 'complement-lookup': ('blue','目前的值需要哪個搭檔，歷史裡是否已經有它？'),
 'prefix-history': ('violet','目前前綴減掉目標值，要查歷史中的哪一個前綴？'),
 'prefix-index': ('olive','相同前綴有兩個位置，最長與最短各該保留哪一個？'),
 'composite-key': ('clay','把字母次數變成鍵，哪些字串會被分到同一組？'),
 'map-values': ('slate','想回答存在、次數或最早位置，字典裡各要留下什麼？'),
 'query-before-write': ('blue','先查再存，如何避免把目前位置配給自己？'),
 'list-identity': ('slate','兩個節點都存 2，怎麼辨認它們是不同物件？'),
 'fixed-gap': ('clay','兩個指標保持相同距離，尾端會替另一端指出哪個位置？'),
 'list-merge': ('blue','從兩條已排序串列的頭部，下一個應接上誰？'),
 'list-palindrome': ('violet','反轉後半並成對比較後，要恢復哪一組連線？'),
 'brackets': ('teal','右括號抵達時，堆疊頂端應該是哪個左括號？'),
 'postfix': ('clay','先彈出的值是右運算元，順序弄反會得到什麼結果？'),
 'bracket-error': ('violet','遇到錯誤右括號時，如何直接回報它的位置？'),
 'tree-levels': ('blue','一輪佇列裡有幾個節點，下一輪又是誰？'),
 'graph-mark': ('olive','兩條路同時發現一個點，何時標記才能避免重複加入？'),
 'grid-bfs': ('teal','障礙擋住直線時，最少步數如何一層層擴散？'),
 'heap-topk': ('violet','只保留三個最大值，最小的候選何時該被換掉？'),
 'stable-priority': ('slate','優先權相同時，把什麼資訊放進比較鍵才能穩定排序？'),
 'kway-merge': ('blue','每條串流只保留目前頭部，下一個最小值在哪裡？'),
 'shortest-job': ('olive','先做短工作，總等待時間如何改變？'),
 'reach-frontier': ('teal','走到每個位置後，最遠可達邊界能推到哪裡？'),
 'greedy-counterexample': ('clay','最大面額先拿，在哪個小例子裡會輸給另一個組合？'),
 'boolean-boundary': ('blue','一排先 False 後 True 的答案，第一個 True 在哪裡？'),
 'answer-capacity': ('clay','容量增加時，需要的天數如何改變？'),
 'choose-undo': ('violet','一個分支回來後，下一個分支應從哪份狀態開始？'),
 'queens': ('olive','同列、同行與斜線排除後，還有哪些格子可以放？'),
 'knapsack': ('teal','同一件物品只用一次，哪個更新方向保留了上一輪狀態？'),
 'lcs': ('blue','兩個字串各走到一個前綴時，這一格承接哪個子問題？'),
 'stock-state': ('clay','昨天是否持有股票，決定今天能走哪條轉移？'),
 'digit-dp': ('violet','選了比上界小的數字，後面的位數還受原上界限制嗎？'),
 'binary-lifting': ('olive','一次跳 2 的冪次祖先，深度差如何拆成少量跳躍？'),
 'sparse-table': ('blue','兩個區塊重疊時，為何最小值仍然算對？'),
 'heavy-light': ('teal','一條樹路徑被哪些重鏈分段，如何轉成區間查詢？'),
 'orientation': ('clay','叉積的正負，分別對應哪個轉彎方向？'),
 'interval-merge': ('teal','兩段重疊時，合併區間的右端應保留誰？'),
 'bridge-edge': ('clay','移除一條邊後，兩側是否還有另一條路相通？'),
 'load-balancing': ('blue','請求如何分到平行工作的多台機器？'),
}
EXTRA.update({'bst-bounds': ('olive', '祖先留下的上下界，如何抓出只看父子會漏掉的錯誤？'), 'heap-repair': ('violet', '插入新值後，哪條父子路徑需要往上修復？'), 'upper-bound': ('clay', '遇到相同值時，左右邊界各把搜尋推向哪邊？'), 'label-window': ('teal', '多一種標籤後，移出多少元素才能回到兩種？'), 'problem-structure': ('slate', '輸入大小與結構，讓哪些搜尋範圍變得可行？'), 'limited-hops': ('clay', '到達同一節點的成本與已用步數，為何要一起保存？'), 'multi-pattern': ('violet', '一個字串匹配結束時，哪些後綴模式也同時成立？'), 'suffix-automaton': ('slate', '不同子字串有相同結尾位置時，可以共用哪個狀態？'), 'equal-mean-risk': ('blue', '平均值相同，哪一種選擇承受較大的波動？'), 'zero-one-bfs': ('teal', '走過免費邊與付費邊，候選各放到佇列哪一端？'), 'a-star': ('olive', '已花成本加上剩餘成本下界，如何引導下一個探索點？'), 'floyd-warshall': ('blue', '多允許一個中繼點，哪一對節點的路徑會縮短？'), 'parallel-bridges': ('clay', '同一對端點有兩條邊時，移除其中一條會斷開嗎？'), 'problem-framing': ('teal', '模糊目標如何改寫成能由觀測推翻的假設？')})
EXTRA.update({'job-race': ['violet', '取消與完成同時抵達時，哪個原子狀態轉移決定最後結果？'], 'lease-redelivery': ['clay', '結果已提交、ACK 卻遺失時，新 worker 如何接回同一份工作？'], 'hosting-models': ['slate', '作業系統、核心與執行生命週期，分別由哪一層隔離與管理？'], 'queue-fanout': ['blue', '每份工作交給一個 worker，每個完成事件又該送到哪些訂閱者？'], 'inflight-budget': ['clay', '每秒一千個請求各等兩秒，系統裡同時保留多少在途狀態？'], 'schema-compat': ['teal', '欄位從 name 改成 title 時，重疊期如何讓新舊讀寫端都能運作並回退？'], 'stale-refill': ['olive', '舊讀取晚於新版失效操作回來時，什麼條件能擋住過期回填？'], 'wake-recheck': ['violet', '拿回鎖後再查一次條件，佇列仍空時應回到哪一步？'], 'bounded-pool': ['blue', '八個執行槽位與四個等待位置都滿了，第十三份工作如何處置？'], 'straggler-barrier': ['clay', '三份並行工作各花兩、三、八秒，彙總最早何時能開始？'], 'lsm-amplification': ['violet', '一筆邏輯更新，會在哪裡多讀、多寫，或暫時占用更多空間？'], 'write-durability': ['slate', 'write 回傳與 fsync 完成之間，哪份資料仍停留在記憶體？'], 'write-skew': ['clay', '兩個交易各改不同資料列，為何會一起破壞至少一人值班的規則？'], 'dns-ttl': ['blue', 'DNS 已更新到新 IP，舊答案的 TTL 會讓流量再停留多久？'], 'ready-endpoints': ['teal', '新實例完成註冊後，哪個條件決定它何時加入可接流量的名單？'], 'peer-lookup': ['olive', '每個節點只認識幾個鄰居，查詢如何逐跳接近資料的負責者？'], 'push-modes': ['slate', '重複詢問、單向事件與雙向訊息，各自需要什麼連線方向？'], 'notify-read': ['teal', '收到可能重複或延遲的提醒後，如何取得任務目前的權威版本？'], 'delivery-outcome': ['blue', '收下工作、存好結果與使用者取得結果，應在哪個完成點驗收？'], 'timeout-unknown': ['clay', '客戶端十秒後停止等待，如何再用任務 ID 查清後台完成進度？'], 'generation-fence': ['violet', '交班把世代升到八後，儲存端如何拒絕第七代 worker 的晚到寫入？'], 'scale-lag': ['clay', '新容量要等兩分鐘才就緒，每秒多出的四十份工作會累積多少？'], 'desired-capacity': ['teal', '兩個控制器都寫總數二十，執行層應如何把現況推近同一目標？'], 'ingress-validation': ['blue', '缺少 document_id 的請求，在哪一關拒絕才能省下後續下載？'], 'isolated-pools': ['slate', '通知池滿載時，保留給狀態查詢的槽位如何繼續服務？'], 'shuffle-subsets': ['olive', '一個租戶拖垮自己的兩台 worker，其他租戶與它重疊幾台？'], 'fanout-tail': ['violet', '一百個獨立依賴各有百分之一機率變慢，整頁撞上慢回應的機率多高？'], 'latency-decisions': ['blue', '資料晚到五秒時，付款、搜尋與報表分別會錯過哪個業務決策？'], 'fraud-base-rate': ['clay', '抓到八千筆詐騙後，九萬九千九百筆誤報會把複查精確率拉到多少？'], 'feature-time': ['teal', '回到當年的預測時刻，哪些事件在當時已經發生而且可供讀取？'], 'model-canary': ['violet', '少量新模型流量的品質下降時，如何把路由切回通過驗收的版本？'], 'agent-budget': ['clay', '小模型、大模型與最多一次的重試，各自如何進入每個任務的預期成本？'], 'architecture-planes': ['blue', '線上請求、離線建置與版本控制，各自沿哪條路徑交換資料與決策？'], 'durable-accept': ['teal', '原件與任務都持久化後才回覆接受，當機後如何從任務接續到完成？']})
EXTRA.update({'work-count': ('violet', '內迴圈每輪多做一次，1 加到 n 會得到多少？'), 'two-scans': ('teal', '兩段各掃一次的迴圈，總次數是相加還是相乘？'), 'doubling-work': ('olive', '步長每次翻倍，每層實際訪問多少位置？')})
EXTRA.update({'chat-delivery': ('blue', '訊息已存下、接收者卻離線，重新連線時如何接回遺漏的序號？'), 'request-admission': ('olive', '請求依期限排序後，放不進剩餘 token 的工作會阻擋後面較小的工作嗎？')})
EXTRA.update({
 'numpy-broadcast': ('teal','一個長度三的 bias 加到兩列資料，各軸會怎麼對齊？'),
 'matrix-product': ('blue','左矩陣的一列乘上右矩陣的一欄，如何得到乘積的這一格？'),
 'negative-route': ('clay','路徑含負邊但沒有環，較晚經過另一個節點會不會改寫最短距離？'),
 'dynamic-resize': ('olive','容量每次加倍，哪些 append 會複製此前所有元素？'),
 'capacity-failure': ('blue','每個副本有使用率上限，一個副本故障後還剩多少可用容量？'),
 'slo-budget': ('teal','把服務目標與觀察期間換成容許中斷時間，這次事故花掉多少？'),
 'retry-amplification': ('clay','上游的一次重試又觸發下游所有嘗試，最底層會收到多少呼叫？'),
 'kv-budget': ('violet','權重、workspace 與在途請求都占記憶體，還能接幾個新請求？'),
 'wal-recovery': ('slate','磁碟頁面與 WAL 留下不同交易狀態，當機後哪些效果可見？'),
 'tombstone-version': ('violet','新層留下刪除標記、舊層仍有值，讀取最新狀態會得到什麼？'),
 'cursor-snapshot': ('blue','游標早於保留日誌，現有 snapshot 與位置如何填補無法重播的歷史？'),
 'batch-wait': ('olive','第一筆等待湊批後還要等整批服務，總延遲如何沿時間線相加？'),
 'leaf-sum': ('olive','只有左右孩子都不存在時才加總，哪些節點會被選中？'),
 'exact-label-window': ('teal','視窗維持至多兩種標籤，哪個時刻才符合恰好兩種的答案條件？'),
 'ordered-successor': ('blue','預約集合持續增刪，第一個不早於二十一分的時段在哪裡？'),
 'ack-commit': ('clay','ACK 與業務提交之間發生當機，哪種順序仍保留可恢復的結果？'),
 'embedded-db': ('slate','資料庫和應用程式在同一行程，呼叫與資料檔案各跨過哪個邊界？'),
 'rebuild-index': ('violet','搜尋索引整組遺失，哪些權威資料能讓它重新建立？'),
 'pull-push-control': ('blue','下一批資料的傳送，是接收端有空才領，還是發送端主動送出？'),
 'offset-hole': ('clay','一〇二和一〇三已完成，一〇一仍在跑，重啟位置可以跨過誰？'),
 'failure-decision': ('teal','服務忙碌、結果未知與扣款後永久失敗，分別需要哪個後續動作？'),
 'bucket-directory': ('blue','文件固定映射到二五六個桶，機器改變時哪一層目錄要更新？'),
 'hot-tenant-split': ('clay','單一租戶占四成工作，加入文件鍵後可把負載分到哪些桶？'),
 'route-move': ('violet','桶編號不變、擁有者已換人，舊路由如何找到新的權威位置？'),
 'deadline-admission': ('olive','只剩三百毫秒，等待加處理需要四百毫秒，入口應如何決定？'),
 'async-inflight': ('slate','每秒二百個十秒呼叫，省下執行緒後還要保存多少在途狀態？'),
 'telemetry-freshness': ('teal','最後一筆綠色樣本已是十分鐘前，現在應顯示健康還是資料過期？'),
})
EXTRA.update({'stairs-count': ('teal', '每次走一或兩階，最後一步的兩種來源如何相加？')})
EXTRA.update({
 'stakeholder-constraints': ('teal','先說清楚採用成本與維運限制，怎麼讓對方選擇試點、調整或退出？'),
 'decision-alignment': ('blue','雙方最強的理由都留下後，誰用哪套共同條件做出決定？'),
 'executive-brief': ('violet','要主管批准什麼、因此延後什麼，又在什麼條件下停止？'),
 'decision-ownership': ('olive','接手者可以獨立決定哪些事，跨過哪條風險邊界才需要升級？'),
 'incident-communication': ('clay','事故指揮、技術處置與對外更新，分別由誰承擔哪些資訊與動作？'),
 'adoption-outcomes': ('teal','試點前後的任務時間與支援成本變了多少，值得繼續、縮小或停止嗎？'),
 'strategy-horizons': ('blue','兩年的技術方向，如何分成可量測、可調整的採用與遷移關卡？'),
 'portfolio-investment': ('violet','每季的人力與現金限制，加上先後依賴及互斥選項，會留下哪個投資組合？'),
 'platform-contract': ('slate','新舊契約重疊期間如何轉接、回退，並由誰在期限前完成退出？'),
 'incident-roadmap': ('clay','這次事故的恢復證據，會如何改變下一季的優先順序與人力投入？'),
})
SCENE_PALETTES.update({key: value[0] for key,value in EXTRA.items()})
CAPTIONS.update({key: value[1] for key,value in EXTRA.items()})


def _draw_extra(scene, title):
    if scene not in EXTRA:
        return None
    d = Drawing(scene,title)
    def rows(labels, values, active=None):
        for i,(label,value) in enumerate(zip(labels,values)):
            y=47+i*38
            d.text(30,y+21,label,13,anchor='start')
            d.box(147,y,184,29,value,i==active,size=12)
    if scene=='assessment-map':
        d.tag('test one concept in three ways')
        for i,(label,value) in enumerate([('predict','[8, 3, 8] → ?'),('explain','why earliest index?'),('transfer','change ≥ to >')]):
            y=44+i*39;d.node(42,y+15,i+1,14,i==0);d.box(69,y,100,30,label,size=12);d.box(184,y,149,30,value,size=11);d.arrow(171,y+15,180,y+15)
        d.footer('evidence → next targeted practice')
    elif scene=='category-map':
        d.tag('choose by structure and operation')
        for x,y,w,h in [(22,39,149,57),(189,39,149,57),(22,108,149,57),(189,108,149,57)]: d.rect(x,y,w,h,d.paper)
        d.text(35,57,'array',11,anchor='start');d.cells([2,5,8],x=79,y=55,w=21,h=22,gap=4)
        d.text(202,57,'tree',11,anchor='start');d.line(291,55,266,78);d.line(291,55,316,78)
        for x,y in [(291,55),(266,78),(316,78)]:d.circle(x,y,5,d.accent,d.accent)
        d.text(35,126,'graph',11,anchor='start')
        for a,b in [((91,124),(116,146)),((116,146),(145,123)),((91,124),(145,123))]:d.line(*a,*b)
        for x,y in [(91,124),(116,146),(145,123)]:d.circle(x,y,5,d.accent,d.accent)
        d.text(202,126,'map',11,anchor='start');d.text(283,128,'key → value',11,mono=True);d.text(283,150,'7 → index 2',11,mono=True)
        d.footer('query · update · order · connectivity')
    elif scene=='professional-evidence':
        d.tag('make your reasoning inspectable')
        for x,label in [(23,'code + tests'),(194,'run + measure')]:d.box(x,48,143,38,label,size=13)
        d.arrow(168,67,190,67);d.arrow(265,91,265,115);d.box(194,119,143,35,'defend choices',size=12)
        d.box(23,119,143,35,'revise the work',True,size=12);d.arrow(190,137,171,137);d.arrow(94,114,94,91)
        d.footer('artifact → feedback → next revision')
    elif scene=='learning-route':
        d.tag('grow from a working foundation')
        d.box(25,48,129,37,'foundations',True);d.box(205,48,129,37,'guided practice');d.arrow(159,66,200,66)
        d.arrow(269,91,269,112);d.box(205,117,129,37,'build a project');d.box(25,117,129,37,'AI / Principal');d.arrow(199,135,160,135)
        d.footer('learn → apply → measure → lead')
    elif scene=='project-gallery':
        d.tag('projects with executable outcomes')
        for i,(label,detail) in enumerate([('service','queue + retry'),('autograd','graph + VJP'),('native','IR + deadline')]):
            x=22+i*113;d.rect(x,47,103,107,d.paper);d.text(x+51,71,label,13);d.text(x+51,136,detail,10,mono=True)
            if i==0:
                d.box(x+12,86,29,22,'Q',size=11);d.arrow(x+43,97,x+58,97);d.box(x+63,86,28,22,'W',True,size=11)
            elif i==1:
                for a,b in [((x+22,88),(x+51,109)),((x+80,88),(x+51,109))]: d.line(*a,*b)
                for xx,yy in [(x+22,88),(x+80,88),(x+51,109)]:d.circle(xx,yy,6,d.accent,d.accent)
            else:d.text(x+51,104,'4 + 3 → 7',12,mono=True)
        d.footer('build · test · inspect · improve')
    elif scene=='career-project':
        d.tag('one project, increasing responsibility')
        for i,(v,label) in enumerate([('v1','correctness'),('v2','performance'),('v3','adoption')]):
            x=22+i*114;d.box(x,53,92,38,v,i==2);d.text(x+46,121,label,12);d.text(x+46,145,['tests','measurements','handoff'][i],11,mono=True)
            if i<2:d.arrow(x+96,72,x+108,72)
        d.footer('keep the evidence from every revision')
    elif scene=='independent-handoff':
        d.tag('a new owner operates the project')
        d.box(25,50,123,44,'code + runbook',size=12);d.arrow(153,73,205,73);d.box(211,50,122,44,'new owner',True,size=13)
        for i,label in enumerate(['deploy','diagnose','recover']):d.box(25+i*106,123,96,30,label,size=12)
        d.arrow(272,98,272,115);d.footer('record what the owner can do unaided')
    elif scene=='range-bounds':
        d.tag('half-open interval [1, 3)');d.cells([3,-2,5,1],x=64,y=75,w=54,active=(1,2),labels=True)
        d.line(120,57,120,118,d.orange,3);d.line(238,57,238,118,d.orange,3);d.text(120,48,'left = 1',11);d.text(238,48,'right = 3',11);d.footer('length = 3 − 1 = 2')
    elif scene=='stable-filter':
        d.tag('remove 5; preserve relative order');d.cells([5,2,5,8],x=63,y=45,w=54,active=(1,3),labels=True);d.cells([2,8],x=122,y=122,w=54)
        d.arrow(149,106,149,116);d.arrow(267,106,208,116);d.footer('read every item; write only survivors')
    elif scene in ('budget-window','shortest-window'):
        shortest=scene=='shortest-window';d.tag('shortest sum ≥ 5' if shortest else 'longest sum ≤ 5 · nonnegative values')
        d.cells([2,1,3,1,1,2],x=23,y=77,w=47,active=(1,2) if not shortest else (2,3,4),labels=True)
        d.text(180,52,'2 + 1 + 3 = 6 → remove 2' if not shortest else '1 + 3 + 1 + 1 = 6 → remove 1',13)
        d.footer('sum = 4; window [1,3)' if not shortest else '3 + 1 + 1 = 5; length = 3')
    elif scene=='seen-repeat':
        d.tag('first repeated event');d.cells([8,3,8,3],x=65,y=49,w=52,active=(2,),labels=True)
        d.box(43,125,123,31,'seen = {8,3}',size=12);d.arrow(170,140,193,140);d.box(200,125,117,31,'repeat at 2',True,size=12);d.footer('query before inserting current value')
    elif scene=='pair-count':
        d.tag('equal-value pairs · i < j');d.cells([4,4,7,4,7],x=44,y=51,w=49,active=(0,1,3),labels=True)
        d.path('M69,110 Q69,143 231,143 Q231,143 231,110',d.accent,2);d.path('M123,110 Q123,130 231,130',d.orange,2)
        d.footer('third 4 adds 2 new pairs')
    elif scene=='complement-lookup':
        d.tag('two sum · target = 11');d.cells([9,2,7,4],x=65,y=48,w=52,active=(0,1),labels=True)
        d.box(25,126,141,31,'past: 9 → index 0',size=11);d.arrow(171,142,188,142);d.box(194,126,140,31,'need 11 − 2 = 9',True,size=11);d.footer('return (0,1), then stop')
    elif scene=='prefix-history':
        d.tag('count subarrays with sum = 3');d.cells([0,1,3,4,6],x=44,y=52,w=49,active=(2,4),labels=True)
        d.text(23,47,'P',12);d.box(50,126,117,31,'current P = 6',size=12);d.arrow(171,141,193,141);d.box(200,126,112,31,'look up 3',True,size=12);d.footer('P[j] − target = 6 − 3 = 3')
    elif scene=='prefix-index':
        d.tag('same prefix, different retained index');d.cells([0,1,0,1,3],x=44,y=49,w=49,active=(0,2,4),labels=True)
        d.path('M69,113 L69,133 L285,133 L285,113',d.accent,2);d.text(177,151,'longest: 4 − 0 = 4',12)
        d.text(180,181,'shortest: 4 − 2 = 2',12,mono=True)
    elif scene=='composite-key':
        d.tag('anagrams share a count tuple')
        for y,label in [(50,'arc'),(102,'car')]:d.box(22,y,67,30,label,size=13);d.arrow(94,y+15,140,92)
        d.box(147,73,189,37,'a:1 c:1 r:1',True,size=13);d.text(180,153,'arr → a:1 c:0 r:2',13,mono=True);d.footer('the key preserves relevant information')
    elif scene=='map-values':
        d.tag('same key, three different questions');rows(['exists?','how many?','first where?'],['set: {8,3}','count: 8 → 2','index: 8 → 0']);d.footer('stream: 8, 3, 8')
    elif scene=='query-before-write':
        d.tag('target = 8 · current value = 4')
        d.box(24,49,128,34,'past = {}',size=13);d.box(206,49,128,34,'need 4: absent',size=12);d.arrow(157,66,201,66)
        d.arrow(270,88,270,114);d.box(85,120,250,34,'then store 4 → index 0',True,size=13);d.footer('never use the current index twice')
    elif scene=='list-identity':
        d.tag('equal values, distinct node identities')
        for x,ident in [(71,'node A'),(180,'node B'),(289,'node C')]:d.node(x,85,'2',24,x==180);d.text(x,130,ident,12)
        d.arrow(98,85,152,85);d.arrow(207,85,260,85);d.footer('A.value == B.value; A is not B')
    elif scene=='fixed-gap':
        d.tag('delete the 2nd node from the end')
        xs=[35,106,177,248,319]
        for i,x in enumerate(xs):d.node(x,95,'D' if i==0 else i,18,i==3)
        for a,b in zip(xs,xs[1:]):d.arrow(a+21,95,b-23,95)
        d.text(177,53,'slow',12);d.arrow(177,59,177,72);d.text(319,53,'fast',12);d.arrow(319,59,319,72)
        d.path('M177,123 L177,139 L319,139 L319,123',d.orange,2);d.text(248,158,'gap = 2 links',12);d.footer('fast at tail → remove slow.next')
    elif scene=='list-merge':
        d.tag('merge two sorted linked lists')
        for y,values in [(57,[1,4]),(103,[2,3])]:
            for x,v in zip([65,137],values):d.node(x,y,v,16)
            d.arrow(84,y,116,y)
        d.arrow(161,79,199,79);d.text(270,62,'take min head',12);d.cells([1,2,3,4],x=201,y=88,w=27,h=30,gap=5,active=(0,))
        d.footer('advance only the list you took from')
    elif scene=='list-palindrome':
        d.tag('compare first half with reversed half');d.cells([1,2,2,1],x=64,y=48,w=54,active=(2,3))
        d.cells([1,2],x=65,y=118,w=54);d.cells([1,2],x=193,y=118,w=54,active=(0,1));d.text(180,104,'reverse right half',12)
        d.footer('compare pairs; restore the links')
    elif scene in ('brackets','bracket-error'):
        bad=scene=='bracket-error';d.tag('report the first mismatch' if bad else 'nested pairs close from the inside')
        d.cells(list('([)]' if bad else '([])'),x=64,y=43,w=54,active=(2,),labels=True)
        d.box(44,125,119,31,'stack: ( [',size=13);d.arrow(169,140,190,140);d.box(197,125,119,31,'error at 2' if bad else '] matches [',bad,size=12)
        d.footer('expected ], found )' if bad else 'pop [; next ) matches (')
    elif scene=='postfix':
        d.tag('reverse Polish: 8 3 − 2 ×');d.cells([8,3],x=41,y=60,w=51);d.arrow(157,77,187,77);d.box(194,61,123,31,'8 − 3 = 5',True,size=13)
        d.text(180,131,'pop right=3, then left=8',13,mono=True);d.footer('push 5; then 5 × 2 = 10')
    elif scene=='tree-levels':
        d.tag('one queue batch per tree level');pts=[(180,48),(98,100),(262,100),(57,145),(139,145),(221,145),(303,145)]
        for a,b in [(0,1),(0,2),(1,3),(1,4),(2,5),(2,6)]:d.line(*pts[a],*pts[b])
        for i,p in enumerate(pts):d.node(*p,i+1,14,i in (1,2))
        d.footer('[1] → [2,3] → [4,5,6,7]')
    elif scene=='graph-mark':
        d.tag('mark when discovered, before pushing');pts=[(45,93),(139,52),(139,135),(271,93)]
        for a,b in [(0,1),(0,2),(1,3),(2,3)]:d.node_arrow(pts[a],pts[b],19)
        for p,v in zip(pts,'SABD'):d.node(*p,v,17,v=='D')
        d.text(295,142,'seen D',11);d.footer('A discovers D; B sees it is marked')
    elif scene=='grid-bfs':
        d.tag('four-neighbor grid · # = blocked');grid=[[0,1,2,3],[1,'#','#',4],[2,3,4,5]]
        for r,row in enumerate(grid):
            for c,v in enumerate(row):d.box(73+c*54,40+r*41,47,34,v,v in (0,5),fill=d.soft if v=='#' else None,size=13)
        d.footer('distance grows one edge at a time')
    elif scene=='heap-topk':
        d.tag('keep the 3 largest values');d.cells([5,8,9],x=35,y=53,w=53,active=(0,));d.text(267,75,'new: 7',16)
        d.arrow(267,87,267,114);d.cells([7,8,9],x=35,y=120,w=53,active=(0,));d.text(267,142,'replace 5',13);d.footer('the min heap root is the cutoff')
    elif scene=='stable-priority':
        d.tag('priority queue key = (priority, order)');rows(['task A','task B','task C'],['(2,0)','(1,1)','(2,2)'],1);d.footer('serve B → A → C')
    elif scene=='kway-merge':
        d.tag('one heap candidate per sorted stream');rows(['stream A','stream B','stream C'],['2 → 7 → 9','1 → 4 → 8','3 → 5 → 6'],1);d.footer('heap {2,1,3}: emit 1, replace with 4')
    elif scene=='shortest-job':
        d.tag('jobs take 1, 2 and 5 time units')
        for y,vals in [(59,[5,2,1]),(116,[1,2,5])]:
            x=34
            for v in vals:d.box(x,y,v*32,28,v,vals[0]==1,size=12);x+=v*32
            d.text(314,y+20,'12' if vals[0]==5 else '4',13)
        d.text(313,44,'wait sum',10);d.footer('0+5+7 = 12; 0+1+3 = 4')
    elif scene=='reach-frontier':
        d.tag('maximum reachable index');d.cells([2,3,1,1,4],x=45,y=71,w=49,active=(1,),labels=True)
        d.path('M69,58 L69,45 L177,45 L177,58',d.orange,2);d.path('M123,132 L123,150 L285,150 L285,132',d.accent,2)
        d.footer('at i=1: max(2, 1+3) = 4')
    elif scene=='greedy-counterexample':
        d.tag('coin values 1, 3, 4 · target = 6')
        d.text(42,66,'greedy',12,anchor='start');d.cells([4,1,1],x=143,y=43,w=48,active=(0,));d.text(42,132,'optimal',12,anchor='start');d.cells([3,3],x=143,y=109,w=48,active=(0,1))
        d.footer('3 coins vs 2: test the objective')
    elif scene=='boolean-boundary':
        d.tag('find the first feasible answer');d.cells(['F','F','F','T','T','T'],x=26,y=74,w=47,active=(3,),labels=True);d.arrow(205,45,205,66);d.footer('false region | true region')
    elif scene=='answer-capacity':
        d.tag('weights [1,2,3,4] · finish in 2 days');rows(['capacity 5','capacity 6','capacity 7'],['[1,2] | [3] | [4]','[1,2,3] | [4]','[1,2,3] | [4]'],1);d.footer('first feasible capacity = 6')
    elif scene=='choose-undo':
        d.tag('backtracking keeps sibling states clean')
        d.box(126,43,108,31,'path = [1]',True,size=13);d.box(21,116,133,31,'[1,2]',size=13);d.box(206,116,133,31,'[1,3]',size=13)
        d.arrow(143,80,91,110);d.arrow(216,80,270,110);d.text(74,94,'push 2',10);d.text(278,94,'push 3',10);d.footer('after returning: pop → [1]')
    elif scene=='queens':
        d.tag('4 queens · one valid placement');cols=[1,3,0,2]
        for r in range(4):
            for c in range(4):d.box(101+c*39,36+r*32,33,27,'Q' if cols[r]==c else '',cols[r]==c,size=13)
        d.footer('distinct columns and both diagonals')
    elif scene=='knapsack':
        d.tag('0/1 item: weight 2, value 3');d.cells([0,0,3,3,3],x=44,y=60,w=49,active=(2,3,4),labels=True)
        d.arrow(285,133,124,133);d.text(204,155,'capacity decreases',12);d.footer('forward would reuse item: dp[4] = 6')
    elif scene=='lcs':
        d.tag('LCS of AB and AC');grid=[[0,0,0],[0,1,1],[0,1,1]]
        for r,row in enumerate(grid):
            for c,v in enumerate(row):d.box(129+c*40,52+r*34,34,28,v,r==2 and c==2,size=13)
        for i,v in enumerate(['∅','A','C']):d.text(146+i*40,43,v,12)
        for i,v in enumerate(['∅','A','B']):d.text(109,73+i*34,v,12)
        d.footer('equal: diagonal+1; else max(up,left)')
    elif scene=='stock-state':
        d.tag('one-day cooldown · yesterday → today')
        d.box(21,92,83,33,'rest',True,size=13);d.box(139,46,83,33,'hold',size=13);d.box(257,92,83,33,'sold',size=13)
        d.arrow(108,93,145,84);d.text(98,67,'buy −p',11);d.arrow(226,74,271,86);d.text(273,67,'sell +p',11)
        d.path('M298,130 L298,145 L62,145 L62,130',d.orange,2);d.arrow(62,138,62,130,d.orange);d.text(181,136,'cooldown day',11,d.orange)
        d.text(180,165,'wait: rest→rest / hold→hold',11);d.footer('buy only from rest; never from sold')
    elif scene=='digit-dp':
        d.tag('numbers ≤ 352 · prefix determines limit');d.box(23,60,76,40,'prefix 3',True,size=12);d.arrow(104,80,140,80);d.box(145,46,188,32,'next digit ≤ 5',size=12);d.box(145,117,188,32,'choose 4 → last 0..9',size=12);d.arrow(239,83,239,110);d.footer('tight becomes false after 34 < 35')
    elif scene=='binary-lifting':
        d.tag('ancestor distance 13 = 8 + 4 + 1')
        xs=[39,141,236,321]
        for x,v in zip(xs,[17,9,5,4]):d.node(x,99,v,18)
        for i,k in enumerate([8,4,1]):d.arrow(xs[i]+21,99,xs[i+1]-23,99);d.text((xs[i]+xs[i+1])/2,76,'↑'+str(k),12)
        d.footer('three jumps instead of thirteen')
    elif scene=='sparse-table':
        d.tag('range minimum · overlapping blocks');d.cells([8,3,7,2,6,5],x=26,y=74,w=47,active=(3,),labels=True)
        d.path('M26,57 L26,45 L229,45 L229,57',d.accent,3);d.path('M130,132 L130,147 L333,147 L333,132',d.orange,3)
        d.footer('min([8,3,7,2], [7,2,6,5]) = 2')
    elif scene=='heavy-light':
        d.tag('decompose a path into chain intervals');pts=[(180,44),(116,86),(70,130),(230,86),(275,130)]
        for a,b in [(0,1),(1,2),(0,3),(3,4)]:d.line(*pts[a],*pts[b],d.accent if a in (0,1) and b in (1,2) else d.orange,4)
        for i,p in enumerate(pts):d.node(*p,'ABCDE'[i],14)
        d.footer('C → A → E = chain CBA + chain DE')
    elif scene=='orientation':
        d.tag('cross(B−A, C−A)');pts=[(54,143),(220,143),(154,53)]
        d.node_arrow(pts[0],pts[1],18);d.node_arrow(pts[1],pts[2],18)
        for p,v in zip(pts,'ABC'):d.node(*p,v,16)
        d.text(271,64,'positive',13);d.text(271,86,'left turn',13);d.footer('(4,0) × (2,3) = 12 > 0')
    elif scene=='interval-merge':
        d.tag('merge overlapping closed intervals')
        for y,a,b in [(49,1,4),(85,3,6),(131,1,6)]:
            x=36+a*40;d.box(x,y,(b-a)*40,24,f'[{a},{b}]',y==131,size=12)
        d.arrow(195,113,195,125);d.footer('[1,4] ∪ [3,6] = [1,6]')
    elif scene=='bridge-edge':
        d.tag('bridge: remove an edge, disconnect graph');pts=[(44,68),(44,137),(115,103),(245,103),(316,68),(316,137)]
        for a,b in [(0,1),(1,2),(2,0),(3,4),(4,5),(5,3)]:d.line(*pts[a],*pts[b],d.soft,3)
        d.line(*pts[2],*pts[3],d.red,3,dash='6 5')
        for i,p in enumerate(pts):d.node(*p,'ABCDEF'[i],14)
        d.text(180,82,'remove C—D',11,d.red);d.footer('two connected components remain')
    elif scene=='load-balancing':
        d.tag('parallel workers share incoming requests');d.box(22,80,93,40,'router',True,size=14)
        for y,label in [(41,'worker A'),(89,'worker B'),(137,'worker C')]:
            d.arrow(121,100,217,y+14);d.box(224,y,111,30,label,size=12)
        d.footer('route each request to a healthy worker')
    elif scene=='bst-bounds':
        d.tag('BST validity inherits ancestor bounds');pts=[(180,50),(99,106),(261,106),(218,149)]
        for a,b in [(0,1),(0,2),(2,3)]:d.line(*pts[a],*pts[b],d.soft,3)
        for i,(p,v) in enumerate(zip(pts,[10,5,15,6])):d.node(*p,v,16,i==3)
        d.text(283,155,'6 ≤ 10',12,d.red);d.text(273,72,'must be >10',11);d.footer('left of 15, but still right of 10')
    elif scene=='heap-repair':
        d.tag('insert 1; sift upward')
        for offset,vals in [(0,[2,5,3,1]),(183,[1,2,3,5])]:
            pts=[(86+offset,53),(45+offset,98),(127+offset,98),(25+offset,145)]
            for a,b in [(0,1),(0,2),(1,3)]:d.line(*pts[a],*pts[b])
            for p,v in zip(pts,vals):d.node(*p,v,14,v==1)
        d.arrow(154,96,197,96);d.footer('swap with parent until heap order holds')
    elif scene=='upper-bound':
        d.tag('lower_bound vs upper_bound · target 3');d.cells([1,3,3,3,7,9],x=26,y=77,w=47,active=(1,4),labels=True)
        d.text(101,47,'first ≥3',12);d.arrow(101,53,101,69);d.text(257,47,'first >3',12);d.arrow(257,53,257,69);d.footer('equal range = [1,4); count = 3')
    elif scene=='label-window':
        d.tag('at most 2 distinct labels');d.cells(list('ABACB'),x=44,y=71,w=49,active=(2,3),labels=True)
        d.text(180,47,'A B A + C → 3 labels',13);d.footer('drop A, then B → window AC')
    elif scene=='problem-structure':
        d.tag('exponential search depends on structure')
        rows(['20 choices','40 choices','small parameter k'],['2²⁰ candidates','split: 2 × 2²⁰','try f(k) × poly(n)']);d.footer('bound input size; inspect constraints')
    elif scene=='limited-hops':
        d.tag('at most 2 edges to destination');pts=[(41,100),(143,54),(245,100),(319,147)]
        for a,b,w in [(0,1,1),(1,2,1),(0,2,4),(2,3,1)]:
            d.node_arrow(pts[a],pts[b],17,d.orange if (a,b)==(0,2) else d.accent);d.text((pts[a][0]+pts[b][0])/2,(pts[a][1]+pts[b][1])/2-9,w,11)
        for p,v in zip(pts,'SABT'):d.node(*p,v,15)
        d.footer('S→B→T costs 5; cheap B used 2 hops')
    elif scene=='multi-pattern':
        d.tag('patterns he and she share a suffix')
        pts=[(33,93),(115,49),(198,49),(281,49),(115,137),(198,137)]
        for a,b,char in [(0,1,'s'),(1,2,'h'),(2,3,'e'),(0,4,'h'),(4,5,'e')]:d.node_arrow(pts[a],pts[b],13);d.text((pts[a][0]+pts[b][0])/2,(pts[a][1]+pts[b][1])/2-9,char,12)
        for i,p in enumerate(pts):d.node(*p,i,11,i in (3,5))
        d.arrow(278,64,210,120,d.orange,1.5,dash='4 3');d.text(284,115,'failure',11,d.orange);d.footer('on she: report she and suffix he')
    elif scene=='suffix-automaton':
        d.tag('substring automaton of ab');pts=[(52,85),(180,85),(308,85)]
        for i in range(2):d.node_arrow(pts[i],pts[i+1],22);d.text(116+i*128,68,'ab'[i],14)
        d.path('M52,109 Q180,180 308,110',d.orange,2);d.arrow(306,117,308,109,d.orange);d.text(180,147,'b',14,d.orange)
        for i,p in enumerate(pts):d.node(*p,i,19,i>0)
        d.footer('state 1: endpos {1}; state 2: {2}')
    elif scene=='equal-mean-risk':
        d.tag('equal expectation, different variance')
        d.text(79,42,'fixed return',12);d.text(254,42,'lottery return',12)
        d.arrow(26,144,134,144,d.ink,1.5);d.arrow(169,144,338,144,d.ink,1.5)
        d.rect(67,66,24,78,d.accent);d.text(79,162,'0.5',12);d.text(79,60,'100%',10)
        for x,label,prob,height in [(190,'−3','25%',19.5),(254,'0','50%',39),(318,'5','25%',19.5)]:
            d.rect(x-10,144-height,20,height,d.orange);d.text(x,162,label,12);d.text(x,138-height,prob,10)
        d.footer('mean = 0.5; variance = 0 vs 8.25')
    elif scene=='zero-one-bfs':
        d.tag('edge weights are only 0 or 1');d.box(128,43,104,31,'current u',True,size=13)
        d.box(23,111,127,34,'0-edge: front',size=12);d.box(210,111,127,34,'1-edge: back',size=12);d.arrow(146,80,89,104);d.arrow(215,80,274,104)
        d.footer('deque: [distance d ... distance d+1]')
    elif scene=='a-star':
        d.tag('choose the lowest f = g + h')
        rows(['candidate A','candidate B','goal'],['g=2, h=5 → f=7','g=4, h=1 → f=5','h=0; g is path cost'],1);d.footer('h is a lower bound on remaining cost')
    elif scene=='floyd-warshall':
        d.tag('allow B as an intermediate vertex');pts=[(49,123),(180,53),(311,123)]
        for a,b,w in [(0,1,3),(1,2,2),(0,2,9)]:d.node_arrow(pts[a],pts[b],20,d.orange if (a,b)==(0,2) else d.accent);d.text((pts[a][0]+pts[b][0])/2,(pts[a][1]+pts[b][1])/2-10,w,13)
        for p,v in zip(pts,'ABC'):d.node(*p,v,18)
        d.footer('d[A,C] = min(9, 3+2) = 5')
    elif scene=='parallel-bridges':
        d.tag('edge identity matters in a multigraph');pts=[(56,96),(180,96),(304,96)]
        d.path('M76,86 Q118,35 160,86',d.accent,2);d.path('M76,106 Q118,157 160,106',d.accent,2);d.line(202,96,282,96,d.red,2,dash='5 4')
        for p,v in zip(pts,'ABC'):d.node(*p,v,18)
        d.text(118,45,'edge 1',12);d.text(118,153,'edge 2',12);d.text(247,76,'bridge',12,d.red);d.footer('remove A—B once: the other edge remains')
    elif scene=='problem-framing':
        d.tag('turn an ambiguous goal into a test')
        for y,label,detail in [(45,'outcome','reduce failed checkouts'),(85,'hypothesis','timeout drives abandonment'),(125,'test','trace failures by step')]:
            d.box(22,y,99,29,label,size=12);d.arrow(126,y+14,145,y+14);d.box(152,y,186,29,detail,size=11)
        d.footer('what observation would falsify it?')
    elif scene=='job-race':
        d.tag('job D · atomic terminal transition')
        d.box(22,76,80,35,'queued',size=13);d.box(137,76,82,35,'running',True,size=13)
        d.arrow(106,93,132,93);d.text(119,70,'claim',11)
        d.box(257,43,82,35,'succeeded',size=12);d.box(257,118,82,35,'cancelled',size=12)
        d.arrow(223,86,252,61);d.arrow(223,103,252,135)
        d.text(281,36,'complete',11);d.text(281,111,'cancel',11)
        d.text(62,62,'submit',11);d.text(126,145,'first commit wins',12,d.accent)
        d.footer('CAS: running → one terminal state')
    elif scene=='lease-redelivery':
        d.tag('job D · crash after commit, before ACK')
        for x,label in [(22,'W1 claims D'),(130,'commit result'),(238,'W1 crashes')]:d.box(x,48,100,33,label,size=11)
        d.arrow(125,64,127,64);d.arrow(233,64,235,64)
        d.text(180,101,'lease expires → redeliver D',12,d.orange)
        for x,label in [(22,'W2 claims D'),(130,'result exists'),(238,'return + ACK')]:d.box(x,120,100,33,label,x==130,size=11)
        d.arrow(125,136,127,136);d.arrow(233,136,235,136)
        d.footer('job D keeps one committed result')
    elif scene=='hosting-models':
        d.tag('what shares the operating-system kernel?')
        labels=['physical','VMs','containers','functions']
        for i,label in enumerate(labels):
            x=14+i*86;d.text(x+38,48,label,11);d.rect(x,59,76,101,d.paper)
        d.box(20,69,64,24,'app',size=11);d.box(20,99,64,23,'OS',size=11);d.box(20,128,64,23,'hardware',True,size=10)
        for x in [106,141]:d.box(x,69,29,22,'app',size=10);d.box(x,96,29,22,'OS',size=10)
        d.box(106,128,64,23,'hypervisor',True,size=10)
        for x in [192,227]:d.box(x,69,29,24,'app',size=10)
        d.box(192,101,64,22,'isolation',size=10);d.box(192,128,64,23,'one kernel',True,size=10)
        d.box(278,69,64,24,'event → fn',size=10);d.box(278,101,64,22,'runtime',size=10);d.box(278,128,64,23,'provider',True,size=10)
        d.footer('OS boundary · kernel sharing · lifecycle')
    elif scene=='queue-fanout':
        d.tag('one job owner · one copy per subscription')
        d.text(88,48,'work queue',12);d.text(272,48,'pub / sub',12);d.line(180,43,180,165,d.soft,1)
        d.box(22,78,52,29,'D',True,size=13)
        for i,label in enumerate(['W1','W2','W3']):
            y=57+i*38;d.box(116,y,49,27,label,i==1,size=12)
        d.arrow(78,92,111,107);d.text(70,156,'D → W2 only',11)
        d.box(196,78,49,29,'done',True,size=11)
        for i,label in enumerate(['search','notify','audit']):
            y=57+i*38;d.box(285,y,62,27,label,size=11);d.arrow(248,92,280,y+13)
        d.footer('compete for work · fan out an event')
    elif scene=='inflight-budget':
        d.tag('steady state · N = arrival rate × wait')
        d.box(24,47,135,38,'1,000 requests/s',size=13);d.box(201,47,135,38,'2 s I/O wait',size=13);d.text(180,72,'×',20)
        for i in range(20):
            x=38+(i%10)*29;y=107+(i//10)*23;d.rect(x,y,22,16,d.accent if i%3==0 else d.soft,d.soft,3)
        d.text(180,163,'2,000 in flight',16,d.accent)
        d.footer('async releases threads; N stays 2,000')
    elif scene=='schema-compat':
        d.tag('rename name → title · keep a rollback path')
        d.text(24,49,'v1: {name}',12,anchor='start',mono=True);d.text(174,49,'v2: {name,title}',12,anchor='start',mono=True)
        d.text(184,73,'writer v1',11);d.text(282,73,'writer v2',11)
        for y,label in [(85,'reader v1'),(121,'reader v2')]:d.text(25,y+22,label,12,anchor='start')
        for x,y,label in [(139,85,'read name'),(237,85,'forward ✓'),(139,121,'backward ✓'),(237,121,'read title')]:d.box(x,y,94,30,label,size=11)
        d.footer('read either; write both during rollout')
    elif scene=='stale-refill':
        d.tag('cache-aside · an old read returns late')
        for x,label in [(55,'reader'),(180,'database'),(305,'cache')]:d.text(x,47,label,12);d.line(x,55,x,161,d.soft,1.5)
        d.arrow(58,69,176,69);d.text(117,63,'read v1',11)
        d.text(180,96,'write v2',11,d.accent);d.arrow(185,101,301,101);d.text(249,94,'invalidate',11)
        d.arrow(176,123,58,123,d.orange);d.text(117,117,'old v1 arrives',11,d.orange)
        d.arrow(58,148,301,148,d.red);d.text(181,143,'refill v1 after invalidation',11,d.red)
        d.footer('guard refill with a version boundary')
    elif scene=='wake-recheck':
        d.tag('condition variable · hold the same lock')
        d.box(22,53,91,34,'Q is empty',size=12);d.box(137,53,84,34,'wait()',True,size=12);d.box(247,53,91,34,'wake + lock',size=11)
        d.arrow(117,70,132,70);d.arrow(225,70,242,70)
        d.box(129,120,111,33,'recheck Q',True,size=13);d.arrow(292,92,245,130)
        d.path('M129,136 L67,136 L67,91',d.orange,2);d.arrow(67,101,67,91,d.orange);d.text(79,124,'empty',11,d.orange)
        d.arrow(244,136,273,136);d.box(277,120,61,33,'pop',size=12);d.text(307,166,'has item',11)
        d.footer('while empty: wait(); then pop()')
    elif scene=='bounded-pool':
        d.tag('8 running slots + 4 waiting slots')
        d.text(83,48,'running',12);d.text(237,48,'bounded queue',12)
        for i in range(8):d.box(24+(i%4)*29,60+(i//4)*32,23,25,i+1,True,size=11)
        for i in range(4):d.box(180+i*38,76,31,28,i+9,size=12)
        d.arrow(172,90,148,90);d.box(221,124,116,30,'job 13: reject',size=12)
        d.text(88,147,'8 workers',13,d.accent);d.footer('at most 12 admitted unfinished jobs')
    elif scene=='straggler-barrier':
        d.tag('map tasks finish before reduce can start')
        x0=80;scale=24
        for i,(label,seconds) in enumerate([('A',2),('B',3),('C',8)]):
            y=51+i*35;d.text(48,y+17,label,12);d.rect(x0,y,seconds*scale,23,d.accent if i==2 else d.soft,d.soft,4);d.text(x0+seconds*scale+13,y+17,f'{seconds}s',11,anchor='start')
        d.line(282,43,282,157,d.orange,2,dash='4 3');d.text(311,54,'barrier',11,d.orange)
        d.arrow(285,145,321,145);d.text(315,165,'reduce',11)
        d.footer('completion = max(2, 3, 8) = 8 s')
    elif scene=='lsm-amplification':
        d.tag('overwrite example · k:v1 → v2 → v3')
        d.text(91,49,'B-tree leaf',13);d.text(262,49,'LSM sorted runs',13)
        d.box(25,61,132,35,'... k:v3 ...',True,size=12)
        for i,label in enumerate(['k:v3','k:v2','k:v1']):d.box(196+i*49,61,44,35,label,i==0,size=11)
        d.text(91,117,'read one target leaf',11);d.text(262,117,'3 candidate runs',11)
        d.text(91,140,'rewrite a whole page',11);d.text(262,140,'merge rewrites keys',11)
        d.text(91,163,'page free space',11);d.text(262,163,'3 versions → 1',11)
        d.footer('compare read, write and space amplification')
    elif scene=='write-durability':
        d.tag('write() return and fsync() completion')
        d.box(22,56,82,37,'process',size=13);d.box(140,56,81,37,'page cache',True,size=12);d.box(257,56,81,37,'disk',size=13)
        d.arrow(108,74,135,74);d.arrow(225,74,252,74);d.text(123,52,'write',11);d.text(239,52,'flush',11)
        d.text(180,115,'RAM · dirty page',12,d.orange);d.text(297,115,'stable page',12,d.green)
        d.box(23,135,151,28,'write returns at cache',size=11);d.box(187,135,151,28,'fsync waits for storage',size=11)
        d.footer('power loss boundary: RAM → stable media')
    elif scene=='write-skew':
        d.tag('snapshot isolation · at least one on call')
        d.box(76,42,208,27,'snapshot: A = on, B = on',True,size=12)
        d.arrow(121,73,91,87);d.arrow(239,73,269,87)
        d.box(22,92,145,33,'T1 sees B on',size=12);d.box(193,92,145,33,'T2 sees A on',size=12)
        d.text(94,148,'writes A = off',12);d.text(266,148,'writes B = off',12)
        d.footer('both commit → A off + B off → violated')
    elif scene=='dns-ttl':
        d.tag('DNS update · cached answer lives to expiry')
        d.arrow(35,145,329,145,d.ink,1.5)
        for x,label in [(42,'0 s'),(134,'20 s'),(316,'60 s')]:d.line(x,138,x,151,d.ink,1);d.text(x,168,label,11)
        d.box(24,48,131,31,'resolve → IP A',size=12);d.text(90,96,'TTL = 60 s',12)
        d.box(183,48,152,31,'DNS now says IP B',True,size=12);d.text(258,96,'changed at t = 20 s',11)
        d.path('M42,124 L310,124',d.orange,4);d.text(180,118,'cached clients still use A',12,d.orange)
        d.footer('at expiry, the next lookup can return B')
    elif scene=='ready-endpoints':
        d.tag('registration and readiness are separate')
        d.box(22,56,91,34,'new instance',size=12);d.box(137,56,84,34,'registered',size=11);d.box(247,56,91,34,'ready',True,size=13)
        d.arrow(117,73,132,73);d.arrow(225,73,242,73)
        d.text(180,112,'warmup / health check',12,d.orange)
        d.box(22,133,129,29,'client → endpoints',size=11);d.box(211,133,127,29,'ready instances',True,size=12);d.arrow(155,147,206,147)
        d.footer('add on readiness; remove before drain')
    elif scene=='peer-lookup':
        d.tag('each peer knows a few routing neighbors')
        pts=[(51,111),(135,60),(226,62),(309,112),(184,141)]
        for a,b in [(0,1),(1,2),(2,3),(1,4),(4,3)]:d.node_arrow(pts[a],pts[b],19,d.accent if (a,b) in [(0,1),(1,2),(2,3)] else d.soft,2)
        for p,label in zip(pts,['A','B','C','D','E']):d.node(*p,label,17,label=='D')
        d.text(50,76,'query k',11);d.text(306,151,'owns k',11,d.accent)
        d.footer('A → B → C → D; return the value of k')
    elif scene=='push-modes':
        d.tag('polling · server events · duplex messages')
        for i,label in enumerate(['poll','SSE','WebSocket']):
            x=20+i*115;d.text(x+46,48,label,12);d.text(x+10,70,'C',11);d.text(x+83,70,'S',11);d.line(x+10,77,x+10,157,d.soft,1);d.line(x+83,77,x+83,157,d.soft,1)
        for y in [86,119]:d.arrow(32,y,99,y,d.accent,1.5);d.arrow(99,y+13,32,y+13,d.soft,1.5)
        for y in [90,116,142]:d.arrow(214,y,147,y,d.accent,1.5)
        d.arrow(262,90,329,90,d.accent,1.5);d.arrow(329,116,262,116,d.accent,1.5);d.arrow(262,142,329,142,d.accent,1.5)
        d.footer('repeat requests · server→client · both ways')
    elif scene=='notify-read':
        d.tag('event is a hint; read the current version')
        for x,label in [(53,'server'),(180,'browser'),(307,'API / DB')]:d.text(x,48,label,12);d.line(x,57,x,162,d.soft,1)
        d.arrow(57,77,176,77);d.text(117,70,'D changed',11)
        d.arrow(184,111,303,111);d.text(244,104,'GET /jobs/D',11)
        d.arrow(303,146,184,146);d.text(245,139,'current v7',12,d.accent)
        d.footer('duplicate or old hints → fresh state')
    elif scene=='delivery-outcome':
        d.tag('accepted → durable result → user outcome')
        for x,label in [(22,'API accepted'),(130,'result stored'),(238,'user fetched')]:d.box(x,55,100,35,label,x==238,size=11)
        d.arrow(125,72,127,72);d.arrow(233,72,235,72)
        for x,label in [(72,'job ID'),(180,'result v7'),(288,'usable output')]:d.text(x,116,label,12)
        d.path('M27,140 L27,151 L333,151 L333,140',d.accent,2);d.text(180,142,'measure the whole user journey',12)
        d.footer('success = usable result before deadline')
    elif scene=='timeout-unknown':
        d.tag('10 s timeout · two possible server states')
        for y,label in [(57,'client'),(100,'case A'),(144,'case B')]:d.text(22,y+4,label,12,anchor='start');d.line(89,y,336,y,d.soft,2)
        d.line(267,40,267,159,d.red,2,dash='4 3');d.text(302,45,'deadline',11,d.red)
        d.rect(102,91,127,18,d.accent,d.accent,3);d.circle(234,100,4,d.accent,d.accent);d.text(165,84,'done; reply lost',11)
        d.rect(102,135,198,18,d.orange,d.orange,3);d.text(171,128,'still running',11,d.orange)
        d.text(102,165,'0 s',11);d.text(267,165,'10 s',11,d.red);d.text(300,165,'12 s',11)
        d.footer('completion unknown → query by job ID')
    elif scene=='generation-fence':
        d.tag('ownership handoff advances a generation')
        d.box(22,51,121,34,'old W · epoch 7',size=12);d.box(217,51,121,34,'new W · epoch 8',True,size=12)
        d.box(105,121,150,36,'store: current = 8',True,size=12)
        d.arrow(83,91,141,115,d.red);d.arrow(278,91,220,115,d.green)
        d.text(71,111,'7: reject',11,d.red);d.text(292,111,'8: accept',11,d.green)
        d.footer('every write must carry the owner epoch')
    elif scene=='scale-lag':
        d.tag('100 jobs/s in · 60 jobs/s ready capacity')
        d.arrow(52,146,326,146,d.ink,1.5);d.arrow(52,146,52,47,d.ink,1.5)
        d.path('M52,146 L283,64',d.accent,3);d.line(283,52,283,150,d.orange,1.5,dash='4 3')
        d.text(47,165,'0',11);d.text(283,165,'120 s',11);d.text(109,47,'queued jobs',12)
        d.text(223,53,'4,800',15,d.accent);d.text(173,117,'+40 jobs each second',12)
        d.footer('(100 − 60) × 120 = 4,800 before ready')
    elif scene=='desired-capacity':
        d.tag('controllers publish a desired total')
        d.box(22,47,133,32,'controller A: 20',size=12);d.box(205,47,133,32,'controller B: 20',size=12)
        d.arrow(91,84,146,105);d.arrow(270,84,214,105)
        d.box(112,111,136,32,'desired = 20',True,size=14)
        d.text(180,164,'10 ready + 4 starting → create 6',12)
        d.footer('reconcile current state toward one total')
    elif scene=='ingress-validation':
        d.tag('validate document_id before expensive work')
        d.box(22,61,89,34,'request',size=13);d.box(137,61,86,34,'validate',True,size=13);d.arrow(115,78,132,78)
        d.arrow(227,78,251,78);d.box(256,61,82,34,'download',size=12);d.text(240,59,'valid',11)
        d.arrow(180,100,180,122,d.red);d.box(112,127,136,32,'400 · missing ID',size=12);d.text(263,117,'invalid',11,d.red)
        d.footer('bad input stops before network and I/O')
    elif scene=='isolated-pools':
        d.tag('reserve capacity for independent work')
        d.rect(22,47,150,110,d.paper);d.rect(188,47,150,110,d.paper)
        d.text(97,70,'mail pool',13);d.text(263,70,'status pool',13)
        for i in range(8):d.rect(38+(i%4)*30,84+(i//4)*24,21,16,d.orange,d.orange,3)
        for i in range(8):d.rect(204+(i%4)*30,84+(i//4)*24,21,16,d.accent if i<2 else d.soft,d.soft,3)
        d.text(97,145,'180 / 180 busy',12,d.orange);d.text(263,145,'5 / 20 busy',12,d.accent)
        d.footer('mail stalls; status retains its 20 slots')
    elif scene=='shuffle-subsets':
        d.tag('8 workers · each tenant receives 2')
        for i in range(8):
            x=37+i*41;d.circle(x,63,13,d.red if i<2 else d.paper,d.red if i<2 else d.accent);d.text(x,68,i+1,12,d.paper if i<2 else d.ink)
        for x,label,pair,color in [(70,'A',[1,2],d.red),(180,'B',[2,3],d.orange),(290,'C',[5,7],d.accent)]:
            d.box(x-40,121,80,29,label,size=13)
            for n in pair:d.line(37+(n-1)*41,80,x,116,color,1.5)
        d.text(70,168,'both hit',11,d.red);d.text(180,168,'one hit',11,d.orange);d.text(290,168,'unaffected',11,d.accent)
        d.footer('A overloads {1,2}; overlap sets the impact')
    elif scene=='fanout-tail':
        d.tag('100 independent dependencies · wait for all')
        for i in range(100):
            x=29+(i%20)*15;y=50+(i//20)*15;d.rect(x,y,10,10,d.orange if i==73 else d.soft,d.orange if i==73 else d.soft,2,1)
        d.text(180,143,'each has 1% chance of being slow',12)
        d.footer('P(any slow) = 1 − 0.99¹⁰⁰ ≈ 63.4%')
    elif scene=='latency-decisions':
        d.tag('the same 5 s delay changes different decisions')
        for y,label,decision in [(45,'payment fraud','block before charge'),(85,'search index','show update as pending'),(125,'daily report','wait for complete batch')]:
            d.box(22,y,115,29,label,size=12);d.arrow(142,y+14,157,y+14);d.box(163,y,175,29,decision,size=11)
        d.footer('set the deadline at the business decision')
    elif scene=='fraud-base-rate':
        d.tag('10M transactions · prevalence = 0.1%')
        d.text(184,52,'flagged',12);d.text(286,52,'not flagged',12)
        d.text(22,82,'fraud',12,anchor='start');d.text(22,126,'normal',12,anchor='start')
        for x,y,value,active in [(135,62,'8,000 TP',True),(239,62,'2,000 FN',False),(135,106,'99,900 FP',False),(239,106,'9,890,100 TN',False)]:d.box(x,y,99,34,value,active,size=11)
        d.text(180,162,'107,900 reviews · precision ≈ 7.41%',12,d.accent)
        d.footer('80% recall · 1% false-positive rate')
    elif scene=='feature-time':
        d.tag('5-minute count at prediction time 12:00')
        d.text(24,47,'event time',11,anchor='start');d.text(160,47,'available',11);d.text(288,47,'count?',11)
        for i,(event,seen,include) in enumerate([('11:54','11:54',False),('11:57','11:58',True),('11:59','12:02',False),('12:01','12:01',False)]):
            y=55+i*27;d.box(24,y,98,23,event,size=12);d.box(143,y,98,23,seen,size=12);d.box(263,y,72,23,'yes' if include else 'no',include,size=12)
        d.footer('11:55 < event ≤ 12:00; available ≤ 12:00')
    elif scene=='model-canary':
        d.tag('quality gate on the same labeled cohort')
        d.box(22,72,77,34,'traffic',size=13);d.box(168,44,92,32,'v1 · 95%',size=13);d.box(168,113,92,32,'v2 · 5%',True,size=13)
        d.arrow(103,84,163,60);d.arrow(103,94,163,129)
        d.text(302,64,'96% pass',11,d.green);d.text(302,132,'88% pass',11,d.red)
        d.path('M214,149 L214,163 L57,163 L57,110',d.orange,2);d.arrow(57,120,57,110,d.orange);d.text(127,157,'rollback v2',11,d.orange)
        d.footer('quality drifts → route traffic back to v1')
    elif scene=='agent-budget':
        d.tag('route by task; bound the retry path')
        d.box(22,71,76,35,'100 tasks',size=12);d.box(158,43,178,32,'80% small · $0.01/task',size=11);d.box(158,109,178,32,'20% large · $0.10/task',True,size=11)
        d.arrow(102,82,153,59);d.arrow(102,98,153,125)
        d.text(222,96,'base cost = $2.80 / 100',12)
        d.text(180,163,'10% retry once at $0.10 → +$1.00',12,d.orange)
        d.footer('expected $3.80 / 100 · retry limit = 1')
    elif scene=='architecture-planes':
        d.tag('online / offline × data / control')
        d.text(119,47,'data plane',12);d.text(292,47,'control plane',12)
        d.text(22,65,'online request',11,anchor='start');d.box(22,72,194,31,'auth → retrieve → infer',size=12);d.box(247,72,91,31,'route v7',True,size=12)
        d.text(22,126,'offline build',11,anchor='start');d.box(22,133,194,31,'docs → index; data → train',size=11);d.box(247,133,91,31,'approve v7',True,size=11)
        d.arrow(243,87,221,87,d.orange,1.5,dash='3 3');d.arrow(292,128,292,108,d.orange,1.5,dash='3 3')
        d.arrow(206,128,206,108,d.accent,1.5);d.arrow(221,148,243,148,d.accent,1.5)
        d.footer('solid: artifacts · dashed: version policy')
    elif scene=='durable-accept':
        d.tag('two completion points · accept and finish')
        for x,label in [(22,'S: original'),(130,'Q: job/outbox'),(238,'A: accepted')]:d.box(x,48,100,32,label,x<238,size=11)
        d.arrow(125,64,127,64);d.arrow(233,64,235,64)
        d.text(73,101,'durable',11);d.text(180,101,'durable',11)
        d.arrow(180,106,180,122);d.box(130,127,100,31,'R: saved result',True,size=11);d.box(238,127,100,31,'D: done',size=12);d.arrow(233,142,235,142)
        d.box(22,127,100,31,'restart: ?',size=12)
        d.footer('after a crash, which state resumes?')
    elif scene=='work-count':
        d.tag('i = 1..5; j = 0..i−1')
        for r in range(5):
            d.text(70,51+r*24,r+1,11)
            for c in range(5):d.box(100+c*31,36+r*24,24,19,'1' if c<=r else '·',c<=r,size=10)
        d.text(290,98,'visits',12);d.footer('how many visits when n changes?')
    elif scene=='two-scans':
        d.tag('two separate scans · n = 4')
        for y,label in [(49,'scan 1'),(115,'scan 2')]:d.text(58,y+22,label,12);d.cells([1,1,1,1],x=112,y=y,w=47,h=31,active=(0,1,2,3))
        d.footer('two loops; each visits n items')
    elif scene=='doubling-work':
        d.tag('n = 8 · step doubles after each pass')
        for i,(step,count) in enumerate([(1,8),(2,4),(4,2),(8,1)]):
            y=43+i*29;d.text(28,y+16,'step '+str(step),12,anchor='start')
            for j in range(count):d.rect(102+j*26,y,20,18,d.accent,None,3)
            d.text(329,y+15,count,12)
        d.footer('ceil(8/1)+ceil(8/2)+ceil(8/4)+1 = 15')
    elif scene=='stairs-count':
        d.tag('steps of 1 or 2 · count ordered paths')
        d.cells([1,1,2,3,5],x=44,y=77,w=49,active=(2,3,4),labels=True)
        d.path('M177,64 Q230,36 285,64',d.orange,2);d.arrow(280,59,285,64,d.orange)
        d.arrow(239,129,280,129);d.text(180,152,'ways[4] = ways[3] + ways[2]',12)
        d.footer('3 + 2 = 5 ways; ways[0] = 1')
    elif scene=='chat-delivery':
        d.tag('persisted messages · reconnect cursor')
        d.box(22,51,73,33,'sender A',size=12);d.box(126,51,110,33,'log: seq 42',True,size=12);d.box(267,51,71,33,'online B',size=11)
        d.arrow(99,67,121,67);d.arrow(241,67,262,67)
        d.text(73,110,'C reconnects',12);d.text(73,131,'cursor 41',11)
        d.box(130,128,106,31,'seq > cursor',size=11);d.box(258,128,80,31,'C gets 42',True,size=11)
        d.arrow(181,89,181,123);d.arrow(241,143,253,143)
        d.footer('store once; fan out; replay by cursor')
    elif scene=='request-admission':
        d.tag('now = 3 · token budget 8 · active limit 2')
        d.text(48,48,'job',11);d.text(112,48,'tokens',11);d.text(175,48,'deadline',11);d.text(278,48,'decision',11)
        for i,(job,tokens,deadline,decision,selected) in enumerate([('A',6,2,'expired',False),('B',5,5,'admit',True),('C',4,7,'skip: 3 left',False),('D',3,8,'admit',True)]):
            y=56+i*27;d.box(28,y,40,22,job,selected,size=12);d.text(112,y+16,tokens,12);d.text(175,y+16,deadline,12);d.text(278,y+16,decision,11,d.accent if selected else d.ink)
        d.footer('B + D: 8 tokens, 2 active; keep scanning')
    elif scene=='leaf-sum':
        d.tag('include a node only when both children end')
        pts=[(180,53),(105,96),(255,96),(62,143),(148,143)]
        for a,b in [(0,1),(0,2),(1,3),(1,4)]:d.node_arrow(pts[a],pts[b],18)
        for i,(p,value) in enumerate(zip(pts,[5,3,8,2,4])):d.node(*p,value,17,i in (2,3,4))
        d.footer('leaf sum = 2 + 4 + 8 = 14; empty = 0')
    elif scene=='numpy-broadcast':
        d.tag('broadcast (2,3) + (3,) → (2,3)')
        for x,label in [(60,'a: (2,3)'),(175,'bias: (3,)'),(290,'out: (2,3)')]:d.text(x,57,label,11)
        for r,values in enumerate([[1,2,0],[0,1,3]]):
            for c,v in enumerate(values):d.box(20+c*28,77+r*34,24,27,v,c==0,size=11)
        for c,v in enumerate([10,20,30]):d.box(135+c*28,94,24,27,v,c==0,size=11)
        for r,values in enumerate([[11,22,30],[10,21,33]]):
            for c,v in enumerate(values):d.box(250+c*28,77+r*34,24,27,v,c==0,size=11)
        d.text(117,113,'+',17);d.text(232,113,'=',17)
        d.footer('reuse the same bias for each row')
    elif scene=='matrix-product':
        d.tag('matrix product: row dot column')
        for x,label in [(67,'A: 2×3'),(187,'B: 3×2'),(304,'Y: 2×2')]:d.text(x,46,label,12)
        for r,values in enumerate([[1,2,0],[0,1,3]]):
            for c,v in enumerate(values):d.box(22+c*31,72+r*33,27,26,v,r==0,size=12)
        for r,values in enumerate([[2,1],[1,0],[0,2]]):
            for c,v in enumerate(values):d.box(160+c*30,57+r*30,26,24,v,c==0,size=12)
        for r,values in enumerate([[4,1],[1,6]]):
            for c,v in enumerate(values):d.box(274+c*32,72+r*33,28,26,v,r==0 and c==0,size=12)
        d.text(140,107,'×',17);d.text(248,107,'=',17)
        d.footer('Y[0,0] = 1×2 + 2×1 + 0×0 = 4')
    elif scene=='negative-route':
        d.tag('directed acyclic graph · one negative edge')
        pts=[(45,98),(150,52),(150,145),(307,98)]
        for a,b,w,x,y in [(0,1,4,91,60),(0,2,2,91,142),(1,2,-5,177,103),(2,3,3,237,145)]:d.node_arrow(pts[a],pts[b],19,d.orange if w<0 else d.accent);d.text(x,y,w,12,d.orange if w<0 else d.ink)
        for p,label in zip(pts,'ABCD'):d.node(*p,label,17)
        d.footer('which path reaches C at the lowest cost?')
    elif scene=='dynamic-resize':
        d.tag('append to a full array → double capacity')
        for y,values,active in [(51,['a','b'],(0,1)),(116,['a','b','c','·'],(0,1))]:d.cells(values,x=58,y=y,w=54,h=30,active=active)
        d.arrow(85,87,85,110);d.arrow(144,87,144,110);d.text(260,80,'copy old items',11);d.text(260,102,'then append c',11)
        d.footer('copying happens only when full')
    elif scene=='capacity-failure':
        d.tag('peak 1,200/s · each replica rated 500/s')
        for i,x in enumerate([22,104,186,268]):d.box(x,63,70,41,'failed' if i==3 else '≤ 80%',i<3,size=11)
        d.text(180,133,'one replica unavailable',13);d.text(180,153,'surviving usable capacity: ?',12)
        d.footer('check capacity under the failure model')
    elif scene=='slo-budget':
        d.tag('SLO: 99.9% · observation window: 30 days')
        d.box(22,61,144,35,'allowed downtime: ?',size=11);d.box(194,61,144,35,'incident: 15 min',True,size=12)
        d.arrow(91,104,91,128);d.arrow(266,104,266,128);d.box(63,134,233,29,'remaining error budget: ?',size=12)
        d.footer('compare time in the same units')
    elif scene=='retry-amplification':
        d.tag('each retry reruns all downstream attempts')
        d.box(22,69,78,37,'request',size=12);d.box(132,69,91,37,'L1: up to 3',True,size=11);d.box(255,69,83,37,'L2: up to 3',size=11)
        d.arrow(105,87,127,87);d.arrow(228,87,250,87);d.text(180,141,'lowest-layer calls per request: ?',12)
        d.footer('trace the nesting of retries')
    elif scene=='kv-budget':
        d.tag('GPU memory budget = 16 GiB')
        d.box(22,58,158,38,'weights: 8 GiB',True,size=12);d.box(180,58,39.5,38,'work: 2',size=10);d.box(219.5,58,118.5,38,'KV capacity: ?',size=11)
        d.box(22,126,137,31,'one active request',size=11);d.box(201,126,137,31,'2 GiB per request',True,size=11)
        d.footer('reserve memory before admission')
    elif scene=='wal-recovery':
        d.tag('persisted page balance = 40')
        for y,tx,state,active in [(47,'T1: +5','COMMIT',True),(88,'T2: −3','open',False),(129,'T3: +2','COMMIT',True)]:
            d.box(22,y,100,29,tx,size=12);d.box(135,y,86,29,state,active,size=11)
        d.path('M225,47 L233,47 L233,158 L225,158',d.soft,1.5);d.arrow(238,102,249,102);d.box(255,80,83,43,'balance ?',size=12)
        d.footer('redo-only committed-transaction model')
    elif scene=='tombstone-version':
        d.tag('latest read of key K · no snapshot reader')
        for y,layer,entry in [(47,'memtable','seq 30: tombstone'),(88,'L0','seq 20: value 7'),(129,'L1','seq 10: value 3')]:
            d.text(69,y+20,layer,12);d.box(130,y,208,30,entry,y==47,size=12)
        d.footer('which version governs the read?')
    elif scene=='cursor-snapshot':
        d.tag('client cursor 11 · log retains 16..20')
        d.box(22,60,76,33,'cursor 11',size=12);d.box(126,60,100,33,'12..15: gone',size=11);d.box(254,60,84,33,'16..20',True,size=12)
        d.line(104,76,120,76,d.orange,2,dash='3 3');d.arrow(232,76,249,76)
        d.box(63,128,234,32,'snapshot state + position 20',size=12)
        d.footer('how can missing history be recovered?')
    elif scene=='batch-wait':
        d.tag('batch size 3 · arrivals 5 ms apart')
        d.line(30,84,330,84,d.soft,2)
        for x,t in [(30,0),(100,5),(170,10)]:d.circle(x,84,5,d.accent,d.accent);d.text(x,67,str(t)+' ms',11)
        d.box(181,109,149,31,'fixed + per-item work',True,size=11);d.arrow(175,89,175,124);d.arrow(175,124,179,124)
        d.text(85,132,'first item waits',11);d.footer('end-to-end = batch wait + service')
    elif scene=='exact-label-window':
        d.tag('target: exactly k = 2 distinct labels')
        for y,values,label,active in [(56,['A','A'],'1 kind: no update',()),(119,['A','A','B'],'2 kinds: update',(0,1,2))]:
            d.cells(values,x=24,y=y,w=38,h=30,active=active);d.text(254,y+20,label,12)
        d.footer('shrink above k; record only at k')
    elif scene=='ordered-successor':
        d.tag('ordered set · first key at least 21')
        d.cells([10,20,30,40],x=47,y=77,w=61,h=37,active=(2,))
        d.text(180,52,'lower_bound(21)',13);d.arrow(217,120,217,143);d.text(217,161,'30',15,d.accent)
        d.footer('20 < 21 ≤ 30; search the successor')
    elif scene=='ack-commit':
        d.tag('crash window depends on ACK placement')
        for y,values in [(56,['ACK first','crash','no result']),(116,['commit','ACK lost','reuse result'])]:
            for i,label in enumerate(values):d.box(22+i*108,y,100,32,label,y==116 and i==0,size=12)
            d.arrow(125,y+16,127,y+16);d.arrow(233,y+16,235,y+16)
        d.footer('commit effect + event ID, then ACK')
    elif scene=='embedded-db':
        d.tag('one application process')
        d.rect(22,46,316,85,d.paper,d.soft,8);d.text(40,64,'process boundary',11,anchor='start')
        d.box(40,80,83,33,'app code',size=12);d.box(222,80,98,33,'DB library',True,size=12);d.arrow(128,96,216,96);d.text(172,84,'local call',11)
        d.arrow(271,135,271,149);d.text(271,167,'DB file + WAL',12)
        d.footer('function call; engine-managed files')
    elif scene=='rebuild-index':
        d.tag('authoritative data → derived search')
        for y,label in [(45,'original + version'),(87,'job state row'),(129,'event log')]:
            d.box(22,y,134,30,label,size=11);d.arrow(161,y+15,228,101)
        d.box(234,84,104,35,'search index',True,size=12);d.text(286,140,'rebuildable',11)
        d.footer('replay events or read source records')
    elif scene=='pull-push-control':
        d.tag('who initiates the next transfer?')
        d.text(66,47,'sender',12);d.text(292,47,'receiver',12)
        d.box(22,65,88,34,'data ready',size=11);d.box(248,65,90,34,'has room',True,size=11)
        d.arrow(243,73,115,73);d.text(179,64,'pull request',11);d.arrow(115,93,243,93);d.text(179,111,'data',11)
        d.box(22,127,88,31,'new event',True,size=11);d.box(248,127,90,31,'buffer',size=11);d.arrow(115,143,243,143);d.text(179,134,'push data',11)
        d.footer('pull: receiver pace; push: sender event')
    elif scene=='offset-hole':
        d.tag('fetched offsets: 100, 101, 102, 103')
        d.cells([100,101,102,103],x=26,y=65,w=72,h=36,active=(0,2,3))
        for x,label in [(62,'done'),(139,'running'),(216,'done'),(293,'done')]:d.text(x,122,label,12)
        d.arrow(139,129,139,149);d.text(226,157,'resume at 101',12,d.orange)
        d.footer('completed prefix ends at 100')
    elif scene=='failure-decision':
        d.tag('choose from the business completion state')
        for y,left,right in [(47,'busy, within deadline','schedule retry'),(90,'result unknown','query same job ID'),(133,'charged; job failed','refund once')]:
            d.box(22,y,153,29,left,size=11);d.arrow(180,y+14,199,y+14);d.box(204,y,134,29,right,True,size=11)
        d.footer('retain the original business identity')
    elif scene=='bucket-directory':
        d.tag('256 fixed logical buckets · movable owners')
        d.box(22,57,85,33,'document D',size=11);d.box(139,57,85,33,'bucket 37',True,size=11);d.box(257,57,81,33,'worker C',size=11)
        d.arrow(112,73,134,73);d.arrow(229,73,252,73)
        for x,entry in [(22,'12 → A'),(130,'37 → C'),(238,'95 → B')]:d.box(x,125,100,30,entry,x==130,size=12)
        d.text(180,113,'owner directory · version 12',11)
        d.footer('move a bucket; keep its logical ID')
    elif scene=='hot-tenant-split':
        d.tag('largest tenant = 40% of all work')
        d.text(99,51,'tenant key',12);d.text(269,51,'tenant + document',11)
        d.box(30,70,138,36,'one owner: 40%',True,size=12)
        for i,(x,y) in enumerate([(205,68),(277,68),(205,115),(277,115)]):d.box(x,y,62,29,'10%',True,size=12)
        d.arrow(172,87,199,87);d.text(99,139,'split by document',11)
        d.footer('even split example; merge cross-key reads')
    elif scene=='route-move':
        d.tag('stable bucket · versioned owner directory')
        d.box(22,71,91,33,'document D',size=12);d.box(143,71,77,33,'bucket 37',True,size=11);d.arrow(118,87,138,87)
        d.box(255,44,83,31,'A · v12',size=12);d.box(255,123,83,31,'B · v13',True,size=12)
        d.arrow(225,80,250,60);d.arrow(225,99,250,138);d.text(177,141,'refresh route',11)
        d.footer('A: stale-route → retry same ID at B')
    elif scene=='deadline-admission':
        d.tag('deadline remaining: 300 ms')
        d.box(29,67,188,35,'queue wait 250 ms',size=12);d.box(217,67,113,35,'run 150 ms',True,size=11)
        d.line(255,48,255,63,d.orange,2,dash='4 3');d.line(255,106,255,126,d.orange,2,dash='4 3');d.text(255,43,'300',11,d.orange)
        d.text(180,143,'estimated finish: 400 ms',13)
        d.footer('400 > 300: reject before costly work')
    elif scene=='async-inflight':
        d.tag('200 calls/s · each call waits 10 s')
        d.box(22,53,105,34,'async I/O',size=13);d.box(221,53,117,34,'2,000 in flight',True,size=12);d.arrow(132,70,216,70)
        d.text(74,116,'thread released',11);d.text(278,116,'connections',11);d.text(278,137,'state + futures',11)
        d.footer('200 × 10 = 2,000; bound pending work')
    elif scene=='telemetry-freshness':
        d.tag('collector silent for 10 minutes')
        d.box(22,46,137,32,'last value: healthy',True,size=11);d.box(201,46,137,32,'now: data stale',size=11)
        d.line(32,124,132,124,d.accent,3);d.line(132,124,328,124,d.orange,2,dash='5 4')
        for x in [32,57,82,107,132]:d.circle(x,124,3,d.accent,d.accent,1)
        d.text(66,150,'12:00 last sample',11);d.text(274,150,'12:10 now',11)
        d.footer('show sample age; alert on missing data')
    elif scene=='stakeholder-constraints':
        d.tag('listen before proposing the rollout')
        for x,role,cost in [(22,'adopting team','switch cost: 3 days'),(192,'on-call team','support: +4 h/week')]:
            d.rect(x,43,146,47,d.paper);d.text(x+73,60,role,11);d.text(x+73,80,cost,12)
        d.text(180,112,'confirm: old path stays; support ≤1 h/week',11)
        for x,label in [(22,'5% pilot'),(130,'adapt'),(238,'opt out')]:
            d.arrow(180,119,x+50,133);d.box(x,137,100,28,label,x==22,size=12)
        d.footer('read back constraints; offer a choice')
    elif scene=='decision-alignment':
        d.tag('one decision · two strong arguments')
        for x,side,reason in [(22,'product: ship now','deadline at risk'),(192,'operations: wait','rollback unproven')]:
            d.rect(x,43,146,49,d.paper);d.text(x+73,62,side,12);d.text(x+73,81,reason,11)
        d.arrow(95,96,95,104);d.arrow(265,96,265,104)
        d.box(22,108,316,29,'shared criteria: deadline + rollback',True,size=12)
        for x,label in [(77,'owner: tech lead'),(202,'due: Tue'),(299,'dissent saved')]:d.text(x,157,label,11)
        d.footer('record the choice and revisit trigger')
    elif scene=='executive-brief':
        d.tag('decision requested from leadership')
        d.box(22,43,316,34,'Fund 2 engineers for 1 quarter',True,size=14)
        for x,heading,detail in [(22,'Opportunity cost','search delayed 1 qtr'),(192,'Stop if','adoption <30%')]:
            d.rect(x,93,146,54,d.paper);d.text(x+73,113,heading,11);d.text(x+73,135,detail,12)
        d.text(180,165,'recommendation: a staged rollout',11)
        d.footer('ask → trade-off → measurable stop')
    elif scene=='decision-ownership':
        d.tag('transfer a decision, not just a task')
        d.box(22,49,133,34,'successor decides',True,size=12)
        d.box(201,49,137,34,'rollout ≤10%',size=13);d.arrow(160,66,196,66)
        d.box(22,109,133,34,'risk: data loss',size=12)
        d.box(201,109,137,34,'escalate to lead',size=12);d.arrow(160,126,196,126,d.orange)
        d.text(180,99,'autonomy within an explicit boundary',11)
        d.footer('review outcomes; widen decision scope')
    elif scene=='incident-communication':
        d.tag('one incident · three responsibilities')
        for y,role,work in [(44,'command','owner + priorities + cadence'),(85,'technical','impact + containment state'),(126,'external','known facts; update 14:15')]:
            d.box(22,y,93,30,role,y==44,size=12);d.arrow(119,y+15,128,y+15)
            d.box(132,y,206,30,work,size=11)
        d.footer('separate facts, actions and unknowns')
    elif scene=='adoption-outcomes':
        d.tag('baseline → pilot · measure actual work')
        d.text(143,48,'baseline',10);d.text(250,48,'pilot',10)
        d.rect(99,39,10,10,d.soft,d.soft,2);d.rect(215,39,10,10,d.accent,d.accent,2)
        for y,label,old,new in [(64,'task (min)',24,12),(113,'support (h/wk)',8,3)]:
            d.text(22,y+19,label,11,anchor='start')
            d.rect(136,y,145,13,d.soft,d.soft,2);d.rect(136,y+19,145*new/old,13,d.accent,d.accent,2)
            d.text(313,y+11,old,11);d.text(313,y+30,new,11)
        d.text(180,162,'next owner: platform team',11)
        d.footer('pilot → continue / narrow / stop')
    elif scene=='strategy-horizons':
        d.tag('two-year direction · measurable gates')
        d.line(57,73,303,73,d.accent,2)
        for x,month,action,evidence in [(22,'0 mo','baseline','p99 + cost'),(104,'6 mo','pilot','2 teams'),(186,'12 mo','migrate','10 teams'),(268,'24 mo','retire v1','owned v2')]:
            d.text(x+35,52,month,12);d.circle(x+35,73,5,d.accent,d.accent,1)
            d.rect(x,94,70,55,d.paper);d.text(x+35,115,action,12);d.text(x+35,136,evidence,11)
        d.footer('advance on evidence; revise on failure')
    elif scene=='portfolio-investment':
        d.tag('quarterly cap: 4 engineers + $100k')
        for x,label in [(72,'option'),(175,'eng'),(232,'$k'),(300,'NPV ($k)')]:d.text(x,51,label,11)
        for y,name,eng,cash,npv in [(76,'A · base',2,40,50),(102,'B · buy',3,70,35),(128,'C · scale',2,50,80)]:
            if name.startswith('C'):d.rect(22,y-18,316,25,d.paper,d.soft,3)
            for x,value in [(72,name),(175,eng),(232,cash),(300,'+'+str(npv))]:d.text(x,y,value,12)
        d.text(180,154,'Q1 A → Q2 C; C excludes B',12)
        d.footer('NPV = Σ net cash[t] / (1+r)^t')
    elif scene=='platform-contract':
        d.tag('API v1 → v2 · reversible transition')
        for x,w,version,field in [(22,90,'v1 reader','name'),(141,88,'adapter','name ↔ title'),(259,79,'v2 reader','title')]:
            d.rect(x,49,w,57,d.paper);d.text(x+w/2,69,version,11);d.text(x+w/2,92,field,12)
        d.arrow(116,78,136,78);d.arrow(233,78,254,78)
        d.text(180,130,'rollback: route via adapter to v1',12)
        d.text(180,153,'v1 support ends Sep 30',12)
        d.footer('exit owner: platform team')
    elif scene=='incident-roadmap':
        d.tag('incident → next-quarter priorities')
        for x,heading,detail in [(22,'observed recovery','36 min > 15 min'),(192,'fund recovery drill','owner: SRE lead')]:
            d.rect(x,43,146,48,d.paper);d.text(x+73,61,heading,11);d.text(x+73,81,detail,12)
        d.arrow(171,67,187,67)
        d.text(218,109,'feature / recovery effort',11)
        for y,label,feature in [(119,'before',.8),(145,'next qtr',.5)]:
            d.text(22,y+14,label,11,anchor='start');d.rect(101,y,237*feature,19,d.soft,d.soft,2);d.rect(101+237*feature,y,237*(1-feature),19,d.accent,d.accent,2)
            d.text(101+237*feature/2,y+14,f'{round(feature*100)}%',11)
            d.text(101+237*feature+237*(1-feature)/2,y+14,f'{round((1-feature)*100)}%',11,d.paper)
        d.footer('verify: recovery ≤15 min at next drill')
    return d.svg()


def _draw(scene, title):
    extra = _draw_extra(scene, title)
    if extra is not None:
        return extra
    d=Drawing(scene,title)
    if scene=='complexity':
        d.tag('n = 1 ... 8')
        d.arrow(48,154,321,154,d.ink,1.5);d.arrow(48,154,48,42,d.ink,1.5)
        for values,color in [([i*i for i in range(1,9)],d.accent),([i for i in range(1,9)],d.orange),([math.log2(i) for i in range(1,9)],d.green)]:
            d.path('M'+' L'.join(f'{48+i*32},{154-v*1.55:.1f}' for i,v in enumerate(values)),color,3)
        d.text(313,49,'n²',14,d.accent);d.text(318,134,'n',14,d.orange);d.text(292,171,'log₂ n',12,d.green)
        d.text(18,104,'ops',11,d.ink);d.text(336,158,'n',12)
    elif scene=='two-pointers':
        d.tag('target = 10');d.cells([1,3,4,6,8,11],x=29,y=81,w=45,active=(2,3),labels=True)
        d.arrow(151,45,151,73);d.arrow(201,45,201,73)
        d.text(151,39,'L',13);d.text(201,39,'R',13)
        d.footer('4 + 6 = 10')
    elif scene=='window':
        d.tag('window k = 3');d.cells([4,-2,5,1,-3,6],x=29,y=80,w=45,active=(1,2,3),labels=True)
        d.path('M31,67 L31,53 L174,53',d.orange,2);d.arrow(174,53,224,53,d.accent)
        d.text(110,46,'4',13,d.orange);d.text(248,50,'+ 1',14,d.accent)
        d.footer('7 − 4 + 1 = 4')
    elif scene=='prefix':
        d.tag('prefix sums');d.cells([2,1,3,4],x=70,y=45,w=49,active=(1,2));d.cells([0,2,3,6,10],x=43,y=113,w=49,active=(1,3))
        for i in range(4):d.arrow(94+i*54,86,121+i*54,104,d.soft,1.3)
        d.footer('sum[1:3] = 6 − 2 = 4')
    elif scene=='hash-table':
        d.tag('hash(key) mod 4')
        d.box(27,54,62,34,'B');d.box(27,118,62,34,'F')
        for i in range(4):d.box(145,38+i*33,48,27,i,i==2)
        d.arrow(91,71,137,117);d.arrow(91,135,137,117)
        d.box(222,104,45,28,'B',True);d.box(289,104,45,28,'F');d.arrow(195,118,217,118);d.arrow(269,118,283,118)
        d.footer('66 mod 4 = 70 mod 4 = 2')
    elif scene=='linked-list':
        d.tag('reverse the links')
        for y,vals in [(65,[1,2,3]),(135,[3,2,1])]:
            for i,v in enumerate(vals):d.node(82+i*98,y,v,21,i==0)
            for i in range(2):d.arrow(106+i*98,y,154+i*98,y)
        d.arrow(180,91,180,108,d.orange);d.text(248,105,'reverse()',11,d.orange,mono=True)
        d.footer('new head = 3 · 3 → 2 → 1')
    elif scene=='stack-queue':
        d.tag('LIFO / FIFO')
        for i,v in enumerate([3,2,1]):d.box(45,50+i*36,66,29,v,i==0)
        d.arrow(78,35,78,47);d.arrow(116,64,147,64)
        d.text(78,177,'stack',12,mono=True)
        d.cells([1,2,3],x=183,y=88,w=37,active=(0,));d.arrow(168,105,179,105);d.arrow(310,105,335,105)
        d.text(250,153,'queue',12,mono=True);d.text(250,63,'1 → 2 → 3',12,mono=True)
    elif scene in ('bfs','dfs','shortest'):
        if scene=='dfs':
            points=[(180,49),(102,98),(258,98),(63,146),(140,146),(219,146),(296,146)]
            edges=[(0,1),(0,2),(1,3),(1,4),(2,5),(2,6)]
        else:
            points=[(54,99),(130,54),(130,143),(222,54),(222,143),(307,99)]
            edges=[(0,1),(0,2),(1,3),(2,4),(3,5),(4,5)]
        for a,b in edges:d.line(*points[a],*points[b],d.soft,3)
        if scene=='dfs':
            for a,b in edges:d.node_arrow(points[a],points[b],17,d.accent if b in (1,3,4) else d.soft,2)
            labels=['1','2','5','3','4','6','7'];d.tag('depth first · rooted tree');d.footer('preorder: root → left → right')
        elif scene=='shortest':
            for a,b in [(0,1),(1,3),(3,5)]:d.line(*points[a],*points[b],d.accent,4)
            labels=['0','2','5','3','6','5'];d.tag('relax an edge');d.text(91,64,'2',11);d.text(178,43,'1',11);d.text(275,66,'2',11);d.footer('dist[v] ← min(dist[v], dist[u] + w)')
        else:labels=['0','1','1','2','2','3'];d.tag('BFS distance');d.footer('frontier: 0 → 1 → 2 → 3')
        for i,p in enumerate(points):d.node(*p,labels[i],17,i in ((0,1,3,4) if scene=='dfs' else (1,2)))
    elif scene in ('heap','segment-tree','fenwick'):
        d.tag({'heap':'min heap','segment-tree':'range [1,4)','fenwick':'prefix blocks'}[scene])
        if scene=='fenwick':
            d.cells([1,2,3,4,5,6,7,8],x=22,y=127,w=35,gap=5,active=(7,))
            for start,end,y in [(0,7,48),(0,3,73),(4,5,96),(6,6,108)]:
                d.rect(22+start*40,y,(end-start+1)*40-5,13,d.accent,None,3)
            d.footer('8 = 1000₂; lowbit(8) = 8')
        else:
            pts=[(180,49),(102,98),(258,98),(63,146),(140,146),(219,146),(296,146)]
            for a,b in [(0,1),(0,2),(1,3),(1,4),(2,5),(2,6)]:d.line(*pts[a],*pts[b],d.soft,2)
            vals=[2,5,3,9,7,6,4] if scene=='heap' else [10,3,7,2,1,3,4]
            for i,p in enumerate(pts):d.node(*p,vals[i],18,i in ((0,) if scene=='heap' else (2,4)))
            d.footer('parent ≤ children' if scene=='heap' else '1 + 7 = 8')
    elif scene=='intervals':
        d.tag('earliest finish first')
        for i,(start,end,chosen) in enumerate([(0,3,True),(2,6,False),(3,5,True),(5,9,True)]):
            x=44+start*28;y=47+i*29
            d.rect(x,y,(end-start)*28,18,d.accent if chosen else d.soft,d.accent if chosen else d.soft,5)
            d.text(x+5,y+13,str(start),10,d.paper,anchor='start');d.text(x+(end-start)*28-5,y+13,str(end),10,d.paper,anchor='end')
        d.footer('[0,3) → [3,5) → [5,9)')
    elif scene=='binary-search':
        d.tag('lower_bound(7)');d.cells([1,3,3,3,7,9,12,15],x=22,y=83,w=35,active=(4,),labels=True)
        d.rect(182,75,155,51,'none',d.accent,8,2)
        d.arrow(159,44,159,74,d.orange);d.text(159,37,'mid = 3',12,d.orange)
        d.footer('a[3] < 7  →  lo = 4')
    elif scene=='backtracking':
        d.tag('target = 4')
        for a,b in [((180,43),(94,96)),((180,43),(266,96)),((94,96),(53,148)),((94,96),(140,148)),((266,96),(264,148))]:d.line(*a,*b)
        d.box(153,28,54,29,'[]');d.box(67,81,54,29,'[1]',True);d.box(239,81,54,29,'[2]')
        d.box(20,134,66,29,'[1,2]');d.box(105,134,70,29,'[1,3]',True);d.box(229,134,70,29,'[2,3]')
        d.path('M234,138 L292,158 M292,138 L234,158',d.red,2)
        d.footer('choose → explore → undo')
    elif scene in ('dp','memo'):
        d.tag('coins = [1, 3, 4]');d.cells([0,1,2,1,1,2,2],x=26,y=85,w=39,active=(3,6),labels=True)
        d.path('M178,76 L178,49 L310,49',d.accent,2);d.arrow(310,49,310,76)
        d.text(245,40,'+ 1 coin',12)
        if scene=='memo':d.rect(115,137,124,23,d.paper,d.accent,5);d.text(177,153,'cache[3] = 1',12,mono=True)
        d.footer('dp[6] = dp[3] + 1 = 2')
    elif scene=='trie':
        d.tag('shared prefix: a')
        pts=[(180,48),(101,99),(260,99),(55,150),(146,150),(260,150)]
        for a,b in [(0,1),(0,2),(1,3),(1,4),(2,5)]:d.line(*pts[a],*pts[b],d.accent if a==1 or b==1 else d.soft,2)
        for i,v in enumerate(['∅','a','b','t','s','y']):d.node(*pts[i],v,17,i in (1,3,4))
        d.footer('at · as · by')
    elif scene in ('merge-sort','sorting','quickselect'):
        if scene=='merge-sort':
            d.tag('merge two sorted runs');d.cells([1,4,7],x=33,y=43,w=38);d.cells([2,3,8],x=203,y=43,w=38)
            d.arrow(92,87,146,116);d.arrow(264,87,211,116)
            d.cells([1,2,3,4,7,8],x=43,y=128,w=41,active=(0,1));d.footer('one pass · O(n)')
        elif scene=='quickselect':
            d.tag('partition around pivot = 4');d.cells([7,2,4,1,6],x=55,y=48,w=46,active=(2,))
            d.arrow(180,88,180,111);d.cells([2,1,4,7,6],x=55,y=122,w=46,active=(2,));d.footer('< 4          4          > 4')
        else:
            d.tag('insertion sort')
            for row,vals in enumerate([[2,5,7,3,6],[2,3,5,7,6]]):
                for i,v in enumerate(vals):d.rect(59+i*50,89+row*76-v*6,30,v*6,d.accent if i==1 else d.soft,None,3)
            d.arrow(221,48,126,48);d.footer('insert 3 into the sorted prefix')
    elif scene=='sieve':
        d.tag('sieve of Eratosthenes');primes={2,3,5,7,11,13,17,19,23}
        for i in range(24):
            n=i+1;x=40+(i%6)*48;y=40+(i//6)*31
            d.box(x,y,39,25,n,n in primes,size=12)
            if n not in primes:d.line(x+7,y+19,x+31,y+6,d.soft,1.5)
        d.footer('prime → cross out its multiples')
    elif scene=='kmp':
        d.tag('prefix = suffix');d.cells(list('ABABAC'),x=44,y=49,w=41,active=(0,1,2,3,4))
        d.cells([0,0,1,2,3,0],x=44,y=112,w=41,active=(4,));d.text(20,135,'π',16)
        d.path('M49,96 L49,102 L173,102 L173,96',d.accent,2)
        d.footer('ABABA: longest border = ABA')
    elif scene=='suffix':
        d.tag('sorted suffixes: banana')
        for i,(n,s) in enumerate([(5,'a'),(3,'ana'),(1,'anana'),(0,'banana'),(4,'na'),(2,'nana')]):
            y=42+i*24;d.text(61,y,n,12,mono=True);d.text(95,y,s,14,anchor='start',mono=True)
            d.rect(221,y-12,11*len(s),14,d.accent if i<3 else d.soft,None,3)
    elif scene=='reservoir':
        d.tag('stream length unknown · k = 3');d.cells([1,2,3,4,5,6,7,8],x=22,y=47,w=35,active=(7,))
        d.arrow(320,91,235,119);d.text(285,111,'3/8',13)
        d.cells([2,8,7],x=104,y=128,w=47,active=(1,));d.footer('P(keep item 8) = 3 / 8')
    elif scene=='shuffle':
        d.tag('Fisher–Yates: i = 4, j = 1');d.cells(['A','B','C','D','E'],x=53,y=61,w=47,active=(1,4))
        d.path('M129,112 L129,134 L285,134 L285,112',d.accent,2)
        d.arrow(285,134,285,106);d.arrow(129,134,129,106)
        d.footer('A E C D B · then i = 3')
    elif scene=='distribution':
        d.tag('weights = [1, 2, 1]')
        for i,h in enumerate([42,84,42]):d.rect(80+i*75,143-h,48,h,d.accent if i==1 else d.soft,None,5);d.text(104+i*75,163,['1/4','1/2','1/4'][i],12)
        d.line(53,145,316,145,d.ink,1.5);d.footer('total probability = 1')
    elif scene=='rejection':
        d.tag('rand7: draw 1 ... 7; accept 1 ... 5');d.cells(list(range(1,8)),x=27,y=80,w=39,active=tuple(range(5)),labels=False)
        for x in (266.5,310.5):d.path(f'M{x-10},89 L{x+10},107 M{x+10},89 L{x-10},107',d.red,2)
        d.footer('1..5 → 0..4; redraw 6 or 7')
    elif scene in ('mst','scc','euler','union-find'):
        pts=[(61,69),(154,45),(283,83),(98,145),(239,153)]
        edges=[(0,1),(1,2),(2,4),(4,3),(3,0),(1,3)]
        d.tag({'mst':'minimum spanning tree','scc':'strongly connected components','euler':'use every edge once','union-find':'find → union → compress'}[scene])
        if scene=='union-find':
            pts=[(90,63),(55,127),(128,127),(256,63),(256,127)]
            for a,b in [(1,0),(2,0),(4,3)]:d.node_arrow(pts[a],pts[b],17,d.soft,2)
            d.arrow(238,63,110,63,d.accent,3)
            for i,p in enumerate(pts):d.node(*p,'ABCDE'[i],17,i in (0,3))
            d.footer('root(D) → root(A)')
        else:
            for i,(a,b) in enumerate(edges[:5] if scene=='euler' else edges):
                color=d.accent if i<4 else d.soft
                if scene in ('scc','euler'):d.node_arrow(pts[a],pts[b],16,color,2)
                else:d.line(*pts[a],*pts[b],color,3 if i<4 else 2)
                if scene=='mst':d.text((pts[a][0]+pts[b][0])/2,(pts[a][1]+pts[b][1])/2-7,[1,2,3,4,8,7][i],11)
            if scene=='scc':d.node_arrow(pts[3],pts[1],16,d.accent);d.footer('mutual reachability')
            elif scene=='euler':d.footer('A → B → C → E → D → A')
            else:d.footer('1 + 2 + 3 + 4 = 10')
            for i,p in enumerate(pts):d.node(*p,'ABCDE'[i],16,i in (0,1))
    elif scene in ('geometry','sweep'):
        d.tag('convex hull' if scene=='geometry' else 'sweep line events')
        if scene=='geometry':
            pts=[(53,133),(99,51),(231,40),(307,117),(229,157)]
            d.path('M'+' L'.join(f'{x},{y}' for x,y in pts)+' Z',d.accent,2.5,d.soft,opacity=.65)
            for x,y in pts:d.circle(x,y,5,d.accent,d.accent)
            for x,y in [(115,107),(177,127),(221,86),(159,70)]:d.circle(x,y,4,d.paper,d.ink,1.5)
            d.footer('keep the outer turns')
        else:
            for x,y,w in [(57,52,123),(123,94,150),(81,136,215)]:d.rect(x,y,w,14,d.soft,d.soft,4)
            d.line(199,37,199,162,d.accent,3);d.arrow(205,38,250,38)
            for y in [101,143]:d.circle(199,y,5,d.accent,d.accent)
            d.footer('start +1 · end −1 · active = 2')
    elif scene=='lru':
        d.tag('MRU → LRU · capacity = 3')
        d.cells(['A','B','C'],x=80,y=47,w=62,active=(2,))
        d.arrow(180,88,180,112);d.text(230,105,'get(C)',13,mono=True)
        d.cells(['C','A','B'],x=80,y=126,w=62,active=(0,));d.footer('move C to the front')
    elif scene=='minimax':
        d.tag('MAX chooses; MIN responds')
        for a,b in [((180,47),(96,99)),((180,47),(264,99)),((96,99),(57,148)),((96,99),(135,148)),((264,99),(226,148)),((264,99),(304,148))]:d.line(*a,*b)
        for x,y,v,on in [(180,47,3,True),(96,99,3,True),(264,99,2,False),(57,148,3,True),(135,148,5,False),(226,148,2,False),(304,148,9,False)]:d.node(x,y,v,18,on)
        d.footer('max(min(3,5), min(2,9)) = 3')
    elif scene=='sql':
        d.tag('DENSE_RANK() OVER (ORDER BY score DESC)')
        d.rect(48,43,264,118,d.paper,d.soft,8)
        for i,(name,score,rank) in enumerate([('A',90,1),('B',90,1),('C',80,2)]):
            y=78+i*32;d.line(48,y+13,312,y+13,d.soft,1)
            d.text(88,y,name,14);d.text(180,y,score,14);d.text(271,y,rank,14,d.accent)
        d.text(88,58,'row',11);d.text(180,58,'score',11);d.text(271,58,'rank',11)
        d.footer('ties share the same rank')
    elif scene=='mitm':
        d.tag('target = 10; split [1,3 | 4,6]')
        d.cells([0,1,3,4],x=24,y=57,w=34,active=(3,));d.cells([0,4,6,10],x=196,y=57,w=34,active=(2,))
        d.arrow(158,102,177,134);d.arrow(293,102,202,134)
        d.box(142,137,76,29,'4 + 6',True);d.footer('enumerate 2^(n/2) per side')
    elif scene=='bpe':
        d.tag('merge a frequent adjacent pair')
        d.cells(list('lower'),x=60,y=46,w=43,active=(0,1));d.arrow(180,88,180,111)
        for x,w,label,on in [(60,91,'lo',True),(156,43,'w',False),(204,43,'e',False),(252,43,'r',False)]:d.box(x,124,w,35,label,on,size=15)
        d.footer('l + o → lo')
    elif scene=='bits':
        d.tag('bitmask intersection')
        d.cells([1,0,1,1],x=95,y=39,w=38,active=(0,2,3));d.cells([0,1,1,0],x=95,y=86,w=38,active=(1,2));d.cells([0,0,1,0],x=95,y=133,w=38,active=(2,))
        d.text(72,107,'&',20);d.line(86,126,273,126,d.ink,1.5)
    elif scene=='pascal':
        d.tag('Pascal triangle')
        rows=[[1],[1,1],[1,2,1],[1,3,3,1],[1,4,6,4,1]]
        for r,row in enumerate(rows):
            for c,v in enumerate(row):d.node(180+(c-r/2)*51,43+r*29,v,12,r==4 and c==2)
        d.footer('C(4,2) = 3 + 3 = 6')
    elif scene=='gcd':
        d.tag('Euclid: gcd(48,18)')
        for i,(a,b,rem) in enumerate([(48,18,12),(18,12,6),(12,6,0)]):
            y=45+i*39;d.box(53,y,58,30,a,i==0);d.text(131,y+21,'mod',12,mono=True);d.box(151,y,58,30,b);d.text(229,y+21,'=',17);d.box(250,y,58,30,rem,i==1)
        d.footer('last nonzero remainder = 6')
    elif scene in ('counting','monotonic'):
        if scene=='counting':
            d.tag('frequency table');d.cells([2,1,2,3,1,2],x=43,y=43,w=41)
            for i,(key,count) in enumerate([(1,2),(2,3),(3,1)]):
                x=88+i*87;d.rect(x-18,150-count*17,36,count*17,d.accent if key==2 else d.soft,None,4);d.text(x,169,key,12);d.text(x,140-count*17,count,13)
        else:
            d.tag('next greater element')
            vals=[2,1,4,3]
            for i,v in enumerate(vals):d.rect(65+i*65,143-v*19,37,v*19,d.accent if i==2 else d.soft,None,4);d.text(83+i*65,163,v,13)
            d.path('M83,91 L83,51 L213,51',d.accent,2);d.arrow(213,51,213,60);d.footer('4 resolves both 1 and 2')
    elif scene in ('recursion','iterator','median','parity','event'):
        if scene=='recursion':
            d.tag('sum(3)')
            for i,v in enumerate(['3 + sum(2)','2 + sum(1)','1 + sum(0)','0']):d.box(36+i*30,39+i*32,174-i*15,26,v,i==3,size=12)
            d.arrow(288,148,288,48);d.footer('0 → 1 → 3 → 6')
        elif scene=='iterator':
            d.tag('lazy iteration');d.cells([2,4,6,8],x=51,y=53,w=59,active=(1,));d.arrow(140,96,140,126);d.box(105,132,70,30,4,True);d.text(234,150,'next()',14,mono=True);d.footer('produce one value when requested')
        elif scene=='median':
            d.tag('two heaps: balance sizes')
            d.path('M42,61 L159,61 L101,145 Z',d.soft,2,d.soft);d.path('M203,145 L320,145 L262,61 Z',d.accent,2,d.accent)
            d.text(101,98,'3',24);d.text(262,111,'5',24,d.paper);d.footer('median = (3 + 5) / 2 = 4')
        elif scene=='parity':
            d.tag('flip exactly two bits');d.cells([1,0,1,0],x=83,y=51,w=43,active=(0,2));d.arrow(180,92,180,113);d.cells([0,1,1,0],x=83,y=126,w=43,active=(1,2));d.footer('number of ones stays even')
        else:
            d.tag('FCFS event timeline');d.line(45,132,323,132,d.ink,1.5)
            for x,w,l in [(48,74,'A'),(122,104,'B'),(226,74,'C')]:d.box(x,77,w-4,37,l,l=='B')
            for x,v in [(48,0),(122,2),(226,5),(300,7)]:d.text(x,154,v,12);d.line(x,126,x,138,d.ink,1.5)
            d.footer('finish(A) → start(B)')
    elif scene=='topological':
        d.tag('dependencies before dependents')
        pts=[(62,91),(151,50),(151,139),(280,91)]
        for a,b in [(0,1),(0,2),(1,3),(2,3)]:d.node_arrow(pts[a],pts[b],22)
        for i,p in enumerate(pts):d.node(*p,'ABCD'[i],22,i==0)
        d.footer('A → {B,C} → D')
    elif scene=='architecture':
        d.tag('request path + storage boundary')
        d.box(22,78,70,42,'client');d.box(139,78,75,42,'API',True);d.box(267,41,69,42,'cache');d.box(267,121,69,42,'store')
        d.arrow(95,99,132,99);d.arrow(216,91,258,62);d.arrow(216,108,258,142);d.path('M300,85 L300,112',d.soft,2)
        d.footer('validate → read / write → respond')
    elif scene=='latency':
        d.tag('request latency · milliseconds')
        vals=[20,20,30,40,40,40,50,70,100,180]
        for i,v in enumerate(vals):d.rect(41+i*28,153-v*.56,18,v*.56,d.orange if i==9 else d.accent,None,3)
        d.line(35,155,329,155,d.ink,1.5);d.text(177,69,'p50 = 40',12);d.text(284,35,'p99 = 180',12,d.orange)
        d.footer('p50: centre · p99: tail')
    elif scene=='memory':
        d.tag('memory hierarchy')
        for i,(w,label) in enumerate([(83,'registers'),(129,'L1 / L2'),(193,'RAM'),(263,'SSD')]):
            d.box(180-w/2,35+i*34,w,28,label,i==0,size=12)
        d.arrow(329,57,329,148);d.text(308,102,'↓',17);d.footer('capacity ↑ · access latency ↑')
    elif scene=='protocol':
        d.tag('request / response / acknowledgment');d.text(74,48,'client',13);d.text(282,48,'server',13)
        d.line(74,61,74,165,d.soft,2);d.line(282,61,282,165,d.soft,2)
        d.arrow(80,75,276,91);d.text(180,72,'request',12)
        d.arrow(276,109,80,125,d.orange);d.text(180,110,'response',12,d.orange)
        d.arrow(80,143,276,157);d.text(180,144,'ACK',12)
    elif scene=='cache':
        d.tag('hit / miss')
        d.box(25,79,68,41,'client');d.box(143,79,74,41,'cache',True);d.box(270,79,66,41,'DB')
        d.arrow(97,99,135,99);d.arrow(221,99,262,99,d.orange);d.text(244,80,'miss',11,d.orange)
        d.path('M178,75 L178,47 L57,47 L57,72',d.accent,2);d.text(116,40,'hit',12)
        d.path('M303,126 L303,153 L178,153 L178,128',d.orange,2);d.text(244,176,'fill',12,d.orange)
    elif scene=='queue':
        d.tag('arrival rate > service rate')
        for x in [37,59,81]:d.rect(x,58,14,18,d.accent,d.accent,3)
        d.arrow(47,101,86,101);d.cells([5,4,3,2,1],x=94,y=83,w=30,gap=4,active=(4,))
        d.arrow(269,101,291,101);d.box(298,75,38,51,'W',True)
        d.rect(93,74,171,55,'none',d.soft,9,2);d.footer('λ = 2/s · μ = 1/s · backlog ↑')
    elif scene=='storage':
        d.tag('write-ahead log → memory → disk')
        d.rect(22,43,106,115,d.paper,d.soft,8);d.text(75,63,'WAL',13)
        for i,s in enumerate(['put a=1','put b=2','del a']):d.text(34,87+i*25,s,12,anchor='start',mono=True)
        d.arrow(135,99,161,99);d.box(169,73,77,50,'b = 2',True)
        d.arrow(251,99,271,99);d.box(279,54,59,29,'L0');d.box(279,96,59,29,'L1');d.arrow(309,86,309,93)
        d.footer('append · flush · compact')
    elif scene=='cdn':
        d.tag('edge cache near the request')
        pts=[(50,96),(139,50),(139,146),(276,96)]
        for a,b in [(0,1),(0,2)]:d.arrow(*pts[a],*pts[b])
        for a in (1,2):d.arrow(*pts[a],*pts[3],d.soft,2,'4 5')
        for i,v in enumerate(['U','E1','E2','O']):d.node(*pts[i],v,24,i in (1,2))
        d.text(276,143,'origin',12);d.text(45,143,'user',12);d.footer('hit at edge · miss goes to origin')
    elif scene=='quorum':
        d.tag('replicas = 3 · quorum = 2')
        for x,y in [(86,101),(259,56),(259,145)]:d.circle(x,y,28,d.paper,d.accent)
        d.arrow(119,90,222,63,d.accent,3);d.arrow(119,112,222,141,d.soft,2,'5 5')
        d.text(86,106,'42',18);d.text(259,61,'42',18,d.accent);d.text(259,150,'41',18,d.orange)
        d.text(87,151,'leader',12);d.text(196,100,'✓ 2/3',13,d.accent)
        d.footer('commit 42 after a majority stores it')
    elif scene=='batch':
        d.tag('6 events → 2 batches')
        for i in range(6):d.box(27+i*52,43,36,28,i+1,size=12)
        d.arrow(103,79,103,110);d.arrow(258,79,258,110)
        for x,vals in [(28,[1,2,3]),(199,[4,5,6])]:
            d.rect(x,116,133,43,d.paper,d.accent,8,2);d.cells(vals,x+8,123,35,29,(0,),5)
        d.footer('one header per batch')
    elif scene=='partition':
        d.tag('consistent hashing')
        cx,cy,r=180,96,53;d.circle(cx,cy,r,'none',d.soft,5)
        d.path('M180,43 A53,53 0 0 1 217,59',d.accent,6)
        for x,y,v in [(180,43,'A'),(233,96,'B'),(180,149,'C'),(127,96,'D')]:d.node(x,y,v,16)
        d.node(217,59,'E',16,True);d.arrow(267,48,237,57,d.orange)
        for a in [10,34,98,158,224,277]:
            angle=math.radians(a);d.circle(cx+36*math.cos(angle),cy+36*math.sin(angle),3.5,d.accent,d.accent)
        d.text(292,41,'add E',12,d.orange);d.text(49,104,'keys',12);d.footer('only E’s predecessor arc moves')
    elif scene=='tokens':
        d.tag('one token per admitted request')
        d.rect(39,62,117,88,d.paper,d.soft,12,2)
        for x in [64,97,130]:d.circle(x,106,11,d.accent,d.accent)
        d.arrow(97,35,97,54);d.text(154,38,'refill',12)
        d.arrow(162,103,204,103)
        for i in range(5):d.box(214+(i%3)*42,60+(i//3)*57,34,34,'✓' if i<3 else '×',i<3,size=17)
        d.footer('3 tokens · 3 admitted · 2 limited')
    elif scene=='circuit':
        d.tag('circuit breaker')
        d.box(27,52,100,41,'CLOSED',True,size=12);d.box(232,52,100,41,'OPEN',size=12);d.box(129,132,103,38,'HALF-OPEN',size=11)
        d.arrow(134,72,225,72,d.red);d.text(180,54,'failures',11,d.red)
        d.arrow(276,101,235,136,d.orange);d.text(288,129,'wait',11,d.orange)
        d.arrow(122,146,72,102);d.text(72,134,'probe OK',10)
    elif scene=='tradeoff':
        d.tag('latency / cost frontier');d.arrow(48,153,321,153,d.ink,1.5);d.arrow(48,153,48,39,d.ink,1.5)
        pts=[(80,57),(171,106),(290,139)]
        d.path('M'+' L'.join(f'{x},{y}' for x,y in pts),d.accent,2.5)
        for i,p in enumerate(pts):d.node(*p,'ABC'[i],12,i==1)
        d.node(248,66,'D',12);d.arrow(236,79,189,100,d.orange,1.5,'4 4')
        d.text(185,180,'cost →',12)
        d.parts.append(f'<text x="23" y="104" transform="rotate(-90 23 104)" fill="{d.ink}" font-size="11" font-family="system-ui,Segoe UI,sans-serif" text-anchor="middle">latency</text>')
    elif scene=='short-url':
        d.tag('short code → durable mapping');d.box(29,43,302,30,'https://example.org/a/long/path',False,size=12)
        d.arrow(180,80,180,102);d.box(132,111,96,34,'a7K2',True,size=19)
        d.arrow(231,128,285,128);d.box(289,110,45,36,'301',size=12);d.footer('GET /a7K2 → Location: original URL')
    elif scene=='permissions':
        d.tag('policy = identity + resource + context')
        d.text(204,49,'Doc A',12);d.text(278,49,'Doc B',12)
        for y,name,values in [(77,'Alice',['✓','×']),(125,'Bob',['×','✓'])]:
            d.box(31,y,102,34,name,size=13)
            for i,v in enumerate(values):d.box(177+i*74,y,54,34,v,v=='✓',size=20)
        d.footer('tenant A ≠ tenant B')
    elif scene=='ml-lifecycle':
        d.tag('offline training · online feedback')
        for x,label in [(20,'data'),(104,'features'),(194,'train'),(278,'serve')]:d.box(x,65,63,46,label,label=='train',size=11)
        for x in [86,176,260]:d.arrow(x,88,x+13,88)
        d.path('M308,119 L308,148 L52,148 L52,119',d.orange,2.5);d.text(180,170,'drift → evaluate → retrain',12,d.orange)
    elif scene=='all-reduce':
        d.tag('collective sum across 4 GPUs')
        pts=[(95,60),(265,60),(265,140),(95,140)]
        for i in range(4):
            a,b=pts[i],pts[(i+1)%4];dx,dy=b[0]-a[0],b[1]-a[1];norm=max(abs(dx),abs(dy));d.arrow(a[0]+dx/norm*32,a[1]+dy/norm*26,b[0]-dx/norm*34,b[1]-dy/norm*28)
        for i,(x,y) in enumerate(pts):d.box(x-34,y-22,68,44,f'G{i}: {i+1}',i==0,size=13)
        d.text(180,106,'Σ = 10',20);d.footer('reduce → every GPU receives 10')
    elif scene=='llm-serving':
        d.tag('continuous batching · time →')
        grid=[['P A','A1','A2','P D','D1','D2'],['P B','B1','B2','B3','B4','B5'],['','P C','C1','C2','C3','']]
        for row,vals in enumerate(grid):
            d.text(29,66+row*41,f'{row+1}',11)
            for col,v in enumerate(vals):
                x=48+col*48;y=44+row*41
                if v:d.box(x,y,43,31,v,v.startswith('P'),size=11)
                else:d.rect(x,y,43,31,'none',d.soft,5,1)
        d.footer('P = prefill · freed slots accept new work')
    elif scene=='retrieval':
        d.tag('hybrid retrieval → rank → cite')
        d.node(48,103,'Q',20,True);d.box(104,44,73,35,'sparse',size=12);d.box(104,127,73,35,'dense',size=12)
        d.arrow(72,90,100,68);d.arrow(72,116,100,143);d.arrow(182,62,221,91);d.arrow(182,144,221,114)
        d.box(226,79,56,49,'rank',True,size=13);d.arrow(288,103,304,103);d.box(309,80,35,47,'[1]',size=13)
        d.footer('relevance + access → grounded answer')
    elif scene=='agent':
        d.tag('stateful tool execution')
        for x,label in [(20,'plan'),(104,'tool'),(192,'observe'),(280,'answer')]:d.box(x,71,61,43,label,label=='tool',size=11)
        for x in [85,170,257]:d.arrow(x,92,x+13,92)
        d.path('M223,122 L223,147 L136,147 L136,122',d.orange,2);d.text(180,171,'retry within budget',12,d.orange)
        d.text(136,56,'scope: read',11)
    elif scene=='evaluation':
        d.tag('compare the same evaluation cases')
        for i,lab in enumerate(['C1','C2','C3']):d.text(159+i*64,52,lab,12)
        for y,name,values in [(73,'v1',[0,1,1]),(122,'v2',[1,1,0])]:
            d.text(72,y+23,name,16,mono=True)
            for i,v in enumerate(values):
                d.box(135+i*64,y,47,32,'✓' if v else '',bool(v),size=18)
                if not v:d.text(158+i*64,y+21,'×',20,d.red)
        d.footer('C1 improves · C3 regresses')
    elif scene=='recommendation':
        d.tag('retrieve → rank → serve')
        for y,w,n in [(47,272,'1,000'),(92,187,'100'),(137,96,'10')]:
            d.path(f'M{180-w/2},{y} L{180+w/2},{y} L{180+w/2-13},{y+31} L{180-w/2+13},{y+31} Z',d.accent,1.5,d.soft if y<137 else d.accent)
            d.text(180,y+22,n,16,d.paper if y==137 else d.ink,mono=True)
        d.line(180,80,180,87,d.accent,2);d.line(180,125,180,132,d.accent,2)
    elif scene=='llm-architecture':
        d.tag('latency · quality · cost')
        d.box(20,77,60,43,'request',size=10);d.box(113,77,65,43,'router',True,size=12)
        d.box(220,40,72,36,'retrieve',size=10);d.box(220,130,72,36,'model',size=12)
        d.arrow(84,99,106,99);d.arrow(182,91,213,60);d.arrow(182,108,213,147)
        d.path('M298,58 L327,58 L327,149 L298,149',d.accent,2)
        d.text(326,105,'✓',22,d.accent);d.footer('one trace connects evidence to the answer')
    elif scene=='daily':
        d.tag('a small step, then a new question')
        for i,v in enumerate(['M','T','W','T','F','S','S']):
            x=27+i*44;d.text(x+18,55,v,11);d.box(x,67,36,40,'✓' if i<3 else ('4' if i==3 else '·'),i<3,size=17)
            if i==3:d.rect(x-3,64,42,46,'none',d.accent,9,2)
        d.path('M45,124 L45,143 L177,143',d.accent,2);d.arrow(177,143,177,117);d.footer('recall → practice → return')
    elif scene=='recall':
        d.tag('retrieve before revealing')
        d.rect(29,47,115,105,d.paper,d.soft,9)
        for i,w in enumerate([72,85,56,77]):d.line(44,69+i*20,44+w,69+i*20,d.soft,4)
        d.rect(24,43,124,113,d.accent,d.accent,9);d.text(86,104,'closed',14,d.paper)
        d.arrow(158,100,203,100);d.rect(216,47,115,105,d.paper,d.soft,9)
        d.text(273,93,'?',31,d.accent);d.text(273,126,'explain',12);d.footer('rebuild the argument from memory')
    elif scene=='coding':
        d.tag('code + boundary cases');d.rect(24,40,186,123,d.ink,d.ink,9)
        for i,(s,col) in enumerate([('lo, hi = 0, n',d.paper),('while lo < hi:',d.soft),('  mid = (lo+hi)//2',d.paper),('  ...',d.paper),('return lo',d.soft)]):d.text(38,64+i*21,s,11,col,anchor='start',mono=True)
        for i,(case,ok) in enumerate([('[]',True),('[2,2]',True),('[1,3]',True)]):d.box(235,47+i*39,99,29,case,size=12);d.text(320,67+i*39,'✓',13,d.green)
        d.footer('empty · duplicates · boundaries')
    elif scene=='review':
        d.tag('evidence changes the next revision')
        for x,label in [(28,'v1'),(220,'v2')]:
            d.rect(x,49,112,106,d.paper,d.soft,9);d.text(x+56,73,label,17,mono=True)
            for i,w in enumerate([62,73,47]):d.line(x+18,94+i*19,x+18+w,94+i*19,d.accent if x==220 else d.soft,4)
        d.arrow(149,101,210,101);d.text(179,80,'case',11);d.text(179,130,'→ fix',11);d.footer('keep the report for every version')
    elif scene=='progress':
        d.tag('revisit after a delay')
        d.line(39,143,325,143,d.ink,1.5)
        for x,h,label in [(67,40,'D1'),(139,65,'D3'),(211,78,'D7'),(283,100,'D14')]:
            d.rect(x-19,142-h,38,h,d.accent,d.accent,5);d.text(x,164,label,12)
        d.path('M67,92 Q98,37 139,68 Q175,24 211,55 Q245,16 283,33',d.orange,2,'none','4 5')
        d.footer('new context · independent recall')
    elif scene=='research':
        d.tag('baseline / ablation / replication')
        for i,(h,label) in enumerate([(67,'base'),(103,'+ X'),(70,'− X')]):
            x=88+i*91;d.rect(x-23,151-h,46,h,d.accent if i==1 else d.soft,None,4)
            d.line(x,143-h,x,157-h,d.ink,2);d.line(x-9,143-h,x+9,143-h,d.ink,2);d.line(x-9,157-h,x+9,157-h,d.ink,2);d.text(x,171,label,12,mono=True)
        d.text(174,41,'effect of X?',13);d.line(46,153,319,153,d.ink,1.5)
    elif scene=='native':
        d.tag('priority inversion · shared lock')
        for i,label in enumerate(['high','mid','low']):d.text(53,67+i*42,label,12);d.line(86,72+i*42,328,72+i*42,d.soft,1.5)
        d.rect(88,132,62,27,d.accent,None,4);d.rect(151,90,81,27,d.orange,None,4);d.rect(233,132,45,27,d.accent,None,4)
        d.path('M153,57 L278,57',d.red,3,'none','5 5');d.box(280,46,45,27,'run',True,size=10)
        d.text(218,42,'wait for lock',11,d.red);d.footer('low holds lock · mid delays its release')
    elif scene=='principal':
        d.tag('direction → adoption → handoff')
        for i,q in enumerate(['Q1','Q2','Q3','Q4']):d.text(102+i*61,49,q,11)
        for y,label,start,end,col in [(71,'core',0,4,d.accent),(104,'pilot',1,3,d.orange),(137,'stop',0,1,d.soft)]:
            d.text(52,y+15,label,11);d.rect(79+start*61,y,(end-start)*61-8,23,col,col,4)
        d.arrow(263,146,321,146);d.text(292,176,'new owner',11);d.path('M88,139 L119,157 M119,139 L88,157',d.red,2)
    elif scene=='compiler':
        d.tag('constant folding · observable result')
        d.rect(25,43,149,119,d.paper,d.soft,8)
        for i,s in enumerate(['a = 2','b = 3','c = a + b','return c']):d.text(42,67+i*25,s,12,anchor='start',mono=True)
        d.arrow(183,102,215,102);d.box(228,80,108,44,'return 5',True,size=12);d.footer('same result · fewer IR instructions')
    elif scene=='concurrency':
        d.tag('lost update: two threads, one counter')
        d.text(76,49,'T1',13);d.text(279,49,'T2',13)
        d.line(76,59,76,163,d.soft);d.line(279,59,279,163,d.soft)
        d.box(43,66,68,28,'read 0',size=11);d.box(244,95,68,28,'read 0',size=11)
        d.arrow(113,81,220,139,d.accent,1.5);d.arrow(242,110,220,139,d.orange,1.5)
        d.box(143,136,78,29,'x = 1',True,size=13);d.footer('two increments · one update lost')
    elif scene=='transaction':
        d.tag('commit is the visibility boundary')
        d.box(29,61,83,42,'old = 1');d.box(139,61,83,42,'new = 2',True);d.arrow(116,82,132,82)
        d.line(246,41,246,155,d.orange,2,'5 5');d.text(246,31,'commit',11,d.orange)
        d.box(272,61,62,42,'2',True);d.arrow(226,82,265,82)
        d.path('M180,111 L180,143 L71,143 L71,112',d.soft,2);d.text(125,164,'rollback before commit',11)
    elif scene=='performance':
        d.tag('profile before optimizing')
        for x,y,w,label,col in [(28,48,304,'request',d.ink),(28,83,112,'CPU',d.soft),(145,83,187,'I/O',d.orange),(28,118,48,'parse',d.soft),(81,118,59,'rank',d.accent),(145,118,109,'DB',d.orange),(259,118,73,'net',d.soft)]:d.rect(x,y,w,28,col,col,4);d.text(x+w/2,y+19,label,11,d.paper if col in (d.ink,d.orange,d.accent) else d.ink)
        d.footer('the widest frame owns the most time')
    elif scene=='softmax':
        d.tag('stable softmax: subtract max')
        d.cells([1000,1001,1002],x=50,y=43,w=82,active=(2,));d.arrow(180,84,180,109)
        d.cells([-2,-1,0],x=50,y=120,w=82,active=(2,));d.footer('exp(x − max(x)) / Σ exp(x − max(x))')
    elif scene=='vector':
        d.tag('nearest neighbors in vector space')
        for x,y in [(56,141),(78,76),(120,115),(145,65),(179,149),(210,98),(253,49),(284,139),(308,88)]:d.circle(x,y,5,d.soft,d.soft)
        d.circle(161,101,47,'none',d.accent,1.5);d.node(161,101,'q',14,True)
        for p in [(120,115),(145,65),(210,98)]:d.line(161,101,*p,d.accent,1.5);d.circle(*p,6,d.paper,d.accent,2)
        d.footer('distance → top k → exact rerank')
    elif scene=='checkpoint':
        d.tag('checkpoint / crash / recover')
        d.arrow(29,98,333,98,d.ink,1.5)
        for x,l in [(69,'10'),(157,'20'),(271,'30')]:d.node(x,98,l,20,x==157)
        d.text(157,58,'saved',12);d.path('M220,80 L241,116 M241,80 L220,116',d.red,3)
        d.path('M231,132 L231,154 L157,154 L157,125',d.accent,2);d.footer('restore state · replay from step 20')
    elif scene=='compression':
        d.tag('10 MB → 2 MB · link 10 MB/s')
        d.text(43,69,'raw',11);d.rect(85,48,250,27,d.soft,d.soft,4);d.text(210,67,'1000 ms',12)
        d.text(43,116,'compressed',10)
        for x,w,color in [(85,20,d.orange),(105,50,'#087c73'),(155,5,'#7651b5')]:d.rect(x,95,w,27,color,color,1)
        d.text(212,114,'300 ms',13,'#087c73')
        d.text(67,151,'CPU 80',11,d.orange);d.text(178,151,'wire 200',11,'#087c73');d.text(290,151,'decode 20',11,'#7651b5')
        d.footer('100 MB/s: raw 100 ms < zipped 120 ms')
    elif scene=='convex-hull-trick':
        d.tag('DP[i] = min_j(m_j x_i + b_j)')
        d.arrow(44,156,319,156,d.ink,1.5);d.arrow(60,164,60,40,d.ink,1.5)
        d.text(329,160,'x',11);d.text(45,43,'y',11)
        for m,b,color in [(3,1,d.orange),(1,4,d.accent),(-1,10,d.green)]:
            d.line(60,156-9*b,280,156-9*(4*m+b),color,1.5)
        envelope=[(0,1),(1.5,5.5),(3,7),(4,6)]
        d.path('M'+' L'.join(f'{60+55*x},{156-9*y}' for x,y in envelope),d.accent,4)
        d.line(170,156,170,102,d.ink,1.5,'4 4');d.circle(170,102,5,d.accent,d.paper,2)
        d.text(189,147,'x=2',11);d.text(308,49,'3x+1',11,d.orange)
        d.text(308,85,'x+4',11,d.accent);d.text(308,115,'−x+10',11,d.green)
        d.footer('DP[i] = min(7, 6, 8) = 6')
    elif scene=='cost-budget':
        d.tag('600 req/s ÷ 150 per node = 4')
        for i in range(5):d.box(32+i*61,45,48,31,'+1' if i==4 else 'N'+str(i+1),i<4,size=12)
        d.text(180,101,'N+1: 5 nodes × 40 = 200',13)
        d.rect(30,121,300,27,d.paper,d.soft,3)
        for x,w,label,color in [(30,200,'compute 200',d.accent),(230,30,'30',d.green),(260,20,'20',d.orange)]:
            d.rect(x,121,w,27,color,color,2);d.text(x+w/2,140,label,10,d.paper)
        d.text(305,140,'50',11);d.text(180,162,'storage 30 · network 20',11)
        d.footer('total 250 / budget 300 · headroom 50')
    elif scene=='migration':
        d.tag('online migration · compare before cutover')
        d.box(22,46,80,36,'old DB',size=12);d.box(135,46,90,36,'backfill/CDC',True,size=10);d.box(258,46,80,36,'new DB',size=12)
        d.arrow(107,64,129,64);d.arrow(231,64,252,64)
        d.path('M298,87 L298,96 L62,96 L62,87',d.orange,2);d.arrow(62,96,62,87,d.orange)
        d.text(180,110,'rollback to old',10,d.orange)
        d.box(26,120,94,27,'old: 42',size=11);d.box(240,120,94,27,'new: 42',size=11)
        d.text(180,138,'shadow =',11)
        d.text(38,179,'traffic',10)
        for x,label in [(75,'5%'),(173,'50%'),(271,'100%')]:d.box(x,161,56,25,label,label=='100%',size=11)
        d.arrow(137,174,167,174);d.arrow(235,174,265,174)
    elif scene=='autograd':
        d.tag('forward: z = xw; L = z²')
        d.box(19,61,101,40,'x=2, w=3',size=12);d.box(159,61,62,40,'z=6',True,size=14);d.box(277,61,63,40,'L=36',size=13)
        d.arrow(125,81,153,81);d.arrow(227,81,271,81);d.text(138,54,'×',16);d.text(249,54,'square',10)
        d.path('M309,108 L309,141 L245,141',d.orange,2);d.arrow(261,141,245,141,d.orange)
        d.text(290,126,'2z=12',11,d.orange)
        d.box(164,125,73,31,'∂L/∂z=12',True,size=10);d.arrow(157,141,147,141,d.orange)
        d.rect(21,119,120,45,d.paper,d.soft,7);d.text(81,136,'∂L/∂x=36',11);d.text(81,155,'∂L/∂w=24',11)
        d.footer('12×w = 36 · 12×x = 24')
    elif scene=='workflow':
        d.tag('two completion points for a PDF job')
        d.box(22,45,77,34,'upload',size=12);d.arrow(105,62,134,62);d.box(141,45,85,34,'202 + id',True,size=12)
        d.text(286,66,'accepted',11,d.accent)
        d.path('M183,86 L183,101 L60,101 L60,117',d.soft,2)
        for x,label in [(22,'queue'),(141,'render'),(260,'PDF')]:d.box(x,126,77,34,label,label=='PDF',size=12)
        d.arrow(104,143,134,143);d.arrow(223,143,253,143);d.footer('accepted at 202 · ready after storage')
    elif scene=='api-contract':
        d.tag('a small API contract')
        d.rect(24,47,143,108,d.paper,d.soft,9);d.rect(193,47,143,108,d.paper,d.accent,9)
        for i,s in enumerate(['POST /jobs','file: a.pdf','tenant: A']):d.text(38,72+i*31,s,12,anchor='start',mono=True)
        for i,s in enumerate(['202 Accepted','id: 42','state: queued']):d.text(206,72+i*31,s,11,anchor='start',mono=True)
        d.arrow(171,103,187,103);d.footer('validate input · return a stable job ID')
    elif scene=='topology':
        d.tag('move slow work behind a queue')
        d.text(36,52,'short',10)
        for x,label in [(77,'API'),(192,'render')]:d.box(x,34,91,35,label,size=12)
        d.arrow(173,51,186,51)
        d.text(36,134,'long',10)
        for x,label in [(77,'API'),(166,'queue'),(255,'worker')]:d.box(x,115,76,35,label,label=='queue',size=11)
        d.arrow(156,132,162,132);d.arrow(245,132,251,132);d.footer('accept quickly · finish asynchronously')
    elif scene=='references':
        d.tag('follow a claim to its primary source')
        d.rect(30,48,119,112,d.paper,d.soft,8);d.text(89,72,'design note',12)
        for y,w in [(88,83),(104,63),(120,77),(136,48)]:d.line(46,y,46+w,y,d.soft,3)
        for y,label in [(42,'docs'),(93,'paper'),(144,'standard')]:
            d.box(226,y,105,31,label,y==42,size=12);d.arrow(156,103,218,y+15,d.accent,1.5)
        d.footer('read the assumptions, then reproduce')
    elif scene=='problem-contract':
        d.tag('two-sum contract · target = 9')
        d.cells([2,7,11],x=49,y=47,w=80,active=(0,1),labels=True)
        d.arrow(180,112,180,130);d.box(122,139,116,30,'[0, 1]',True,size=16)
        d.text(275,158,'indices',12);d.text(52,158,'2 + 7 = 9',11)
    elif scene=='triangular-count':
        d.tag('all pairs i < j · n = 5')
        for r in range(5):
            d.text(72,61+r*24,r,10)
            for c in range(5):d.box(93+c*35,44+r*24,27,18,'1' if r<c else '·',r<c,size=10)
        for c in range(5):d.text(106+c*35,36,c,10)
        d.footer('4 + 3 + 2 + 1 = 5×4/2 = 10')
    elif scene=='array-shift':
        d.tag('list.pop(0) shifts the remaining items')
        d.cells([3,5,7,9],x=55,y=43,w=58,active=(0,))
        for i in range(1,4):d.arrow(84+i*63,88,84+(i-1)*63,123,d.orange)
        d.cells([5,7,9],x=55,y=133,w=58,active=(0,1,2));d.text(291,151,'3 moves',12)
        d.footer('n−1 element shifts → O(n)')
    elif scene=='loop-costs':
        d.tag('count the work · n = 8')
        for i,(label,count) in enumerate([('scan',8),('pairs',28),('halve to 1',3)]):
            y=50+i*43;d.text(108,y+18,label,11,anchor='end');d.rect(125,y,count*6,24,d.accent if count==28 else d.soft,None,4);d.text(138+count*6,y+17,count,12)
        d.footer('8 · 8×7/2 · log₂8')
    elif scene=='fast-slow':
        d.tag('one hop vs two hops per iteration')
        for i in range(6):
            if i<5:d.arrow(48+i*52,94,67+i*52,94,d.soft,2)
            d.node(35+i*52,94,i,15,i in (2,4))
        d.arrow(139,47,139,71);d.text(139,38,'slow',12)
        d.arrow(243,140,243,118,d.orange);d.text(243,158,'fast',12,d.orange)
        d.footer('after 2 iterations: slow=2, fast=4')
    elif scene=='list-splice':
        d.tag('splice C before B · doubly linked')
        for row,labels in enumerate(['ABCD','ACBD']):
            y=48+row*79
            for i,label in enumerate(labels):
                x=31+i*81;d.box(x,y,54,31,label,label=='C',size=15)
                if i<3:d.arrow(x+58,y+9,x+76,y+9);d.arrow(x+76,y+24,x+58,y+24,d.orange,1.5)
        d.footer('reconnect both prev and next links')
    elif scene=='event-log':
        d.tag('durable event log · resume by offset')
        d.cells([100,101,102,103],x=38,y=46,w=66,active=(2,3))
        d.text(104,106,'ack = 101',13);d.arrow(210,89,210,127)
        d.box(160,134,100,29,'next: 102',True,size=13);d.footer('replay from the next unprocessed event')
    elif scene=='mod-power':
        d.tag('3^13 mod 17 · 13 = 8 + 4 + 1')
        d.cells([1,2,4,8],x=39,y=45,w=66,active=(0,2,3))
        for i,x in enumerate([72,143,214,285]):d.arrow(x,88,x,114)
        d.cells([3,9,13,16],x=39,y=125,w=66,active=(0,2,3))
        d.footer('(3 × 13 × 16) mod 17 = 12')
    elif scene=='rag-index':
        d.tag('document update → versioned index')
        d.box(22,79,65,42,'doc v2',True,size=12);d.arrow(93,100,113,100)
        for y,label in [(45,'c1'),(100,'c2')]:d.box(122,y,51,35,label,size=12)
        d.arrow(180,69,215,100);d.arrow(180,120,215,106)
        d.box(224,76,111,48,'v2 vectors',True,size=12);d.footer('replace old chunks and their embeddings')
    elif scene=='multimodal':
        d.tag('modality encoders → shared model')
        for y,label in [(39,'image'),(87,'audio'),(135,'text')]:d.box(24,y,77,29,label,size=12);d.arrow(106,y+14,160,101)
        d.box(167,79,70,44,'fuse',True,size=13);d.arrow(244,101,271,101);d.box(278,79,58,44,'answer',size=10)
        d.footer('align representations before generation')
    elif scene=='availability':
        d.tag('three zones · one unavailable')
        for i,(x,label) in enumerate([(27,'zone A'),(138,'zone B'),(249,'zone C')]):
            d.rect(x,49,84,106,d.paper,d.soft,9);d.text(x+42,70,label,11)
            d.box(x+16,88,52,40,'×' if i==1 else 'OK',i!=1,size=16)
        d.arrow(68,35,68,45);d.arrow(291,35,291,45)
        d.footer('2 healthy replicas · spare capacity')
    elif scene=='replicas':
        d.tag('asynchronous replication')
        d.box(25,76,81,44,'write v2',True,size=12);d.box(155,44,76,39,'v2',True,size=17);d.box(155,126,76,39,'v1',size=17)
        d.arrow(111,90,148,66);d.arrow(194,88,194,118,d.orange,2,'4 5');d.text(272,108,'lag',12,d.orange)
        d.text(194,34,'leader',11);d.text(277,150,'replica',11);d.footer('read replica before apply → old value')
    elif scene=='retry':
        d.tag('exponential backoff + jitter')
        d.line(43,131,327,131,d.ink,1.5)
        for x,lab in [(48,'0'),(90,'1'),(173,'3'),(315,'7')]:
            d.line(x,79,x,139,d.soft,2);d.circle(x,97,8,d.accent,d.accent);d.text(x,155,lab,12)
        for x,lab in [(69,'1s'),(131,'2s'),(244,'4s')]:d.text(x,62,lab,14,d.accent)
        d.arrow(90,111,108,111,d.orange);d.arrow(173,111,159,111,d.orange);d.arrow(315,111,296,111,d.orange)
        d.footer('spread retry times within each window')
    elif scene=='idempotency':
        d.tag('same idempotency key, same result')
        for y in [43,91,139]:d.box(25,y,93,31,'key: K7',size=12);d.arrow(123,y+15,168,105)
        d.box(175,80,77,48,'K7 → 42',True,size=12);d.arrow(258,104,280,104);d.box(286,80,55,48,'job 42',size=11)
        d.footer('record key and effect in one commit')
    elif scene=='btree':
        d.tag('B+ tree · search key 32')
        d.cells([20,40],x=125,y=42,w=52,active=(0,))
        for x,label in [(24,'5, 12'),(130,'23, 32'),(236,'45, 61')]:
            d.arrow(180,84,x+49,119);d.box(x,126,98,35,label,x==130,size=14)
        d.footer('20 ≤ 32 < 40 → middle page')
    elif scene=='index':
        d.tag('composite index (tenant, timestamp)')
        for i,(tenant,time) in enumerate([('A','09:00'),('A','10:00'),('A','11:00'),('B','09:00')]):
            d.box(72,39+i*31,53,26,tenant,i in (1,2),size=12);d.box(130,39+i*31,110,26,time,i in (1,2),size=12)
        d.path('M254,70 L272,70 L272,127 L254,127',d.accent,2);d.text(308,102,'range',11)
        d.footer('tenant A AND time ≥ 10:00')
    elif scene=='time-series':
        d.tag('label combinations = series count')
        for r,region in enumerate(['US','EU','AP']):
            d.text(43,69+r*40,region,12)
            for c,role in enumerate(['read','write']):
                x=79+c*137;y=46+r*40;d.rect(x,y,115,29,d.paper,d.soft,5)
                d.path(f'M{x+8},{y+20} l17,-7 l17,3 l17,-10 l17,8 l17,-5',d.accent if c==0 else d.orange,2)
        d.text(136,40,'read',11);d.text(273,40,'write',11);d.footer('3 regions × 2 roles = 6 series')
    elif scene=='vector-clock':
        d.tag('concurrent updates after a shared event')
        d.box(132,40,96,32,'[1,0]',size=15)
        d.arrow(141,81,96,117);d.arrow(219,81,264,117)
        d.box(41,126,109,37,'[2,0]',True,size=16);d.box(210,126,109,37,'[1,1]',True,size=16)
        d.text(180,139,'∥',24);d.footer('neither vector dominates the other')
    elif scene=='saga':
        d.tag('compensating a completed step')
        d.box(24,48,108,40,'debit ✓',True,size=14);d.box(229,48,108,40,'stock ×',size=14)
        d.arrow(140,68,221,68);d.box(24,128,108,37,'refund',True,size=14)
        d.path('M282,96 L282,146 L140,146',d.orange,2.5);d.arrow(151,146,140,146,d.orange)
        d.text(233,168,'compensate',11,d.orange);d.footer('persist each step and its outcome')
    elif scene=='training-memory':
        d.tag('mixed precision Adam · 1B parameters')
        parts=[('weights',2,d.accent),('grads',2,d.green),('master',4,d.orange),('moments',8,'#7651b5')]
        x=29
        for name,gb,color in parts:
            w=gb*18.75;d.rect(x,68,w,43,color,color,2);d.text(x+w/2,94,str(gb),14,d.paper);x+=w
        for i,(name,gb,color) in enumerate(parts):
            y=137+(i//2)*23;xx=43+(i%2)*153;d.circle(xx,y-4,4,color,color);d.text(xx+10,y,name+' '+str(gb)+' GB',11,anchor='start')
        d.text(180,50,'persistent tensors = 16 GB',13)
    elif scene=='kv-cache':
        d.tag('paged KV cache · logical → physical')
        d.text(62,52,'sequence A',11);d.text(62,133,'sequence B',11)
        d.cells([0,1,2],x=20,y=62,w=26,h=27,gap=4);d.cells([0,1],x=20,y=142,w=26,h=27,gap=4)
        for i in range(6):d.box(211+(i%3)*43,61+(i//3)*69,34,37,i,i in (1,3,4),size=14)
        for a,b in [((116,75),(205,149)),((116,84),(248,79)),((84,155),(205,79))]:d.arrow(*a,*b,d.accent,1.6)
        d.text(271,44,'block pool',11);d.footer('allocate blocks as tokens arrive')
    elif scene=='attention':
        d.tag('causal attention mask')
        for r in range(4):
            d.text(77,67+r*29,'q'+str(r),11)
            for c in range(4):d.box(101+c*43,47+r*29,34,23,'✓' if c<=r else '×',c<=r,size=12)
        for c in range(4):d.text(118+c*43,38,'k'+str(c),10)
        d.footer('position t attends only to positions ≤ t')
    elif scene=='coordinate':
        d.tag('coordinate compression preserves order')
        d.cells([10,1000,50000],x=36,y=47,w=93)
        for x in [83,181,279]:d.arrow(x,90,x,112)
        d.cells([0,1,2],x=36,y=125,w=93,active=(0,1,2));d.footer('store rank; keep original values separately')
    elif scene=='throughput':
        d.tag('pipeline capacity = slowest stage')
        for x,label,rate in [(24,'parse','8/s'),(138,'render','2/s'),(252,'write','6/s')]:
            d.box(x,65,84,48,label,label=='render',size=13);d.text(x+42,140,rate,16)
        d.arrow(113,89,131,89);d.arrow(227,89,245,89)
        d.footer('add a renderer: 2/s → 4/s total')
    elif scene=='flow':
        d.tag('flow / capacity')
        pts=[(44,101),(178,50),(178,149),(316,101)]
        for a,b,label,dx,dy in [(0,1,'3/3',0,-12),(0,2,'2/2',0,18),(1,3,'3/3',0,-12),(2,3,'2/2',0,18)]:
            p,q=pts[a],pts[b];d.node_arrow(p,q,20,d.accent,2);d.text((p[0]+q[0])/2+dx,(p[1]+q[1])/2+dy,label,12)
        for i,p in enumerate(pts):d.node(*p,['s','A','B','t'][i],20,i in (0,3))
        d.footer('flow = 5 · cut capacity = 3 + 2')
    elif scene=='convolution':
        d.tag('polynomial product / convolution')
        d.cells([1,2],x=50,y=48,w=49);d.text(180,72,'*',23);d.cells([3,4],x=210,y=48,w=49)
        d.arrow(180,90,180,112);d.cells([3,10,8],x=99,y=125,w=49,active=(1,))
        d.footer('c[1] = 1×4 + 2×3 = 10')
    elif scene=='difference':
        d.tag('range add +3 on [1,4)')
        d.cells([0,3,0,0,-3,0],x=36,y=43,w=43,active=(1,4),labels=True)
        d.arrow(180,108,180,124);d.cells([0,3,3,3,0,0],x=36,y=132,w=43,active=(1,2,3))
        d.footer('prefix sum reconstructs the updates')
    elif scene=='bst':
        d.tag('binary search tree: find 6')
        pts=[(180,48),(101,99),(259,99),(61,149),(140,149),(221,149),(299,149)]
        for a,b in [(0,1),(0,2),(1,3),(1,4),(2,5),(2,6)]:d.line(*pts[a],*pts[b],d.accent if (a,b) in ((0,1),(1,4)) else d.soft,3)
        for i,v in enumerate([8,3,10,1,6,9,14]):d.node(*pts[i],v,18,i in (0,1,4))
        d.footer('6 < 8 → left; 6 > 3 → right')
    elif scene=='matrix':
        d.tag('minimum path cost · right / down')
        grid=[[1,3,1,2],[2,1,4,1],[5,1,1,2]];selected={(0,0),(1,0),(1,1),(2,1),(2,2),(2,3)}
        for row,values in enumerate(grid):
            for col,v in enumerate(values):d.box(70+col*57,42+row*41,48,31,v,(row,col) in selected,size=15)
        d.footer('1 + 2 + 1 + 1 + 1 + 2 = 8')
    elif scene=='factorial':
        d.tag('trailing zeroes of 25!')
        for i in range(25):
            v=i+1;x=71+(i%5)*45;y=36+(i//5)*25;d.box(x,y,35,21,v,v%5==0,size=10)
            if v==25:d.rect(x-2,y-2,39,25,'none',d.orange,5,2)
        d.footer('⌊25/5⌋ + ⌊25/25⌋ = 5 + 1 = 6')
    elif scene=='bucket':
        d.tag('bucket sort: values in [0,1)')
        vals=[['.12','.21'],['.35'],['.73'],['.82']]
        for i,items in enumerate(vals):
            x=26+i*83;d.rect(x,60,69,85,d.paper,d.soft,7);d.text(x+34,48,['0–.25','.25–.5','.5–.75','.75–1'][i],10)
            for j,v in enumerate(items):d.box(x+8,74+j*31,53,24,v,i==0,size=11)
        d.footer('.12 < .21 < .35 < .73 < .82')
    elif scene=='radix':
        d.tag('radix sort: a stable ones-digit pass')
        d.cells(['170','045','075','090','802','024','002','066'],x=22,y=48,w=35,h=31,active=(0,3))
        d.arrow(180,87,180,111)
        for i,v in enumerate(['170','090','802','002','024','045','075','066']):d.box(22+i*40,122,35,31,v,i<2,size=11)
        d.footer('equal digits keep their input order')
    elif scene=='rolling-hash':
        d.tag('base = 5 · A=1, B=2, C=3, D=4')
        d.cells(['A','B','C','D'],x=77,y=45,w=47,active=(0,1,2));d.arrow(180,87,180,110)
        d.cells(['B','C','D'],x=103,y=121,w=47,active=(0,1,2));d.footer('(38 − 1×25)×5 + 4 = 69')
    elif scene=='polynomial-hash':
        d.tag('polynomial hash · base = 5')
        d.cells(['A=1','B=2','C=3'],x=55,y=45,w=79)
        for i,v in enumerate(['× 25','× 5','× 1']):d.text(94+i*84,112,v,15,mono=True)
        d.line(53,131,307,131,d.soft,1.5);d.footer('(25 + 10 + 3) mod 101 = 38')
    elif scene=='unique-string':
        d.tag('longest substring without repetition')
        d.cells(list('abca'),x=75,y=75,w=49,active=(1,2,3),labels=True)
        d.path('M99,60 L99,45 L153,45',d.orange,2);d.arrow(153,45,153,66,d.orange)
        d.footer('seen a at 0 → start = 1 → bca')
    elif scene=='biconnected':
        d.tag('articulation point')
        pts=[(55,62),(55,143),(180,103),(305,62),(305,143)]
        for a,b in [(0,1),(1,2),(2,0),(2,3),(3,4),(4,2)]:d.line(*pts[a],*pts[b],d.soft,2.5)
        for i,p in enumerate(pts):d.node(*p,'ABCDE'[i],19,i==2)
        d.circle(180,103,27,'none',d.orange,2);d.footer('remove C → two connected components')
    elif scene=='stone-game':
        d.tag('take 1, 2 or 3 stones each turn')
        for i in range(7):
            x=48+i*44;d.circle(x,89,15,d.accent if i<4 else d.soft,d.accent if i<4 else d.soft)
            if i>=4:d.path(f'M{x-9},78 L{x+9},100 M{x+9},78 L{x-9},100',d.red,2)
        d.path('M33,120 L33,134 L195,134 L195,120',d.accent,2)
        d.footer('7 − 3 = 4 · leave a multiple of 4')
    elif scene=='enumeration':
        d.tag('enumerate all triples with i < j < k')
        for x,y,s in [(43,52,'1, 2, 3'),(196,52,'1, 2, 4'),(43,116,'1, 3, 4'),(196,116,'2, 3, 4')]:d.box(x,y,121,41,s,s=='1, 2, 3',size=16)
        d.footer('choose 3 from 4 → 4 combinations')
    elif scene=='text-pipeline':
        d.tag('count words from a text stream')
        d.rect(24,50,165,108,d.paper,d.soft,9)
        d.text(38,78,'red blue red',13,anchor='start',mono=True);d.text(38,104,'blue red',13,anchor='start',mono=True)
        d.arrow(195,103,223,103)
        d.box(232,62,101,35,'red: 3',True,size=13);d.box(232,114,101,35,'blue: 2',size=13)
        d.footer('split → sort → uniq -c')
    elif scene=='monotonic-queue':
        d.tag('sliding maximum · k = 3')
        d.cells([4,1,3,2],x=75,y=43,w=49,active=(1,2,3),labels=True)
        d.arrow(180,104,180,124);d.cells([3,2],x=129,y=133,w=49,active=(0,));d.text(53,155,'deque',12);d.text(286,155,'max = 3',12)
    elif scene=='trace':
        d.tag('one request, connected spans')
        for x,y,w,label in [(31,44,297,'request'),(55,82,99,'auth'),(163,82,141,'model'),(177,120,48,'queue'),(230,120,61,'decode')]:d.rect(x,y,w,25,d.accent if label=='model' else d.soft,None,4);d.text(x+w/2,y+17,label,11,d.paper if label=='model' else d.ink)
        d.footer('trace ID links time, cost and outcome')
    else:
        return _draw('architecture' if 'system' in scene else 'coding', title)
    return d.svg()


ALIASES = {
    'daily':'daily','diagnostic':'coding','recall':'recall','coding':'coding','transfer':'tradeoff',
    'review':'review','progress':'progress','software':'transaction','ml':'ml-lifecycle',
    'research':'research','native':'native','principal':'principal','algorithms':'bfs',
    'systems':'architecture','cache':'cache','queue':'queue','concurrency':'concurrency',
    'compiler':'compiler','transaction':'transaction','consensus':'quorum','performance':'performance',
    'learning':'progress','inference':'llm-serving','runtime':'memory','codebase':'coding',
    'autograd':'autograd','capstone-autograd-engine':'autograd',
    'cost-budget':'cost-budget','migration':'migration',
    'architecture':'architecture','debug':'coding','interview':'review',
    'two-pointers':'two-pointers','unique-string':'unique-string','hash-lookup':'hash-table',
    'frequency-count':'counting','linked-reverse':'linked-list','list-splice':'list-splice',
    'monotonic-stack':'monotonic','monotonic-queue':'monotonic-queue','tree-dfs':'dfs','bfs':'bfs',
    'heap-top-k':'heap','interval-greedy':'intervals','binary-search':'binary-search',
    'backtracking':'backtracking','dp':'dp','matrix-cost':'matrix','memo-coins':'memo',
    'prefix-sum':'prefix','sliding-window':'window','bitmask-set':'bits','trie-prefix':'trie',
    'union-find':'union-find','bst-search':'bst','topological-sort':'topological',
    'insertion-sort':'sorting','merge-sort':'merge-sort','inversion-count':'merge-sort',
    'counting-sort':'counting','bucket-sort':'bucket','radix-sort':'radix','quickselect':'quickselect',
    'factorial-zeroes':'factorial','euclid-gcd':'gcd','pascal-combinations':'pascal',
    'kmp-matching':'kmp','polynomial-hash':'polynomial-hash','rolling-hash':'rolling-hash','suffix-array':'suffix',
    'fisher-yates':'shuffle','weighted-moments':'distribution','reservoir-sampling':'reservoir',
    'rejection-sampling':'rejection','lru-cache':'lru','lazy-iterator':'iterator',
    'stream-median':'median','stone-game':'stone-game','minimax-tree':'minimax','parity-lights':'parity',
    'sql-ranking':'sql','shell-frequency':'text-pipeline','thread-interleaving':'concurrency',
    'oracle-search':'binary-search','triple-enumeration':'enumeration','subset-mitm':'mitm',
    'fcfs-simulation':'event','segment-tree':'segment-tree','fenwick-tree':'fenwick',
    'ordered-set':'bst','kruskal':'mst','euler-circuit':'euler','tarjan-scc':'scc',
    'biconnected':'biconnected','bellman-ford':'shortest','convex-hull':'geometry','sweep-line':'sweep',
    'recursion-sum':'recursion','sorting':'sorting','stack':'stack-queue',
}

# Stable source lesson IDs disambiguate words such as capacity, cache and recovery.
TOPIC_SCENES = {
    'dsa': {
        'c01-contract':'problem-contract','c01-count':'triangular-count','c01-python-cost':'array-shift',
        'c01-practice':'loop-costs','c01-workflow':'prefix',
        'c12-python-costs':'complexity',
        **dict.fromkeys(['c02-fixed-window','c02-window','c02-exercises','c12-mock-window'],'window'),
        'c02-prefix':'prefix','c03-frequency':'counting','c03-checklist':'hash-table',
        'c04-fast-slow':'fast-slow','c04-dummy-gap':'fast-slow','c07-shape':'heap',
        'c07-stable-priority':'heap','c09-python':'binary-search',
        **dict.fromkeys(['c09-answer-space','c09-example-capacity','c09-checklist'],'binary-search'),
        'c10-generation':'backtracking','c10-cache':'memo',
        **dict.fromkeys(['c11-knapsack','c11-multidimensional','c11-digit-dp'],'dp'),
        'c11-convex-hull-trick':'convex-hull-trick','c12-process':'coding','c12-mock-route':'bfs',
        'c13-difference':'difference','c13-mod':'mod-power','c13-limited-stops':'shortest',
        'c15-fft':'convolution','c18-compression':'coordinate','c19-scc':'scc',
        **dict.fromkeys(['c19-a-star','c19-all-pairs','c19-zero-one-bfs'],'shortest'),
        'c19-flow-cut':'flow','c25-schedule':'llm-serving',
    },
    'sd': {
        'ch01-course-introduction':'workflow','ch01-who-will-benefit':'api-contract',
        'ch01-course-overview':'topology','ch01-references':'references',
        **dict.fromkeys(['ch02-system-requirements','ch02-performance'],'latency'),
        **dict.fromkeys(['ch02-high-availability','ch02-fault-tolerance-resilience-reliability',
                        'ch03-regions-zones-datacenters-racks-servers','c03-multi-region'],'availability'),
        'ch02-scalability':'throughput','ch02-durability':'transaction','ch02-consistency':'replicas',
        'ch03-physical-vm-container-serverless':'memory','c04-sync-async':'queue',
        'c04-messaging-patterns':'queue','c04-network-protocols':'protocol','c04-schema-evolution':'protocol',
        'c05-deduplication-cache':'idempotency','c06-queue':'queue','c06-full-empty':'queue',
        'c06-big-compute':'throughput','c07-learning-goals':'storage','c07-index':'index',
        'c07-time-series':'time-series','c07-btree':'btree','c08-learning-goals':'protocol',
        'c08-choose-protocol':'protocol','c08-push-pull':'protocol','c08-large-push':'event-log',
        'c08-capstone':'event-log','ch09-reliable-systems':'replicas','ch09-failed-requests':'retry',
        'ch09-when-retry':'idempotency','ch09-how-retry':'retry','ch09-delivery-guarantees':'idempotency',
        'ch09-consumer-offsets':'event-log','c09-vector-clocks':'vector-clock','c09-saga-outbox-cdc':'saga',
        'ch10-compression':'compression',
        'ch11-scale-consumption':'throughput','ch11-request-routing':'partition','ch11-rebalancing':'partition',
        'c12-system-overload':'queue','c12-autoscaling':'throughput','c12-autoscaling-system-design':'throughput',
        'c13-circuit-breaker':'circuit','c15-url-shortening':'short-url',
        'c17-ml-lifecycle':'ml-lifecycle','c18-training-memory':'training-memory','c18-nccl-topology':'all-reduce',
        'c19-kv-cache':'kv-cache','c19-llm-scheduler':'llm-serving','c20-rag-index':'rag-index',
        'c20-rag-security-eval':'permissions','c21-agent-state':'agent','c22-llm-economics':'tradeoff',
        'c23-search-ranking':'recommendation','c23-multimodal':'multimodal',
        'c24-capstone-requirements':'throughput','c24-capstone-failures':'availability',
    },
}


# Exact unit mechanisms take precedence over chapter or keyword motifs.
TOPIC_SCENES['dsa'].update({'c02-model': 'range-bounds', 'c02-read-write': 'stable-filter', 'c02-window': 'budget-window', 'c02-exercises': 'shortest-window', 'c03-existence': 'seen-repeat', 'c03-frequency': 'pair-count', 'c03-complement': 'complement-lookup', 'c03-prefix-hash': 'prefix-history', 'c03-value-choice': 'prefix-index', 'c03-composite': 'composite-key', 'c03-exercises': 'map-values', 'c03-checklist': 'query-before-write', 'c04-model': 'list-identity', 'c04-dummy-gap': 'fixed-gap', 'c04-merge': 'list-merge', 'c04-practice': 'list-palindrome', 'c05-brackets': 'brackets', 'c05-parsing': 'postfix', 'c05-practice': 'bracket-error', 'c05-summary': 'monotonic', 'c06-tree-bfs': 'tree-levels', 'c06-graph-dfs': 'graph-mark', 'c06-implicit': 'grid-bfs', 'c07-topk': 'heap-topk', 'c07-stream': 'heap-topk', 'c07-stable-priority': 'stable-priority', 'c07-merge': 'kway-merge', 'c08-waiting': 'shortest-job', 'c08-frontier': 'reach-frontier', 'c08-counterexamples': 'greedy-counterexample', 'c08-practice': 'shortest-job', 'c09-predicate': 'boolean-boundary', 'c09-answer-space': 'answer-capacity', 'c09-example-capacity': 'answer-capacity', 'c09-practice': 'boolean-boundary', 'c09-checklist': 'boolean-boundary', 'c10-undo': 'choose-undo', 'c10-constraints': 'queens', 'c10-checklist': 'choose-undo', 'c11-knapsack': 'knapsack', 'c11-multidimensional': 'lcs', 'c11-state-machine': 'stock-state', 'c11-state-audit': 'stock-state', 'c11-digit-dp': 'digit-dp', 'c12-mock-window': 'unique-string', 'c13-intervals': 'interval-merge', 'c18-tree-queries': 'binary-lifting', 'c18-sparse-table': 'sparse-table', 'c18-heavy-light': 'heavy-light', 'c20-orientation': 'orientation'})
TOPIC_SCENES['sd'].update({})

TOPIC_SCENES['dsa'].update({'c06-bst': 'bst-bounds', 'c07-repair': 'heap-repair', 'c09-example-bounds': 'upper-bound', 'c12-mock-window': 'label-window', 'c12-hardness': 'problem-structure', 'c13-limited-stops': 'limited-hops', 'c13-exercises': 'category-map', 'c13-checklist': 'category-map', 'c16-multi-pattern': 'multi-pattern', 'c16-suffix-automaton': 'suffix-automaton', 'c17-probability': 'equal-mean-risk', 'c19-zero-one-bfs': 'zero-one-bfs', 'c19-a-star': 'a-star', 'c19-all-pairs': 'floyd-warshall'})

TOPIC_SCENES['sd'].update({'ch02-functional-requirements': 'job-race', 'ch02-fault-tolerance-resilience-reliability': 'lease-redelivery', 'ch03-physical-vm-container-serverless': 'hosting-models', 'c04-messaging-patterns': 'queue-fanout', 'c04-blocking-io': 'inflight-budget', 'c04-encoding': 'schema-compat', 'c04-schema-evolution': 'schema-compat', 'c05-metadata-cache': 'stale-refill', 'c06-blocking-producer-consumer': 'wake-recheck', 'c06-thread-pool': 'bounded-pool', 'c06-big-compute': 'straggler-barrier', 'c07-lsm-btree': 'lsm-amplification', 'c07-page-cache': 'write-durability', 'c07-mvcc-isolation': 'write-skew', 'c08-host-discovery': 'dns-ttl', 'c08-service-discovery': 'ready-endpoints', 'c08-peer-discovery': 'peer-lookup', 'c08-push-technologies': 'push-modes', 'c08-real-push-pull': 'notify-read', 'ch09-reliable-systems': 'delivery-outcome', 'ch09-timeouts': 'timeout-unknown', 'ch11-rebalancing': 'generation-fence', 'c12-autoscaling': 'scale-lag', 'c12-autoscaling-system-design': 'desired-capacity', 'c13-fail-fast': 'ingress-validation', 'c13-bulkhead': 'isolated-pools', 'c13-shuffle-sharding': 'shuffle-subsets', 'c14-the-end': 'fanout-tail', 'c15-url-shortening': 'stale-refill', 'c16-guidelines': 'latency-decisions', 'c16-fraud-detection': 'fraud-base-rate', 'c17-feature-store': 'feature-time', 'c17-ml-serving': 'model-canary', 'c21-agent-budget': 'agent-budget', 'c24-capstone-architecture': 'architecture-planes'})

TOPIC_SCENES['dsa'].update({'c11-exercises':'stairs-count'})
TOPIC_SCENES['dsa'].update({'c06-exercises':'leaf-sum','c12-practice':'exact-label-window','c18-ordered-set':'ordered-successor'})
TOPIC_SCENES['sd'].update({'c04-acknowledgment':'ack-commit','c07-embedded':'embedded-db','c07-capstone':'rebuild-index','c08-push-pull':'pull-push-control','ch09-consumer-offsets':'offset-hole','ch09-failed-requests':'failure-decision','ch11-real-world-partitioning':'bucket-directory','ch11-partitioning-strategies':'hot-tenant-split','ch11-request-routing':'route-move','c12-load-shedding':'deadline-admission','c13-sync-async-clients':'async-inflight','c16-monitoring-system':'telemetry-freshness'})


@lru_cache(maxsize=2)
def _category_scenes(course):
    scenes={}
    if course=='dsa':
        for path in sorted((Path(__file__).resolve().parents[1]/'source').glob('categories-*.json')):
            for item in json.loads(path.read_text(encoding='utf-8')):
                scene=ALIASES.get(item.get('model'))
                if scene:
                    for key in (item.get('name'),item.get('lesson')):
                        if key:scenes[key]=scene
    return scenes

# Match the most specific meaning first. Unit titles and stable IDs both count.
SEMANTIC_RULES = [
    (r'convex.hull.trick|\bcht\b|lower.envelope|下包絡','convex-hull-trick'),
    (r'coordinate.compression|座標壓縮|離散化','coordinate'),
    (r'compression|compress|壓縮','compression'),
    (r'total.cost|\btco\b|opportunity.cost|機會成本|成本組成|容量預算|cost.budget','cost-budget'),
    (r'migration|cutover|shadow.read|backfill|資料遷移|影子讀|切流','migration'),
    (r'autograd|backprop|chain.rule|自動微分|反向傳播|鏈式法則','autograd'),
    (r'reference|參考資料|原始來源','references'),
    (r'binary.search.tree|\bbst\b|二元搜尋樹|avl|ordered.set|有序集合','bst'),
    (r'unique|不重複|重複字元','unique-string'),
    (r'matrix|矩陣','matrix'),
    (r'factorial.zero|階乘.*零|尾.*零','factorial'),
    (r'bucket.sort|桶排序','bucket'),
    (r'radix|基數排序','radix'),
    (r'rolling.hash|滾動雜湊','rolling-hash'),
    (r'polynomial.hash|雜湊函數|hash.function','polynomial-hash'),
    (r'biconnect|雙連通|articulation|割點','biconnected'),
    (r'stone.game|取石子','stone-game'),
    (r'shell|文字處理','text-pipeline'),
    (r'monotonic.queue|monotonic.deque|單調佇列','monotonic-queue'),
    (r'triple.enumerat|三層列舉','enumeration'),
    (r'checkpoint|檢查點|復原|恢復|重啟','checkpoint'),
    (r'kv.cache|continuous.batch|prefill|decode|token.排程|推論|inference|serving','llm-serving'),
    (r'flash.?attention|softmax|數值穩定','softmax'),
    (r'byte.pair|\bbpe\b|分詞|tokeniz','bpe'),
    (r'向量|nearest|近鄰|\bann\b','vector'),
    (r'\brag\b|retriev|檢索|引用|grounding|rerank','retrieval'),
    (r'all.?reduce|分散式訓練|\bfsdp\b|parallelism|\btensor.parallel|梯度同步','all-reduce'),
    (r'gpu|cuda|profile|profiling|flame|瓶頸|量測','performance'),
    (r'compiler|\bir\b|folding|\bdce\b|編譯|常數折疊','compiler'),
    (r'priority.inheritance|deadline|即時|優先權|優先級|死結|deadlock','native'),
    (r'\braft\b|\bpaxos\b|quorum|共識|仲裁|複寫|replicat','quorum'),
    (r'\bwal\b|write.ahead|\blsm\b|rocksdb|儲存引擎|日誌|compaction','storage'),
    (r'\blru\b|最近最少|淘汰|evict','lru'),
    (r'cache|快取|\bttl\b|緩存','cache'),
    (r'consisten.*hash|一致性雜湊|分區|partition|shard|熱點','partition'),
    (r'rate.limit|token.bucket|權杖桶|限流|限速|load.shed','tokens'),
    (r'circuit|breaker|斷路|熔斷|bulkhead|隔離|逾時|timeout','circuit'),
    (r'backpressure|背壓|producer|consumer|非同步|thread.pool|queueing','queue'),
    (r'\bcdn\b|edge.cache|網路|network|service.discovery|peer.discovery','cdn'),
    (r'batch|壓縮|compress','batch'),
    (r'protocol|協定|acknowledg|同步通訊|blocking|encoding','protocol'),
    (r'auth|權限|身分|身份|安全|security|permission|privacy|隱私','permissions'),
    (r'observ|trace|追蹤|可觀測|monitor','trace'),
    (r'evaluat|評估|canary|發布|release|regression|回歸','evaluation'),
    (r'recommend|推薦|multimodal|多模態|candidate','recommendation'),
    (r'agent|orchestrat|工具呼叫|tool.contract','agent'),
    (r'feature.store|drift|ml.lifecycle|特徵|漂移','ml-lifecycle'),
    (r'latency|尾延遲|\bp99\b|\bslo\b|容量|服務目標','latency'),
    (r'cpu|memory|記憶體|硬體|hardware|page.cache','memory'),
    (r'transaction|交易|commit|提交|rollback|持久化','transaction'),
    (r'concurrency|thread|並行|同步|lock|互斥|原子','concurrency'),
    (r'cost|成本|取捨|trade.?off|權衡','tradeoff'),
    (r'短網址|short.?url|shorten','short-url'),
    (r'principal|staff|策略|採用|交接|投資|接班','principal'),
    (r'ablation|消融|假設|研究|baseline|replicab','research'),
    (r'fenwick|binary.indexed','fenwick'),
    (r'segment.tree|線段樹|區間查詢','segment-tree'),
    (r'reservoir|水塘','reservoir'),
    (r'rejection.sampl|拒絕取樣','rejection'),
    (r'fisher|shuffle|洗牌|隨機化','shuffle'),
    (r'probability|statistics|機率|期望|統計','distribution'),
    (r'suffix|後綴','suffix'),
    (r'\bkmp\b|字串比對|匹配|matching','kmp'),
    (r'rolling.hash|滾動雜湊|sliding|視窗|unique.window','window'),
    (r'prefix.sum|前綴和|差分','prefix'),
    (r'two.pointer|雙指標','two-pointers'),
    (r'monotonic|單調堆|單調佇','monotonic'),
    (r'counting|bucket.sort|radix|計數|桶排序|基數排序|頻率','counting'),
    (r'merge.sort|divide.conquer|合併排序|分治|inversion|逆序','merge-sort'),
    (r'quickselect|partition.select|第.k.小|快速選取','quickselect'),
    (r'sort|排序','sorting'),
    (r'minimax|賽局|game.theory|取石子','minimax'),
    (r'parity|奇偶|不變量翻轉','parity'),
    (r'meet.in|折半|enumerat|列舉','mitm'),
    (r'simulat|事件|fcfs','event'),
    (r'convex|geometry|凸包|幾何|外積','geometry'),
    (r'sweep|掃描線','sweep'),
    (r'kruskal|spanning.tree|最小生成','mst'),
    (r'euler|歐拉','euler'),
    (r'strongly|tarjan|biconnect|雙連通|強連通','scc'),
    (r'dijkstra|bellman|shortest|最短路徑','shortest'),
    (r'topolog|拓樸','topological'),
    (r'union.find|disjoint|聯集|\bdsu\b','union-find'),
    (r'breadth|\bbfs\b|廣度','bfs'),
    (r'depth|\bdfs\b|深度','dfs'),
    (r'trie|字首樹','trie'),
    (r'binary.search|bisect|lower.bound|upper.bound|二分|oracle.search','binary-search'),
    (r'backtrack|回溯|剪枝','backtracking'),
    (r'memo|記憶化','memo'),
    (r'dynamic|tabulat|動態規劃|狀態轉移|\bdp\b|matrix|矩陣','dp'),
    (r'pascal|combinator|組合|排列數','pascal'),
    (r'\bgcd\b|euclid|最大公因','gcd'),
    (r'sieve|prime|質數|因數|數論|math','sieve'),
    (r'bitmask|bits|bit.manip|位元|遮罩','bits'),
    (r'heap|priority.queue|堆積|top.?k','heap'),
    (r'greedy|interval|貪婪','intervals'),
    (r'median|中位數|data.stream','median'),
    (r'iterator|迭代器|lazy','iterator'),
    (r'linked|鏈結|串列反轉','linked-list'),
    (r'stack|堆疊|deque|佇列|\bqueue\b','stack-queue'),
    (r'hash|雜湊|map.set|complement','hash-table'),
    (r'recurs|遞迴','recursion'),
    (r'big.o|complexity|複雜度|分析','complexity'),
    (r'\bsql\b|database|資料查詢|查詢|排名','sql'),
    (r'array|陣列|字串|string','two-pointers'),
    (r'recall|閉卷|提取|複驗','recall'),
    (r'review|評審|答辯|面試','review'),
    (r'progress|進度|進展|學習|learning','progress'),
]


def _scene(course, key, title='', fallback=None):
    key=str(key).lstrip('#')
    chapter=re.fullmatch(r'chapter-(\d+)',key)
    if chapter and 1<=int(chapter.group(1))<=len(CHAPTER_SCENES[course]):
        return CHAPTER_SCENES[course][int(chapter.group(1))-1][1]
    if key in TOPIC_SCENES[course]:return TOPIC_SCENES[course][key]
    if key in _category_scenes(course):return _category_scenes(course)[key]
    if key in ALIASES:return ALIASES[key]
    if key in SCENE_PALETTES:return key
    for text in (key.lower(),title.lower()):
        for pattern,scene in SEMANTIC_RULES:
            if re.search(pattern,text,re.I):return scene
    chapter=re.match(r'(?:ch?|chapter-)(\d{1,2})(?:-|$)',key)
    if chapter and 1<=int(chapter.group(1))<=len(CHAPTER_SCENES[course]):return CHAPTER_SCENES[course][int(chapter.group(1))-1][1]
    return fallback or ('architecture' if course=='sd' else 'coding')


def cover_svg(course, key, title=''):
    """Return an inline cover for an exact catalog key or a semantic unit title."""
    course='sd' if course in ('sd','system-design','system-design-notes') else 'dsa'
    key=str(key).lstrip('#')
    scene=_scene(course,key,title)
    if not title:
        m=re.fullmatch(r'chapter-(\d+)',key)
        title=CHAPTER_SCENES[course][int(m.group(1))-1][0] if m and 1<=int(m.group(1))<=len(CHAPTER_SCENES[course]) else key.replace('-',' ')
    return _draw(scene,title)


def cover_caption(course, key, title=''):
    """A short question inviting inspection of the visual's actual mechanism."""
    course='sd' if course in ('sd','system-design','system-design-notes') else 'dsa'
    return CAPTIONS.get(_scene(course,str(key).lstrip('#'),title),'先預測結果，再用一個小例子驗證推理。')


class _Headings(HTMLParser):
    def __init__(self):super().__init__();self.items=[];self.current=None
    def handle_starttag(self,tag,attrs):
        if tag=='h3':self.current={'id':dict(attrs).get('id',''),'text':''}
    def handle_data(self,text):
        if self.current is not None:self.current['text']+=text
    def handle_endtag(self,tag):
        if tag=='h3' and self.current is not None:
            if self.current['id']:self.items.append(self.current)
            self.current=None


def cover_catalog(course):
    """Return chapter, category, model, lesson, and practice SVGs for one course.

    Unit/category entries are read from the current course sources, so added
    material receives its own semantic lookup without a second content index.
    """
    course='sd' if course in ('sd','system-design','system-design-notes') else 'dsa'
    root=Path(__file__).resolve().parents[1]
    covers={key:cover_svg(course,key) for key in dict.fromkeys((*SCENE_PALETTES,*ALIASES))}
    for i,(title,_) in enumerate(CHAPTER_SCENES[course],1):
        key=f'chapter-{i:02}';covers[key]=cover_svg(course,key,title)
        path=root/'chapters'/f'{i:02}.html'
        if path.is_file():
            parser=_Headings();parser.feed(path.read_text(encoding='utf-8'))
            for topic in parser.items:
                scene=_scene(course,topic['id'],topic['text'],CHAPTER_SCENES[course][i-1][1])
                covers[topic['id']]=_draw(scene,' '.join(topic['text'].split()))
    if course=='dsa':
        for path in sorted((root/'source').glob('categories-*.json')):
            for item in json.loads(path.read_text(encoding='utf-8')):
                scene=ALIASES.get(item.get('model'),_scene(course,item['name'],item.get('label','')))
                art=_draw(scene,item.get('label',item['name']))
                covers[item['name']]=art
                covers.setdefault(item.get('model',''),art)
                covers.setdefault(item.get('lesson',''),art)
    covers.pop('',None)
    return covers

