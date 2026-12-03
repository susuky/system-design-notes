/* A visible route from a first lesson to an independently verified project. */
(function (root) {
  'use strict';
  const id = n => 'chapter-' + String(n).padStart(2, '0');
  const prerequisites = {
    dsa: {2:[1],3:[2],4:[2],5:[4],6:[5],7:[6],8:[2],9:[1,2],10:[6],11:[10],12:[3,6,9,11],13:[6,7,11],14:[1,2,10],15:[1,10],16:[3,13],17:[15],18:[6,9,13],19:[6,7,13],20:[2,8,14],21:[3,4,7],22:[10,11],23:[3,12],24:[10,13],25:[3,7,11,15,17]},
    sd: {2:[1],3:[2],4:[1,2],5:[3,4,7],6:[4,7],7:[3,4],8:[3,4],9:[4,6,7],10:[2,3,8],11:[5,7,9],12:[2,5,6,9],13:[4,6,8,9],14:[2,7,9,11,12,13],15:[5,7,11,12],16:[4,7,9],17:[2,3,7,16],18:[3,8,17],19:[5,10,12,17,18],20:[7,9,16,17,19],21:[6,9,13,16,19,20],22:[2,9,13,16,17,19],23:[5,7,10,17,19,20],24:[14,18,19,20,21,22]}
  };
  const phases = {
    dsa: [
      ['寫對邊界',[1,2,3,4,5],'寫得出時間與空間成本、擋住空輸入，並用合適的資料結構留住關鍵資訊。'],
      ['選對結構與搜尋',[6,7,8,9],'從不變量出發，挑對樹、堆積、指標與搜尋範圍。'],
      ['推導並驗證',[10,11,12],'從遞迴關係推導出解法，再用反例與測試驗證。'],
      ['規模與進階模型',[13,14,15,16,17,18,19,20],'把複雜輸入拆解成可計算的圖、樹、字串與狀態。'],
      ['把演算法接進服務',[21,22,23,24,25],'把演算法放進快取、限流、向量搜尋與推論排程裡驗收行為。']
    ],
    sd: [
      ['需求、容量與通訊',[1,2,3,4],'把產品需求換算成服務目標、硬體成本估算與 API 契約。'],
      ['資料與可靠性',[7,5,6,8,9],'挑選合適的儲存、快取與佇列，處理交易、傳輸與重送。'],
      ['完整服務設計',[10,11,12,13,14,15,16],'把 API、分區、資料流與故障恢復串成一套完整設計。'],
      ['大型模型基礎設施',[17,18,19],'估算 GPU 記憶體與通訊量，設計出訓練與推論路徑。'],
      ['交付 AI 產品',[20,21,22,23,24],'驗證檢索權限、Agent 行為、品質、成本與整體服務表現。']
    ]
  };
  const projects = [
    {title:'權限變更後，RAG 還能讀到舊文件嗎？', code:'code-rag-consistency', design:'rag', dsa:[3,12,21,25], sd:[16,19,20,22], deliver:'實作版本與權限過濾、設計索引更新路徑，再注入刪除與重送事件測試。', checks:['權限撤銷後，檢索結果不能再出現舊文件','更新重送時仍維持相同結果','列出索引同步落後的處理方式']},
    {title:'突發流量下的 LLM 批次排程', code:'code-admission-control', design:'llm', dsa:[7,24,25], sd:[2,19,22], deliver:'先寫出帶 token 上限與 deadline 的排程器，再估算副本數與排隊延遲。', checks:['每批 token 總數不超過系統容量','過期請求不會佔住可用位置','遇到流量尖峰與相依服務故障時有明確處理結果']},
    {title:'重試三次，訂單只執行一次', code:'code-retry-ledger', design:'orders', dsa:[3,21,23], sd:[6,7,9,13,16], deliver:'把去重、配額與重試串成可測試流程，再設計 outbox、消費端與補償機制。', checks:['同一個請求重送也不會重複扣款','單一租戶不會耗盡其他租戶的配額','故障恢復後能核對事件紀錄與最終狀態']}
  ];
  const el = (tag, text, cls) => {const node = document.createElement(tag);if(text != null)node.textContent=text;if(cls)node.className=cls;return node;};
  const link = (text, href) => {const node=el('a',text);node.href=href;return node;};
  const button = (text, run) => {const node=el('button',text,'small-button');node.type='button';node.addEventListener('click',run);return node;};

  function catalogue() {
    if (root.CodeArena) return root.CodeArena.challenges.map(item => ({...item, chapters:[item.chapter], kind:'code'}));
    return (root.DesignStudio?.scenarios || []).map(item => ({...item, id:'design-'+item.id, scenario:item.id,
      chapters:[...new Set([item.chapter,...(item.relatedChapters || [])])], kind:'design'}));
  }
  function workLinks(chapter,opts) {
    const section=el('details',null,'path-challenges'), tasks=catalogue().filter(item=>item.chapters.includes(chapter.id));
    if(!tasks.length)return null;
    const evidence=root.TrainingCore.workEvidence(opts.state,tasks);
    section.append(el('summary','實作 · '+tasks.length+' 個任務'));
    for(const task of tasks) {
      const row=el('div',null,'path-work'), evidenceRow=evidence.rows.find(item=>item.id===task.id);
      const action=button(task.title,()=>opts.openWork(task.id));action.dataset.workId=task.id;
      row.append(action);
      if(evidenceRow?.independent)row.append(el('span',evidenceRow.revisited?'間隔後再次通過':'曾獨立通過','path-earned'));
      else row.append(el('span',(task.minutes||20)+' 分鐘','training-small'));
      section.append(row);
    }
    return section;
  }
  function chapterStatus(chapter, opts) {
    const qs=opts.data.questions.filter(q=>q.chapter===chapter.id), s=opts.state;
    const correct=qs.filter(q=>s.cards[q.id]?.lastScore===1), retained=qs.filter(q=>root.TrainingCore.retained(s.cards[q.id]));
    const reading=window.CourseReaderState?.snapshot?.()?.unitRead || {};
    return {qs, correct:correct.length, retained:retained.length, read:chapter.topics.filter(t=>reading[t.id]?.done).length};
  }
  function recommend(container,opts) {
    if(!container)return;container.replaceChildren();
    const pool=opts.data.questions.filter(q=>root.TrainingCore.matchesTrack(q,opts.data.course,opts.state.settings.track));
    const lessons=opts.meta.flatMap(chapter=>chapter.topics.map(topic=>({
      topic,questions:pool.filter(q=>q.lesson===topic.id)
    }))).filter(item=>item.questions.length);
    const weak=pool.filter(q=>opts.state.cards[q.id]?.lastScore===0)
      .sort((a,b)=>(opts.state.cards[b.id].confidence==='sure')-(opts.state.cards[a.id].confidence==='sure'))[0];
    const next=lessons.find(item=>!item.questions.every(q=>opts.state.cards[q.id]?.lastScore===1));
    const review=pool.filter(q=>opts.state.cards[q.id])
      .sort((a,b)=>opts.state.cards[a.id].due-opts.state.cards[b.id].due)[0];
    const target=lessons.find(item=>item.topic.id===weak?.lesson)||next||
      lessons.find(item=>item.topic.id===review?.lesson)||lessons[0];
    if(!target)return;
    const text=el('div');text.append(el('span',weak?'先補這個觀念':next?'接著學這個單元':'回顧這個單元','training-small'),el('strong',target.topic.text));
    const actions=el('div',null,'training-actions');
    actions.append(link('讀原理','#'+target.topic.id),link('看學習路徑','#learning-path'));
    container.append(text,actions);
  }
  function mount(container, opts) {
    if(!container)return;
    container.replaceChildren();
    const legend=el('p','讀完的單元會記在閱讀進度裡；獨立答對與到期重答，則會累積成你的能力進度。','training-small');
    container.append(legend);
    const engineering=el('section',null,'path-project');engineering.append(el('h3','把知識做成作品'),el('p','從並行處理與程式碼維護起步，一路走到分散式系統、線上維運與模型訓練。每個專題都附有可執行程式、故障案例和評審任務。'),link('進入工程實戰','#engineering-path'));container.append(engineering);
    const list=el('ol',null,'learning-path-list');let opened=false;
    for(const [name, numbers, outcome] of phases[opts.data.course]) {
      const item=el('li'), section=el('details',null,'path-phase'), summary=el('summary'), heading=el('span');
      const chapters=numbers.map(n=>opts.meta.find(c=>c.id===id(n))).filter(Boolean), stats=chapters.map(c=>chapterStatus(c,opts));
      const correct=stats.reduce((n,s)=>n+s.correct,0),total=stats.reduce((n,s)=>n+s.qs.length,0);
      heading.append(el('strong',name),el('span',correct+' / '+total+' 題獨立答對','training-small'));
      summary.append(heading);section.append(summary,el('p',outcome,'path-outcome'));
      if(!opened&&correct<total){section.open=true;opened=true;}
      for(const chapter of chapters){
        const stat=chapterStatus(chapter,opts), row=el('section',null,'path-chapter'), top=el('div',null,'path-chapter-head');
        top.append(link(chapter.number+' '+chapter.short,'#'+chapter.topics[0].id),button('練這一章',()=>opts.start('chapter',chapter.id)));
        row.append(top,el('p',stat.read+' / '+chapter.topics.length+' 節讀完 · '+stat.correct+' / '+stat.qs.length+' 題獨立答對 · '+stat.retained+' 題間隔複習通過','training-small'));
        const deps=(prerequisites[opts.data.course][Number(chapter.number)]||[]).map(n=>opts.meta.find(c=>c.id===id(n))).filter(Boolean);
        if(deps.length){const prerequisitesRow=el('p','先修：','path-prerequisites');deps.forEach((c,i)=>{if(i)prerequisitesRow.append(document.createTextNode('、'));prerequisitesRow.append(link(c.short,'#'+c.topics[0].id));});row.append(prerequisitesRow);}
        const units=el('details',null,'path-units');units.append(el('summary','單元與練習'));
        for(const unit of chapter.topics){
          const qs=stat.qs.filter(q=>q.lesson===unit.id), line=el('div',null,'path-unit');
          const done=qs.length&&qs.every(q=>opts.state.cards[q.id]?.lastScore===1);
          line.append(link(unit.text.replace(/^\d+[.．、]\s*/,''),'#'+unit.id),el('span',done?'獨立答對':qs.some(q=>opts.state.cards[q.id])?'再練習':'未練習','training-small'));
          if(qs.length)line.append(button('練習',()=>opts.startQuestions(qs.map(q=>q.id),'lesson')));
          units.append(line);
        }
        row.append(units);const tasks=workLinks(chapter,opts);if(tasks)row.append(tasks);section.append(row);
      }
      item.append(section);list.append(item);
    }
    container.append(list,el('h3','跨課程工程專題'));
    const cross=el('div',null,'path-projects');
    for(const project of projects){
      const article=el('article',null,'path-project');article.append(el('h4',project.title),el('p',project.deliver));
      const criteria=el('ul');project.checks.forEach(text=>criteria.append(el('li',text)));article.append(criteria);
      const refs=el('p',null,'training-small');refs.append(document.createTextNode('先備章節：'));
      project[opts.data.course].forEach((n,i)=>{const ch=opts.meta.find(c=>c.id===id(n));if(!ch)return;if(i)refs.append(document.createTextNode('、'));refs.append(link(ch.short,'#'+ch.topics[0].id));});article.append(refs);
      const actions=el('div',null,'training-actions');
      const dsaBase=opts.data.course==='dsa'?'':'../data-structures-algorithms-notes/index.html';
      const sdBase=opts.data.course==='sd'?'':'../system-design-notes/index.html';
      if(opts.data.course==='dsa')actions.append(button('寫程式',()=>opts.openWork(project.code)));
      else actions.append(link('寫程式',dsaBase+'?challenge='+project.code+'#engineering-workshop'));
      if(opts.data.course==='sd')actions.append(button('設計與故障演練',()=>opts.openWork('design-'+project.design)));
      else actions.append(link('設計與故障演練',sdBase+'?scenario='+project.design+'#engineering-workshop'));
      const currentId=opts.data.course==='dsa'?project.code:'design-'+project.design;
      const evidence=root.TrainingCore.workEvidence(opts.state,catalogue()).rows.find(row=>row.id===currentId);
      if(evidence?.independent)article.append(el('p','本課程的實作已獨立通過','path-earned'));
      article.append(actions);cross.append(article);
    }
    container.append(cross);
    const advanced=el('section',null,'path-advanced'), cards=el('div',null,'path-advanced-list');
    advanced.append(el('h3','從解題到技術決策'));
    const steps=[
      ['獨立推理','讀完一節後合上教材自己講一遍，改掉一個前提條件，再找出能驗證結果的反例。','閉卷回想','#recall-practice'],
      ['交付工程成果','完成陌生題與可執行專題，清楚說明正確性、效能、失敗情境與修改理由。','工程實戰',opts.data.course==='dsa'?'#transfer-lab':'../data-structures-algorithms-notes/index.html#transfer-lab'],
      ['帶領跨團隊決策','用 RFC 比較替代方案，通盤處理事故、資料遷移、成本與組織取捨，交出經得起評審追問的作品。','Principal Engineer',opts.data.course==='sd'?'#principal-lab':'../system-design-notes/index.html#principal-lab']
    ];
    for(const [title,description,label,href] of steps){const item=el('article');item.append(el('h4',title),el('p',description),link(label,href));cards.append(item);}
    advanced.append(cards);container.append(advanced);
  }
  root.LearningPath={mount,recommend,catalogue,prerequisites,phases,projects};
})(window);
