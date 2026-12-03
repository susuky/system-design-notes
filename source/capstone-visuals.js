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
        `x=${x}，q=${fmt(g.q)}，p=${fmt(g.p)}，z=${fmt(g.z)}，目前還沒開始反向傳播。`,
        '從 z 的梯度 1 開始往回傳：加法節點把 1 分別傳給 q 和 p。',
        `經過 p=q×x 時，q 收到 x=${x} 並累積成 ${fmt(g.dq)}，x 則先收到 q=${fmt(g.q)}。`,
        `再經過 q=x²，x 收到 ${fmt(g.dq)}×${fmt(2*x)}=${fmt(g.dq*2*x)}；兩條路徑相加後，dz/dx=${fmt(g.dx)}。`
      ];
      result.textContent=messages[step];
      scene.querySelectorAll('[data-cv-step]').forEach(button=>button.disabled=(step===0&&button.dataset.cvStep==='-1')||(step===3&&button.dataset.cvStep==='1'));
    }else if(kind==='weighted'){
      const n0=num('n0'),n1=num('n1'),g=weighted(n0,n1);
      set('n0',n0);set('n1',n1);set('total',g.total);set('correct',fmt(g.correct));set('naive',fmt(g.naive));
      scene.querySelectorAll('[data-cv-token]').forEach(cell=>{const [rank,index]=cell.dataset.cvToken.split(',').map(Number);cell.setAttribute('class',index<(rank?n1:n0)?'cv-filled':'cv-neutral');});
      result.textContent=`兩個 rank 的平均梯度固定為 2 和 8。直接平均會得到 ${fmt(g.naive)}；改按 ${n0}+${n1} 個 token 加權後才是 ${fmt(g.correct)}。把 local loss 分別乘上 ${2*n0}/${g.total} 與 ${2*n1}/${g.total}，DDP 再除以 2，就能讓每個 token 的權重都是 1/${g.total}。`;
    }else if(kind==='pages'){
      const step=num('step'),p=pages(step);
      scene.querySelectorAll('[data-cv-cell]').forEach(el=>{const [page,offset]=el.dataset.cvCell.split(',').map(Number);el.textContent=p.cells[page][offset];});
      scene.querySelectorAll('[data-cv-page]').forEach(el=>el.setAttribute('class',p.free.includes(Number(el.dataset.cvPage))?'cv-neutral':'cv-filled'));
      set('mapA','['+p.mapA.join(', ')+']');set('mapB','['+p.mapB.join(', ')+']');set('lengthA',p.a);set('lengthB',p.b);
      const actions=['一開始 A 有 5 個 token，B 有 4 個 token。','A 新增第 6 個 token：直接填滿實體頁 2，不需要配置新頁。','A 新增第 7 個 token：邏輯頁 2 對應到新配置的實體頁 4。','取消 B 之後會釋放實體頁 1、3，A 的資料與所在位置完全不動。'];
      result.textContent=actions[step]+`目前可用頁：[${p.free.join(', ')}]。`;
      scene.querySelectorAll('[data-cv-step]').forEach(button=>button.disabled=(step===0&&button.dataset.cvStep==='-1')||(step===3&&button.dataset.cvStep==='1'));
    }else if(kind==='attention'){
      const position=num('position'),wrong=field('wrong').checked,a=attention(position,wrong);
      scene.querySelectorAll('[data-cv-attention]').forEach(cell=>{const [row,col]=cell.dataset.cvAttention.split(',').map(Number);cell.setAttribute('class',row===position?(a.keys.includes(col)?'cv-dark':'cv-alert'):col<=row?'cv-filled':'cv-neutral');});
      set('query',position);set('context',fmt(a.context));
      result.textContent=`目前 query 在位置 ${position}，會讀取 key [${a.keys.join(', ')}]。由於有效分數都是 0，注意力權重各佔 1/${a.keys.length}，算出的 context=${fmt(a.context)}。`+(wrong?`若跑完整前向傳播，這一列應得到 ${fmt(a.expected)}；這裡因為只套了左上角遮罩而漏掉 cache offset。`:'修改未來位置的 value 也不會影響這一列的結果。');
    }else if(kind==='dpo'){
      const gap=num('gap'),beta=num('beta'),d=dpo(gap,beta);
      set('gap',fmt(gap));set('margin',fmt(d.margin));set('loss',fmt(d.loss));set('gradient',fmt(d.chosenGradient));
      scene.querySelector('[data-cv-policy-dot]').setAttribute('cx',160+60*gap);
      scene.querySelector('[data-cv-policy-gap]').setAttribute('x2',160+60*gap);
      result.textContent=`policy 差值為 ${fmt(gap)}、reference 差值為 −0.5、β=${fmt(beta)}。算出的 margin=${fmt(d.margin)}，loss=${fmt(d.loss)}，chosen gradient=${fmt(d.chosenGradient)}。`+(gap===-.5?'此時 policy 與 reference 的偏好完全相同，loss=log 2，但梯度依然會把 chosen 往上推。':'梯度下降會沿著負梯度方向更新，拉開 chosen 相對 rejected 的對數機率差距。');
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
