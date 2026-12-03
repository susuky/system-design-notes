/* Offline, deterministic AI system design workbenches. Values are teaching models, not hardware benchmarks. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else {root.AIDesignLabs=api;api.mount(root.document);}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const f=(key,label,value,min,max,step=1)=>({key,label,value,min,max,step});
  const fmt=(x,d=2)=>Number(x.toFixed(d)).toLocaleString('en-US',{maximumFractionDigits:d});
  const out=(key,value)=>[key,value];
  const pct=x=>fmt(100*x,1)+'%';
  const defs={
    features:{
      title:'線上特徵的讀取預算',
      prompt:'先猜一下：快取命中率提高 10 個百分點能少掉多少遠端讀取？想完再調參數驗證。',
      fields:[f('rps','請求／秒',2000,1,100000),f('features','每次請求特徵數',5,1,100),f('hit','命中率 (%)',90,0,100),f('events','事件／秒',20000,0,1000000),f('bytes','每筆事件 (bytes)',500,1,100000)],
      run({rps,features,hit,events,bytes}){
        const lookups=rps*features,miss=lookups*(100-hit)/100,gb=events*bytes*86400/1e9;
        return {metrics:[out('特徵讀取／秒',fmt(lookups,0)),out('遠端讀取／秒',fmt(miss,0)),out('每日原始事件量',fmt(gb)+' GB')],note:'這裡算出的遠端讀取指的是邏輯上的特徵查詢次數；實際發出的 RPC 數量還會受批次合併與資料配置方式影響。除了盯緊命中率，也要量測特徵的新鮮度（freshness）。',ratio:hit/100,ratioLabel:'快取命中率'};
      }
    },
    training:{
      title:'分散式訓練資源估算',
      prompt:'先試試看 70B 模型的訓練狀態能不能塞進單張 GPU，再慢慢加上 GPU，觀察理想分片下能省下多少記憶體、又要跑幾天。',
      fields:[f('params','參數量（十億）',70,1,1000),f('tokens','訓練 tokens（十億）',1000,1,20000),f('state','訓練狀態 (bytes/param)',16,2,32),f('gpus','GPU 數量',64,1,32768),f('peak','每張 GPU 峰值 (TFLOP/s)',300,10,5000),f('mfu','MFU (%)',40,1,100),f('vram','單卡可用 VRAM (GB)',80,1,300)],
      run({params,tokens,state,gpus,peak,mfu,vram}){
        const total=params*state,shard=total/gpus,flops=6*params*1e9*tokens*1e9,days=flops/(gpus*peak*1e12*mfu/100)/86400;
        return {metrics:[out('總訓練狀態',fmt(total)+' GB'),out('完全分片／GPU',fmt(shard)+' GB'),out('粗估訓練天數',fmt(days)),out('單卡剩餘狀態預算',fmt(vram-shard)+' GB')],note:shard>vram?'光訓練狀態就已經超過單卡記憶體容量，得再增加分片數或降低狀態精度。':'這裡只算了理想全分片下的訓練狀態記憶體。實務上還要把 activations、暫存的 all-gather 緩衝、通訊與 I/O 開銷、checkpoint，以及實際硬體拓撲一起算進去。',ratio:Math.min(1,shard/vram),ratioLabel:'訓練狀態占單卡預算'};
      }
    },
    kv:{
      title:'KV cache 與序列容量',
      prompt:'調整 context 長度、KV heads 數量或資料精度（dtype），看看同一張 Replica 最多能同時容納幾條完整序列。',
      fields:[f('layers','Layers',32,1,256),f('heads','KV heads',8,1,128),f('dim','Head dimension',128,1,512),f('bytes','KV bytes/element',2,1,4),f('context','每條序列 tokens',8192,128,262144,128),f('vram','Replica GPU 記憶體 (GiB)',80,1,2048),f('weights','模型權重 (GiB)',40,0,2048),f('reserve','其他保留空間 (GiB)',8,0,2048)],
      run({layers,heads,dim,bytes,context,vram,weights,reserve}){
        const per=2*layers*heads*dim*bytes,seq=per*context/2**30,free=Math.max(0,vram-weights-reserve),count=Math.floor(free/seq);
        return {metrics:[out('KV / token',fmt(per/1024)+' KiB'),out('KV / 序列',fmt(seq)+' GiB'),out('KV 可用預算',fmt(free)+' GiB'),out('理想序列上限',fmt(count,0))],note:weights+reserve>=vram?'權重與保留空間已經把記憶體吃滿，沒有預算留給 KV cache 了；先調低權重、保留量或換更大的 GPU 配置。':'這裡先假設每條序列都達到所選長度來估算；實際可用容量還會受分頁管理、共享 prefix、張量平行（TP）分片、記憶體碎片與排程策略影響。',ratio:Math.min(1,(weights+reserve+count*seq)/vram),ratioLabel:'預估 GPU 記憶體占用'};
      }
    },
    retrieval:{
      title:'檢索深度 vs. Context 預算',
      prompt:'假設相關資料分別排在第 1、3、6 名。試著找出能把這三份證據完整塞進去的最低 context 預算。',
      fields:[f('k','取回候選數 k',3,1,6),f('chunk','每份 chunk tokens',300,50,2000,50),f('budget','可用 context tokens',1000,100,12000,50),f('price','輸入價格 ($/百萬 tokens)',2,0,100,.1)],
      run({k,chunk,budget,price}){
        const relevant=[1,3,6],selected=Math.min(k,Math.floor(budget/chunk)),retrieved=relevant.filter(x=>x<=k).length,used=relevant.filter(x=>x<=selected).length,tokens=selected*chunk;
        return {metrics:[out('召回 Recall@k',pct(retrieved/3)),out('實際進入 context',selected+' 份'),out('Context evidence recall',pct(used/3)),out('Context 輸入成本','$'+fmt(tokens*price/1e6,5))],note:'預設候選排序為：1 相關、2 無關、3 相關、4 與 5 無關、6 相關，並以完整 chunk 計算再按上限截斷。實務上可用重排（rerank）、去重或摘要壓縮來提升有效召回。',ratio:used/3,ratioLabel:'已送入模型的相關資料比例'};
      }
    },
    agent:{
      title:'多步任務成功率與重試成本',
      prompt:'單步成功率 95% 看起來很高，但流程一拉長就會掉得很快。試著拉長步驟數或增加重試次數，觀察端到端成功率的變化。',
      fields:[f('p','單步成功率 (%)',95,1,100),f('steps','必要步驟數',8,1,40),f('retries','每步最多重試次數',0,0,5),f('cost','每次嘗試費用 ($)',.02,0,10,.01)],
      run({p,steps,retries,cost}){
        const chance=p/100,q=1-(1-chance)**(retries+1),success=q**steps;
        const per=Array.from({length:retries+1},(_,i)=>(1-chance)**i).reduce((a,b)=>a+b,0);
        const total=per*Array.from({length:steps},(_,i)=>q**i).reduce((a,b)=>a+b,0);
        return {metrics:[out('每步最終成功率',pct(q)),out('任務成功率',pct(success)),out('平均總嘗試次數',fmt(total)),out('每成功任務期望成本','$'+fmt(cost*total/success,4))],note:'這裡假設各步驟彼此獨立、失敗機率相同，且只要有一步失敗就立刻終止。實際上同一家供應商出事時往往會連續一起掛掉；如果步驟會帶來副作用，重試時務必沿用同一個操作意圖來確保冪等。',ratio:success,ratioLabel:'任務成功率'};
      }
    },
    eval:{
      title:'比較兩個模型的成功率',
      prompt:'把兩組的樣本數從 100 調高到 1,000，同時維持相近的成功率，觀察信賴區間怎麼跟著收窄。',
      fields:[f('n1','Baseline 樣本數',100,1,100000),f('s1','Baseline 成功數',80,0,100000),f('n2','Candidate 樣本數',100,1,100000),f('s2','Candidate 成功數',85,0,100000)],
      run({n1,s1,n2,s2}){
        if(s1>n1||s2>n2)throw new Error('成功數必須小於或等於樣本數。');
        function wilson(s,n){const p=s/n,z=1.96,d=1+z*z/n,c=(p+z*z/(2*n))/d,r=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;return [Math.max(0,c-r),Math.min(1,c+r)];}
        const a=wilson(s1,n1),b=wilson(s2,n2),delta=s2/n2-s1/n1;
        return {metrics:[out('Baseline 95% Wilson CI',pct(a[0])+'–'+pct(a[1])),out('Candidate 95% Wilson CI',pct(b[0])+'–'+pct(b[1])),out('成功率差',fmt(delta*100,1)+' pp')],note:'這裡算的是各組自己的信賴區間，還不算兩組差異的正式統計檢定。如果是同一批樣本比較兩個模型，實務上會用 paired bootstrap 或 McNemar 檢定；若是線上隨機 A/B 測試，記得先訂好檢定方法與防護指標（guardrail）。',ratio:s2/n2,ratioLabel:'Candidate 成功比例'};
      }
    },
    ranking:{
      title:'候選精排的延遲預算',
      prompt:'固定端到端的延遲上限，試著一步步增加候選數量，找出精排階段不超標的最大上限。',
      fields:[f('candidates','候選數',500,1,10000),f('per','每候選處理時間 (ms)',.2,.01,100,.01),f('parallel','並行路數',10,1,128),f('other','其他階段 (ms)',100,0,2000),f('slo','目標延遲 (ms)',150,1,2000)],
      run({candidates,per,parallel,other,slo}){
        const rank=Math.ceil(candidates/parallel)*per,total=other+rank;
        return {metrics:[out('精排估算',fmt(rank)+' ms'),out('端到端估算',fmt(total)+' ms'),out('剩餘延遲預算',fmt(slo-total)+' ms'),out('判定',total<=slo?'在預算內':'超出預算')],note:'這裡先把每個候選的工作量與並行速度簡化成固定值，還沒計入 GPU padding、網路傳輸與排隊等待；上線前仍需拿實測延遲分布來校準。',ratio:Math.min(1,total/slo),ratioLabel:'目標延遲使用比例'};
      }
    },
    capacity:{
      title:'百萬使用者容量與故障演練',
      prompt:'先算出尖峰時段需要的 replica 數，再調調看故障比例或已部署數量，觀察還剩多少可用容量。',
      fields:[f('users','日活躍用戶（千人）',1000,1,100000),f('requests','每人每日請求數',10,1,1000),f('peak','尖峰倍率',5,1,20,.5),f('input','平均輸入 tokens',1200,1,100000),f('output','平均輸出 tokens',300,1,100000),f('prefill','每 replica prefill tokens/s',30000,1,1000000),f('decode','每 replica decode tokens/s',6000,1,1000000),f('reserve','預留緩衝容量 (%)',30,0,90),f('deployed','已部署 replicas',42,1,100000),f('lost','故障 replicas (%)',0,0,100)],
      run({users,requests,peak,input,output,prefill,decode,reserve,deployed,lost}){
        const daily=users*1000*requests,rps=daily/86400*peak,pi=rps*input,de=rps*output,available=deployed-Math.ceil(deployed*lost/100),head=1-reserve/100;
        const needed=Math.max(Math.ceil(pi/(prefill*head)),Math.ceil(de/(decode*head)));
        const budget=Math.min(available*prefill*head/input,available*decode*head/output);
        return {metrics:[out('尖峰 RPS',fmt(rps)),out('Prefill / Decode tokens/s',fmt(pi,0)+' / '+fmt(de,0)),out('需要 replicas',fmt(needed,0)),out('可用 replicas',fmt(available,0)),out('估計可服務 RPS',fmt(budget)),out('需削減或轉移的 RPS',fmt(Math.max(0,rps-budget)))],note:'這是把 prefill 與 decode 拆成獨立資源的粗略估算，假設每台 replica 吞吐量相同且路由均勻。如果共用 GPU，務必要用混合 workload 實測驗證；計算可用空間時，預留容量也不能跟已經故障的 replica 重複扣抵。',ratio:Math.min(1,budget/rps),ratioLabel:'尖峰可服務比例'};
      }
    }
  };
  function evaluate(key,values){
    const def=defs[key];if(!def)throw new Error('找不到對應的實驗。');
    const input={};
    for(const field of def.fields){
      const raw=values[field.key],n=Number(raw);
      if(raw===''||raw==null||!Number.isFinite(n)||n<field.min||n>field.max||Math.abs((n-field.min)/field.step-Math.round((n-field.min)/field.step))>1e-7)throw new Error(field.label+'請輸入 '+field.min+' 到 '+field.max+' 之間的數值（步進值 '+field.step+'）。');
      input[field.key]=n;
    }
    return def.run(input);
  }
  function mount(doc){
    const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
    for(const panel of doc.querySelectorAll('.ai-design-lab[data-ai-lab]')){
      const key=panel.dataset.aiLab,def=defs[key];if(!def)continue;
      const form=el('form','ai-lab-form'),fields=el('div','ai-lab-fields'),controls=el('div','ai-lab-actions'),results=el('div','ai-lab-results');
      const heading=el('h4','',def.title),prompt=el('p','ai-lab-prompt',def.prompt);
      const inputs={};
      for(const field of def.fields){
        const label=el('label','ai-lab-field'),name=el('span','',field.label),input=el('input');
        input.type='number';input.name=field.key;input.min=field.min;input.max=field.max;input.step=field.step;input.value=field.value;input.required=true;
        inputs[field.key]=input;label.append(name,input);fields.append(label);
      }
      const reset=el('button','ai-lab-reset','重設'),submit=el('button','ai-lab-submit','計算');
      reset.type='button';submit.type='submit';controls.append(submit,reset);
      const error=el('p','ai-lab-error');error.setAttribute('role','alert');error.hidden=true;
      results.setAttribute('aria-live','polite');
      form.append(fields,controls,error,results);
      panel.replaceChildren(heading,prompt,form);
      function update(){
        try{
          const values=Object.fromEntries(Object.entries(inputs).map(([k,node])=>[k,node.value]));
          const r=evaluate(key,values),grid=el('dl','ai-lab-metrics');
          for(const [label,value] of r.metrics){
            const item=el('div','ai-lab-metric');item.append(el('dt','',label),el('dd','',value));grid.append(item);
          }
          const bar=el('progress','ai-lab-meter');bar.max=1;bar.value=r.ratio;bar.setAttribute('aria-label',r.ratioLabel);
          const meterLabel=el('p','ai-lab-meter-label',r.ratioLabel+' · '+pct(r.ratio));
          results.replaceChildren(grid,meterLabel,bar,el('p','ai-lab-note',r.note));
          error.hidden=true;error.textContent='';
        }catch(e){error.textContent=e.message;error.hidden=false;results.replaceChildren();}
      }
      form.addEventListener('submit',e=>{e.preventDefault();update();});
      form.addEventListener('input',update);
      reset.addEventListener('click',()=>{for(const field of def.fields)inputs[field.key].value=field.value;update();});
      update();
    }
  }
  return {defs,evaluate,mount};
});
