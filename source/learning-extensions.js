/* Navigation adapters for advanced learning content. */
(function(root){
'use strict';
const text=html=>String(html||'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
function destination(pane,parameters){const url=new URL(root.location.href);url.hash=pane;for(const key of ['principalModule','principalCase','principalStage','transfer'])url.searchParams.delete(key);for(const [key,value] of Object.entries(parameters))url.searchParams.set(key,value);return url.href;}
function go(pane,activate){activate();if(root.location.hash==='#'+pane)root.CourseTraining?.route(root.document.getElementById(pane),null);else root.location.hash=pane;}
function searchEntries(){
const result=[];
for(const module of root.PrincipalData?.modules||[])result.push({id:'principal-lab',chapter:'Principal Engineer',title:module.title,text:text(module.lessonHtml)+' '+(module.exercise?.prompt||''),keywords:'RFC Principal Staff 架構 技術決策 '+(module.phase||''),nodes:[],href:destination('principal-lab',{principalModule:module.id}),activate:()=>go('principal-lab',()=>root.PrincipalLab.open({moduleId:module.id,tab:'learn'}))});
for(const scenario of root.PrincipalData?.cases||[])result.push({id:'principal-lab',chapter:'工程決策演練',title:scenario.title,text:text(scenario.brief)+' '+scenario.stages.map(s=>text(s.brief||s.context||s.prompt||s.title)).join(' '),keywords:'需求變動 決策 成本 事故 Principal',nodes:[],href:destination('principal-lab',{principalCase:scenario.id}),activate:()=>go('principal-lab',()=>root.PrincipalLab.open({caseId:scenario.id,tab:'cases'}))});
const families=root.TransferLab?.families||[];
for(const family of Array.isArray(families)?families:Object.values(families))result.push({id:'transfer-lab',chapter:'陌生題挑戰',title:family.title||family.name||family.id,text:[family.skill,family.description,family.chapter,family.kind].filter(Boolean).join(' '),keywords:'反例 變式 推理 測試 '+(family.id||''),nodes:[],href:destination('transfer-lab',{transfer:family.id}),activate:()=>go('transfer-lab',()=>root.TransferLab.open(family.id))});
result.push(...(root.EngineeringPath?.searchEntries?.()||[]),...(root.GrowthPath?.searchEntries?.()||[]));
return result;
}
root.CourseExtensions={searchEntries};
})(window);
