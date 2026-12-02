/* Role-specific work, with evidence learners can submit and reviewers can reproduce. */
(function(root,factory){const data=factory();if(typeof module==='object'&&module.exports)module.exports=data;if(root)root.GrowthData=data;})(typeof globalThis==='undefined'?null:globalThis,function(){
'use strict';
const task=(course,project,label,step)=>({course,project,label,step:step||''});
const roles=[{id:'swe',title:'軟體工程'},{id:'ml',title:'ML 系統'},{id:'research',title:'研究工程'}];
const levels=['Junior','Mid-level','Senior','Staff','Principal'];
const common=[
 {title:'把規格寫成正確程式',scope:'處理邊界、推導成本，讓另一位工程師重跑你的解法。',criteria:['先列出輸入契約與一個會推翻直覺解法的反例。','交付自己的程式、獨立測試與失敗前後輸出。','隔週換一組輸入，閉卷重做並解釋不變量。'],read:{dsa:[1,2,3,5,6,9,11],sd:[1,2,4,7]}},
 {title:'獨立交付一個功能',scope:'在現有程式中定位問題，從實作、測試一路做到交接。',criteria:['以最小重現說明 bug，讓回歸測試先失敗再通過。','測試錯誤路徑、資源生命週期與使用者可見行為。','另一人依 README 完成操作，再依具體回饋修訂。'],read:{dsa:[12,21,23,24],sd:[4,6,7,9,16]}},
 {title:'對完整服務與實驗負責',scope:'處理負載、故障、效能與上線條件，為自己的選擇提出量測。',criteria:['以相同工作負載比較兩個方案，交付原始輸出與重跑命令。','注入故障、恢復服務，核對不變量、積壓和使用者影響。','交付設計文件、操作手冊與有明確位置的評審回饋。'],read:{dsa:[13,18,19,21,25],sd:[5,7,9,11,13,16,19,22]}},
 {title:'讓多個團隊共同採用',scope:'協調相依服務，分段遷移，驗證別的團隊真的能接手。',criteria:['RFC 比較至少兩個可行方案，明列介面、成本與遷移順序。','在試點中演練回復與相容性，交付採用者遇到的實際問題。','依回饋修訂設計，寫清責任分工與逐步擴大的條件。'],read:{dsa:[18,19,23,25],sd:[10,13,16,18,19,20,23]}},
 {title:'提出可驗證的技術方向',scope:'連結產品目標、工程投資與多年演進，帶領他人做出更好的決策。',criteria:['提出季度／年度路線圖、替代投資與停止條件，量化成本和預期收益。','用實測、採用回饋與事故推翻或修正自己的假設。','交付跨團隊評審、決策修訂與交接，說明後續由誰持續驗證。'],read:{dsa:[17,23,25],sd:[14,18,19,20,21,22,24]}}
];
const work={
 swe:[
  [task('dsa','runtime-engineering','邊界、容器與資源成本'),task('dsa','capstone-mixed-systems','第一次陌生混合題')],
  [task('dsa','codebase-engineering','從既有程式修競爭問題'),task('sd','production-service','HTTP 功能與資料契約')],
  [task('dsa','capstone-mixed-systems','混合題：建模、反例與複雜度'),task('sd','capstone-reliable-worker','服務崩潰、重送與恢復')],
  [task('sd','raft-kv','分散式協定與故障'),task('sd','career','試點採用與評審','adoption')],
  [task('sd','career','技術策略與交接','handover'),task('sd','capstone-reliable-worker','將營運實測納入投資決策')]
 ],
 ml:[
  [task('dsa','runtime-engineering','記憶體、數值與執行成本'),task('sd','ml-systems','Autograd 與因果遮罩')],
  [task('dsa','capstone-mixed-systems','資源上限與租戶排程'),task('sd','capstone-research-stack','Tokenizer、Attention、Optimizer')],
  [task('sd','capstone-research-stack','CPU／GPU 正確性與分散式訓練'),task('sd','capstone-reliable-worker','訓練工作恢復與資料持久化')],
  [task('sd','career','多團隊平台試點','adoption'),task('sd','capstone-research-stack','通訊、切分與效能取捨')],
  [task('sd','career','算力投資與停止條件','handover'),task('sd','capstone-research-stack','以實驗支持平台路線圖')]
 ],
 research:[
  [task('dsa','runtime-engineering','數值計算與程式驗證'),task('sd','ml-systems','從梯度推到模型')],
  [task('sd','capstone-research-stack','完成訓練各環節'),task('dsa','capstone-mixed-systems','精確參考解與反例')],
  [task('sd','capstone-research-stack','消融、切分、重跑與誤差分析'),task('sd','career','研究結果技術深談','experiment')],
  [task('sd','career','將研究方法交給另一個團隊','adoption'),task('sd','capstone-research-stack','相同資源下比較方法')],
  [task('sd','career','研究組合與下一季決策','handover'),task('sd','capstone-research-stack','用負面結果調整研究方向')]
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
function stages(role){return common.map((s,i)=>({...s,id:String(i),level:levels[i],focus:roleNotes[role][i],tasks:work[role][i]}));}
return {roles,levels,stages,sources,followups};
});
