(function(root){
  'use strict';
  const fmt=(value,places=6)=>Number(value).toFixed(places).replace(/\.?0+$/,'');
  function gradient(x,step){
    const q=x*x,p=q*x;
    return {x,q,p,z:q+p,dx:step>=3?q+2*x*(1+x):step>=2?q:0,dq:step>=2?1+x:step>=1?1:0,dp:step>=1?1:0,dz:step>=1?1:0};
  }
  function weighted(n0,n1,g0=2,g1=8){
    const total=n0+n1;
    return {total,scale0:2*n0/total,scale1:2*n1/total,naive:(g0+g1)/2,correct:(n0*g0+n1*g1)/total,weight0:1/(2*n0),weight1:1/(2*n1),tokenWeight:1/total};
  }
  function pages(step){
    const a=step>=2?7:step>=1?6:5,b=step>=3?0:4;
    const mapA=a>6?[0,2,4]:[0,2],mapB=b?[1,3]:[];
    const cells=Array.from({length:5},()=>['·','·','·']);
    for(let i=0;i<a;i++)cells[mapA[Math.floor(i/3)]][i%3]='A'+i;
    for(let i=0;i<b;i++)cells[mapB[Math.floor(i/3)]][i%3]='B'+i;
    const free=[0,1,2,3,4].filter(p=>!mapA.includes(p)&&!mapB.includes(p));
    return {a,b,mapA,mapB,cells,free};
  }
  function attention(position,wrongMask){
    const keys=wrongMask?[0]:Array.from({length:position+1},(_,i)=>i);
    const context=keys.reduce((sum,i)=>sum+(i+1)*10,0)/keys.length;
    return {keys,context,expected:10*(position+2)/2};
  }
  function dpo(policyGap,beta){
    const referenceGap=-.5,margin=beta*(policyGap-referenceGap);
    const loss=Math.max(-margin,0)+Math.log1p(Math.exp(-Math.abs(margin)));
    const sigmoidNegative=margin>=0?Math.exp(-margin)/(1+Math.exp(-margin)):1/(1+Math.exp(margin));
    return {margin,loss,chosenGradient:-beta*sigmoidNegative,rejectedGradient:beta*sigmoidNegative};
  }
  function render(scene){
    const field=name=>scene.querySelector('[name="'+name+'"]');
    const num=name=>Number(field(name).value);
    const set=(name,value)=>scene.querySelectorAll('[data-cv-value="'+name+'"]').forEach(el=>el.textContent=String(value));
    const result=scene.querySelector('[data-cv-result]');
    const kind=scene.dataset.cvModel;
    if(kind==='gradient'){
      const x=num('x'),step=num('step'),g=gradient(x,step);
      for(const key of ['x','q','p','z'])set(key,fmt(g[key]));
      for(const key of ['dx','dq','dp','dz'])set(key,step?fmt(g[key]):'—');
      const messages=[
        `x=${x}，q=${fmt(g.q)}，p=${fmt(g.p)}，z=${fmt(g.z)}。反向還沒開始。`,
        '從 z 的梯度 1 開始：加法把 1 傳給 q，也把 1 傳給 p。',
        `p=q×x：q 再收到 x=${x}，累積為 ${fmt(g.dq)}；x 先收到 q=${fmt(g.q)}。`,
        `q=x²：x 再收到 ${fmt(g.dq)}×${fmt(2*x)}=${fmt(g.dq*2*x)}。兩條路相加，dz/dx=${fmt(g.dx)}。`
      ];
      result.textContent=messages[step];
      scene.querySelectorAll('[data-cv-step]').forEach(button=>button.disabled=(step===0&&button.dataset.cvStep==='-1')||(step===3&&button.dataset.cvStep==='1'));
    }else if(kind==='weighted'){
      const n0=num('n0'),n1=num('n1'),g=weighted(n0,n1);
      set('n0',n0);set('n1',n1);set('total',g.total);set('correct',fmt(g.correct));set('naive',fmt(g.naive));
      scene.querySelectorAll('[data-cv-token]').forEach(cell=>{const [rank,index]=cell.dataset.cvToken.split(',').map(Number);cell.setAttribute('class',index<(rank?n1:n0)?'cv-filled':'cv-neutral');});
      result.textContent=`各 rank 的 mean gradient 固定為 2、8。直接平均得到 ${fmt(g.naive)}；按 ${n0}+${n1} 個 tokens 加權得到 ${fmt(g.correct)}。local loss 乘 ${2*n0}/${g.total}、${2*n1}/${g.total} 後，DDP 再除以 2，每個 token 的權重都是 1/${g.total}。`;
    }else if(kind==='pages'){
      const step=num('step'),p=pages(step);
      scene.querySelectorAll('[data-cv-cell]').forEach(el=>{const [page,offset]=el.dataset.cvCell.split(',').map(Number);el.textContent=p.cells[page][offset];});
      scene.querySelectorAll('[data-cv-page]').forEach(el=>el.setAttribute('class',p.free.includes(Number(el.dataset.cvPage))?'cv-neutral':'cv-filled'));
      set('mapA','['+p.mapA.join(', ')+']');set('mapB','['+p.mapB.join(', ')+']');set('lengthA',p.a);set('lengthB',p.b);
      const actions=['A 有 5 個 tokens，B 有 4 個 tokens。','A 追加第 6 個 token：填滿實體頁 2，不配置新頁。','A 追加第 7 個 token：邏輯頁 2 映射到新配置的實體頁 4。','取消 B：歸還實體頁 1、3，A 的資料與位置完全不變。'];
      result.textContent=actions[step]+`目前可用頁：[${p.free.join(', ')}]。`;
      scene.querySelectorAll('[data-cv-step]').forEach(button=>button.disabled=(step===0&&button.dataset.cvStep==='-1')||(step===3&&button.dataset.cvStep==='1'));
    }else if(kind==='attention'){
      const position=num('position'),wrong=field('wrong').checked,a=attention(position,wrong);
      scene.querySelectorAll('[data-cv-attention]').forEach(cell=>{const [row,col]=cell.dataset.cvAttention.split(',').map(Number);cell.setAttribute('class',row===position?(a.keys.includes(col)?'cv-dark':'cv-alert'):col<=row?'cv-filled':'cv-neutral');});
      set('query',position);set('context',fmt(a.context));
      result.textContent=`query 位置 ${position}，讀取 key [${a.keys.join(', ')}]。有效 scores 都是 0，機率各為 1/${a.keys.length}，context=${fmt(a.context)}。`+(wrong?`完整前向此列應得到 ${fmt(a.expected)}；左上角遮罩漏掉了 cache offset。`:'改動未來的 value 不會影響這一列。');
    }else if(kind==='dpo'){
      const gap=num('gap'),beta=num('beta'),d=dpo(gap,beta);
      set('gap',fmt(gap));set('margin',fmt(d.margin));set('loss',fmt(d.loss));set('gradient',fmt(d.chosenGradient));
      scene.querySelector('[data-cv-policy-dot]').setAttribute('cx',160+60*gap);
      scene.querySelector('[data-cv-policy-gap]').setAttribute('x2',160+60*gap);
      result.textContent=`policy 差=${fmt(gap)}，reference 差=−0.5，β=${fmt(beta)}。margin=${fmt(d.margin)}，loss=${fmt(d.loss)}，chosen gradient=${fmt(d.chosenGradient)}。`+(gap===-.5?'policy 與 reference 的偏好相同，loss=log 2，梯度仍會推高 chosen。':'梯度下降沿負梯度方向更新，增加 chosen 相對 rejected 的 log probability。');
    }
    const title=scene.querySelector('svg title');if(title&&result)title.textContent=result.textContent;
  }
  function attach(doc){
    doc.querySelectorAll('[data-cv-model]').forEach(render);
    doc.addEventListener('input',event=>{const scene=event.target.closest?.('[data-cv-model]');if(scene)render(scene);});
    doc.addEventListener('change',event=>{const scene=event.target.closest?.('[data-cv-model]');if(scene)render(scene);});
    doc.addEventListener('click',event=>{
      const button=event.target.closest?.('[data-cv-step],[data-cv-reset]');if(!button)return;
      const scene=button.closest('[data-cv-model]');if(!scene)return;
      if(button.hasAttribute('data-cv-reset')){
        scene.querySelectorAll('input').forEach(input=>{input.value=input.defaultValue;if(input.type==='checkbox')input.checked=input.defaultChecked;});
        scene.querySelectorAll('select').forEach(select=>{select.selectedIndex=Array.from(select.options).findIndex(option=>option.defaultSelected);if(select.selectedIndex<0)select.selectedIndex=0;});
      }else{
        const step=scene.querySelector('[name=step]');step.value=Math.max(0,Math.min(3,Number(step.value)+Number(button.dataset.cvStep)));
      }
      render(scene);
    });
  }
  const api={gradient,weighted,pages,attention,dpo,render,attach};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.CapstoneVisuals=api;
  if(root.document){if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',()=>attach(root.document),{once:true});else attach(root.document);}
})(typeof window==='object'?window:globalThis);
