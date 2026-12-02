/* Role-specific work, with evidence learners can submit and reviewers can reproduce. */
(function(root,factory){const data=factory();if(typeof module==='object'&&module.exports)module.exports=data;if(root)root.GrowthData=data;})(typeof globalThis==='undefined'?null:globalThis,function(){
'use strict';
const task=(course,project,label,step)=>({course,project,label,step:step||''});
const roles=[{id:'swe',title:'軟體工程'},{id:'ml',title:'ML 系統'},{id:'research',title:'研究工程'}];
const levels=['Junior','Mid-level','Senior','Staff','Principal'];
// Complete checkpoint inventories keep cross-course progress honest before a passport is imported.
const projectSteps={"dsa":{"career":[{"id":"brief","title":"第 1 週：問題與基準"},{"id":"implementation","title":"第 2 週：實作與 code review"},{"id":"failure","title":"第 3 週：故障與恢復"},{"id":"experiment","title":"第 4 週：效能與消融"},{"id":"adoption","title":"第 5 週：採用與評審"},{"id":"handover","title":"第 6 週：交接與技術深談"}],"codebase-engineering":[{"id":"map","title":"追出最小重現"},{"id":"repair","title":"修復契約"},{"id":"performance","title":"效能重構"},{"id":"source-review","title":"原始碼閱讀與審查"}],"runtime-engineering":[{"id":"counter","title":"修復共享計數"},{"id":"pipeline","title":"完成有界工作流程"},{"id":"lifecycle","title":"取消與期限"},{"id":"profile","title":"效能決策審查"}],"capstone-autograd-engine":[{"id":"graph","title":"寫出共享 DAG 的反向遍歷"},{"id":"gradients","title":"讓所有形狀通過梯度對照"},{"id":"training","title":"用自己的引擎訓練模型"},{"id":"extension-review","title":"加入新運算並接受反例"}],"capstone-mixed-systems":[{"id":"implement","title":"完成四個獨立解法"},{"id":"counterexamples","title":"用反例解釋選擇"},{"id":"transfer","title":"七天後重新解題"},{"id":"review","title":"接受需求變更審查"}]},"sd":{"career":[{"id":"brief","title":"第 1 週：問題與基準"},{"id":"implementation","title":"第 2 週：實作與 code review"},{"id":"failure","title":"第 3 週：故障與恢復"},{"id":"experiment","title":"第 4 週：效能與消融"},{"id":"adoption","title":"第 5 週：採用與評審"},{"id":"handover","title":"第 6 週：交接與技術深談"}],"ml-systems":[{"id":"gradients","title":"修好梯度與遮罩"},{"id":"ablation","title":"完成五種種子的消融"},{"id":"transformer","title":"訓練因果 Transformer"},{"id":"profiling","title":"找出實際效能熱點"},{"id":"distributed","title":"對齊分散式與中央更新"},{"id":"review","title":"完成一次同儕實驗審查"}],"production-service":[{"id":"slo-contract","title":"寫出 SLI 與告警"},{"id":"slo-diagnose","title":"追出慢請求"},{"id":"slo-deploy","title":"演練部署與觀測匯出"},{"id":"slo-review","title":"主持一次事故與發版審查"}],"raft-kv":[{"id":"raft-rules","title":"寫出協定判準"},{"id":"raft-failure","title":"重現分區與恢復"},{"id":"raft-regression","title":"抓出破壞安全性的改動"},{"id":"raft-review","title":"提出下一個設計變更"}],"capstone-inference-engine":[{"id":"cache","title":"完成分頁 KV 記憶體"},{"id":"scheduler","title":"完成動態請求生命週期"},{"id":"latency","title":"用同一負載驗證效能假說"}],"capstone-parallel-training":[{"id":"tensor","title":"對齊切分模型的前反向"},{"id":"pipeline","title":"完成不等長microbatch管線"},{"id":"experts","title":"完成expert dispatch和combine"},{"id":"topology","title":"選擇並量測訓練拓樸"},{"id":"recovery","title":"故障後恢復同一條訓練軌跡"}],"capstone-principal-strategy":[{"id":"strategy","title":"提出兩年技術方向"},{"id":"investment","title":"重算受限投資組合"},{"id":"migration","title":"用故障演練證明切換與回退"},{"id":"governance","title":"完成平台契約與退出設計"},{"id":"incident","title":"用事故證據重排下一季"},{"id":"adoption","title":"帶領跨團隊採用與接班"}],"capstone-reliable-worker":[{"id":"transactions","title":"完成四個交易介面"},{"id":"faults","title":"通過真實中止與競爭"},{"id":"slo","title":"用測量選擇 worker 數量"},{"id":"rollout","title":"完成跨團隊遷移審查"}],"capstone-research-reproduction":[{"id":"hypothesis","title":"從原文提出可反駁假說"},{"id":"protocol","title":"固定資料與比較條件"},{"id":"paired-study","title":"執行完整配對實驗"},{"id":"ablation","title":"用消融挑戰自己的方法"},{"id":"research-review","title":"交付可重跑的研究論證"}],"capstone-research-stack":[{"id":"primitives","title":"完成九個核心介面"},{"id":"training","title":"訓練並恢復同一實驗"},{"id":"distribution","title":"對齊多程序梯度"},{"id":"gpu","title":"量 GPU 路徑的收益"},{"id":"research-review","title":"讓同儕重跑並挑戰假說"}],"capstone-principal-leadership":[{"id":"listen","title":"理解團隊真正的阻力"},{"id":"alignment","title":"帶領有分歧的團隊決策"},{"id":"executive","title":"向主管提出可採取行動的建議"},{"id":"delegation","title":"讓別人獨立做出好決策"},{"id":"incident","title":"事故中的溝通與信任"},{"id":"adoption","title":"驗證採用成效與交接"}],"capstone-post-training":[{"id":"preference-data","title":"來源群組切分與偏好契約"},{"id":"dpo-objective","title":"穩定 DPO loss 與梯度"},{"id":"paired-evaluation","title":"配對群組 bootstrap 與切片"},{"id":"reward-hacking","title":"代理分數反例"},{"id":"release-review","title":"成本、延遲、品質與發布決策"}]}};
const common=[
 {title:'把規格寫成正確程式',scope:'處理邊界、推導成本，讓另一位工程師重跑你的解法。',criteria:['先列出輸入契約與一個會推翻直覺解法的反例。','交付自己的程式、獨立測試與失敗前後輸出。','隔週換一組輸入，閉卷重做並解釋不變量。'],read:{dsa:[1,2,3,5,6,9,11],sd:[1,2,4,7]}},
 {title:'獨立交付一個功能',scope:'在現有程式中定位問題，從實作、測試一路做到交接。',criteria:['以最小重現說明 bug，讓回歸測試先失敗再通過。','測試錯誤路徑、資源生命週期與使用者可見行為。','另一人依 README 完成操作，再依具體回饋修訂。'],read:{dsa:[12,21,23,24],sd:[4,6,7,9,16]}},
 {title:'對完整服務與實驗負責',scope:'處理負載、故障、效能與上線條件，為自己的選擇提出量測。',criteria:['以相同工作負載比較兩個方案，交付原始輸出與重跑命令。','注入故障、恢復服務，核對不變量、積壓和使用者影響。','交付設計文件、操作手冊與有明確位置的評審回饋。'],read:{dsa:[13,18,19,21,25],sd:[5,7,9,11,13,16,19,22]}},
 {title:'讓多個團隊共同採用',scope:'協調相依服務，分段遷移，驗證別的團隊真的能接手。',criteria:['RFC 比較至少兩個可行方案，明列介面、成本與遷移順序。','在試點中演練回復與相容性，交付採用者遇到的實際問題。','依回饋修訂設計，寫清責任分工與逐步擴大的條件。'],read:{dsa:[18,19,23,25],sd:[10,13,16,18,19,20,23]}},
 {title:'提出可驗證的技術方向',scope:'理解別人的目標與限制，協調分歧、培養決策者，讓技術方向持續被採用。',criteria:['能準確說出反對者的理由，讓決策保留對方真正重視的條件。','用一頁建議說清楚成果、取捨、資源要求與停止條件，接受追問後修訂。','讓另一位工程師主持決策與後續交付，驗證採用者、營運結果與接班能力。'],read:{dsa:[17,23,25],sd:[14,18,19,20,21,22,24]}}
];
const work={
 swe:[
  [task('dsa','runtime-engineering','邊界、容器與資源成本'),task('dsa','capstone-mixed-systems','第一次陌生混合題')],
  [task('dsa','codebase-engineering','從既有程式修競爭問題'),task('sd','production-service','HTTP 功能與資料契約')],
  [task('dsa','capstone-mixed-systems','混合題：建模、反例與複雜度'),task('sd','capstone-reliable-worker','服務崩潰、重送與恢復')],
  [task('sd','raft-kv','分散式協定與故障'),task('sd','capstone-principal-leadership','理解採用者的限制','listen'),task('sd','career','試點採用與評審','adoption')],
  [task('sd','capstone-principal-leadership','凝聚技術方向與團隊承諾','alignment'),task('sd','capstone-principal-strategy','兩年技術方向與投資選擇','strategy'),task('sd','capstone-principal-leadership','培養下一位決策者','delegation'),task('sd','capstone-principal-strategy','跨團隊遷移與採用','adoption')]
 ],
 ml:[
  [task('dsa','runtime-engineering','記憶體、數值與執行成本'),task('sd','ml-systems','Autograd 與因果遮罩')],
  [task('dsa','capstone-autograd-engine','寫出自己的 Tensor 與梯度引擎','gradients'),task('sd','capstone-research-stack','Tokenizer、Attention、Optimizer')],
  [task('sd','capstone-research-stack','CPU／GPU 正確性與分散式訓練'),task('sd','capstone-reliable-worker','訓練工作恢復與資料持久化')],
  [task('sd','capstone-inference-engine','分頁 KV 與連續批次','scheduler'),task('sd','capstone-parallel-training','張量、流水線與專家平行','tensor'),task('sd','capstone-post-training','偏好學習與上線評估'),task('sd','capstone-principal-leadership','協調平台與產品的取捨','alignment')],
  [task('sd','capstone-principal-leadership','向主管提出算力投資建議','executive'),task('sd','capstone-principal-strategy','算力投資與停止條件','investment'),task('sd','capstone-principal-leadership','讓平台團隊獨立承擔決策','delegation'),task('sd','capstone-parallel-training','跨主機拓撲與故障恢復','recovery')]
 ],
 research:[
  [task('dsa','runtime-engineering','數值計算與程式驗證'),task('sd','ml-systems','從梯度推到模型')],
  [task('dsa','capstone-autograd-engine','從計算圖推導反向傳播','graph'),task('sd','capstone-research-stack','完成訓練各環節')],
  [task('sd','capstone-research-reproduction','把論文主張寫成可反駁假說','hypothesis'),task('sd','capstone-research-stack','完整訓練與續跑','training')],
  [task('sd','capstone-research-reproduction','配對多 seed 與消融實驗','paired-study'),task('sd','capstone-parallel-training','分散式模型與梯度對照','tensor'),task('sd','capstone-post-training','偏好目標、評測與反例'),task('sd','capstone-principal-leadership','協調研究與產品團隊','alignment')],
  [task('sd','capstone-principal-leadership','讓研究建議形成可執行決策','executive'),task('sd','capstone-research-reproduction','提出延伸研究並交付評審','research-review'),task('sd','capstone-principal-leadership','培養獨立研究與評審能力','delegation'),task('sd','capstone-principal-strategy','研究投資與下一季決策','investment')]
 ]
};
const roleNotes={
 swe:['解題正確性與可讀性','維護現有服務與資料契約','負載、可靠性與完整交付','相依系統、遷移與採用','組織技術方向與工程成長'],
 ml:['線性代數、梯度與資源模型','資料管線、訓練與推論','效能剖析、核心計算與分散式訓練','跨團隊模型平台與容量配置','算力效率、產品品質與平台投資'],
 research:['機率、數值與可重現實驗','模型、優化器與評測資料','消融、對照、誤差來源與效能實作','研究方法轉成可重用工具','研究投資、負面結果與技術方向']
};
const sources=[
 {title:'Google：設計與程式評審',url:'https://google.github.io/eng-practices/review/reviewer/looking-for.html'},
 {title:'Google SRE：建立 SLO',url:'https://sre.google/workbook/implementing-slos/'},
 {title:'OpenAI：Research Engineer 的工作',url:'https://openai.com/careers/research-engineer-san-francisco/'},
 {title:'Amazon：Principal Engineer 的職責',url:'https://www.amazon.jobs/en/jobs/10587257/principal-engineer-amazon-software-builder-experience-asbx'}
];
const followups={
 'dsa-lower-bound':['dsa-extension-lower-empty','dsa-extension-lower-equal'],
 'dsa-bfs-discovery':['dsa-extension-bfs-cost-change','dsa-extension-bfs-disconnected'],
 'dsa-knapsack-direction':['dsa-extension-zeroone-item'],
 'dsa-softmax-stable':['dsa-extension-softmax-uniform','dsa-extension-softmax-denominator'],
 'dsa-slice-cost':['dsa-extension-probe-double'],
 'dsa-test-boundary':['dsa-extension-property-counter'],
 'dsa-prefix-query-order':['dsa-prefix-count'],
 'dsa-prefix-count':['dsa-prefix-query-order'],
 'dsa-check-c13-union-find':['dsa-extension-union-redundant','dsa-extension-union-bridge'],
 'sd-04-ack':['sd-09-idempotency','sd-09-offset'],
 'sd-03-state':['sd-11-fence'],
 'sd-05-race':['sd-15-revoke'],
 'sd-06-backlog':['sd-06-drain','sd-12-scale'],
 'sd-06-drain':['sd-06-backlog','sd-12-scale'],
 'sd-17-pit':['sd-17-features','sd-23-freshness'],
 'sd-17-features':['sd-17-pit','sd-23-freshness'],
 'sd-18-memory':['sd-review-number-18','sd-review-number-22'],
 'sd-20-access':['sd-16-auth','sd-review-choice-60'],
 'sd-22-release':['sd-16-precision','sd-review-choice-49']
};
const advanced=[
 {id:'leadership',title:'Principal：協作與影響力',description:'在同一個跨團隊案例中，練習傾聽、協商、向上溝通、授權、事故應對與採用。',units:[
  task('sd','capstone-principal-leadership','理解團隊真正的阻力','listen'),
  task('sd','capstone-principal-leadership','帶領有分歧的團隊決策','alignment'),
  task('sd','capstone-principal-leadership','向主管提出可採取行動的建議','executive'),
  task('sd','capstone-principal-leadership','讓別人獨立做出好決策','delegation'),
  task('sd','capstone-principal-leadership','事故中的溝通與信任','incident'),
  task('sd','capstone-principal-leadership','驗證採用成效與交接','adoption')
 ]},
 {id:'principal',title:'Principal Engineer',description:'沿著八季平台案例，交付策略、投資、遷移與跨團隊採用。',units:[
  task('sd','capstone-principal-strategy','兩年技術方向','strategy'),
  task('sd','capstone-principal-strategy','受限預算下的投資組合','investment'),
  task('sd','capstone-principal-strategy','資料遷移、切換與回退','migration'),
  task('sd','capstone-principal-strategy','平台契約與治理','governance'),
  task('sd','capstone-principal-strategy','事故後的技術決策','incident'),
  task('sd','capstone-principal-strategy','跨團隊採用與接班','adoption')
 ]},
 {id:'frontier',title:'Frontier AI Research Engineer',description:'從梯度引擎走到推論、平行訓練，再完成可重跑的研究。',units:[
  task('dsa','capstone-autograd-engine','計算圖與反向拓撲','graph'),
  task('dsa','capstone-autograd-engine','Broadcast、矩陣與梯度對照','gradients'),
  task('dsa','capstone-autograd-engine','用自己的引擎訓練模型','training'),
  task('dsa','capstone-autograd-engine','擴充運算子與程式評審','extension-review'),
  task('sd','capstone-research-stack','Tokenizer、Attention 與 Optimizer','primitives'),
  task('sd','capstone-research-stack','訓練、資料切分與續跑','training'),
  task('sd','capstone-research-stack','多程序梯度與中央結果對照','distribution'),
  task('sd','capstone-research-stack','GPU kernel 正確性與效能','gpu'),
  task('sd','capstone-research-stack','獨立重跑與研究主張審查','research-review'),
  task('sd','capstone-inference-engine','分頁 KV cache','cache'),
  task('sd','capstone-inference-engine','連續批次與請求生命週期','scheduler'),
  task('sd','capstone-inference-engine','Prefill、decode 與延遲取捨','latency'),
  task('sd','capstone-parallel-training','張量平行的數值與梯度','tensor'),
  task('sd','capstone-parallel-training','流水線與 microbatch','pipeline'),
  task('sd','capstone-parallel-training','專家路由與跨 rank 交換','experts'),
  task('sd','capstone-parallel-training','跨主機拓撲與通訊成本','topology'),
  task('sd','capstone-parallel-training','故障恢復與等價續跑','recovery'),
  task('sd','capstone-research-reproduction','閱讀論文並提出假說','hypothesis'),
  task('sd','capstone-research-reproduction','凍結實驗規則與資料邊界','protocol'),
  task('sd','capstone-research-reproduction','配對多 seed 與不確定性','paired-study'),
  task('sd','capstone-research-reproduction','消融、反例與延伸方法','ablation'),
  task('sd','capstone-research-reproduction','研究報告與獨立重跑','research-review'),
  task('sd','capstone-post-training','來源群組切分與偏好契約','preference-data'),
  task('sd','capstone-post-training','穩定 DPO loss 與梯度','dpo-objective'),
  task('sd','capstone-post-training','配對群組 bootstrap 與切片','paired-evaluation'),
  task('sd','capstone-post-training','代理分數反例','reward-hacking'),
  task('sd','capstone-post-training','成本、延遲、品質與發布決策','release-review')
 ]}
];
function advancedFor(role,level){return advanced.filter(t=>t.id==='principal'||t.id==='leadership'?level>=3:role!=='swe'&&level>=1);}
function stages(role){return common.map((s,i)=>({...s,id:String(i),level:levels[i],focus:roleNotes[role][i],tasks:work[role][i]}));}
return {roles,levels,projectSteps,stages,sources,followups,advanced,advancedFor};
});
