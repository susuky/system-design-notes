"""Browser regression: real downloads, file import, local storage and reload.

Uses deterministic AI review fixtures; does not call a provider.
Run from a course repo with Python + Playwright Chromium installed.
"""
import json
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = r"""kind => {
 const api=kind==='career'?CourseCareerTraining:CourseProfessionalTracks;
 const id=kind==='career'?'contract':'swe-contract', method=kind==='career'?'reviewPacket':'requestReview';
 const work={artifact:'repo/v1',command:'python run.py',result:'1 row; conflicting cost 101 rejected',decision:'Preserve committed event.',english:'The duplicate fails without a new row.',changedResult:'ValueError; row count 1.',evidence:'assert count == 1'};
 let state=kind==='career'?api.initial('sd'):api.initial();
 state=api.submit(api.updateWork(state,id,work,100,'browser-writer'),id,200);
 const old=api[method](state,id);
 state=api.submit(api.updateWork(state,id,{result:'v2: restart retains 1 row'},300,'browser-writer'),id,400);
 const current=api[method](state,id);
 const session=(packet,name,at)=>({id:kind+'-'+name,startedAt:at,updatedAt:at+3,review:packet,context:JSON.stringify(packet),mode:'ai',draft:'Follow-up draft',turns:[{role:'user',content:'Defense: replay 101 and observe 1 row.',at:at+1},{role:'assistant',source:'ai',model:'browser-fixture-'+name,content:'Evidence-backed fixture response.',at:at+2,assessment:{status:'reviewed',verdict:'ready',summary:'Fixture review',criteria:packet.criterionIds.map(id=>({id,score:2,evidence:'artifact:'+id,feedback:'comment:'+id})),challenge:'Change the cost to 101.',defense:{status:'passed',evidence:'Observed 1 row.',feedback:'Predicted and reproduced the conflict.'}}}]});
 return {state,id,current,dialogue:{version:1,course:'sd',active:kind+'-current',activeAt:410,sessions:[session(old,'old',210),session(current,'current',410),{id:'unrelated-private',startedAt:500,turns:[{role:'user',content:'Unrelated private conversation.'}]}]}};
}"""


def main():
    checks = []
    with tempfile.TemporaryDirectory(prefix='review-export-browser-') as temp, sync_playwright() as p:
        temp = Path(temp)
        html = temp / 'review.html'
        html.write_text('<!doctype html><meta charset="utf-8"><title>Review export regression</title><main><div id="study"></div><div id="professional"></div><div id="career"></div></main>',encoding='utf-8')
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(accept_downloads=True)
        page = context.new_page()
        errors=[]
        page.on('pageerror',lambda error: errors.append(str(error)))

        def mount(clear=False):
            if clear:
                page.evaluate('localStorage.clear();sessionStorage.clear()')
            page.goto(html.as_uri())
            for name in ['study-dialogue.js','professional-tracks.js','career-training.js']:
                page.add_script_tag(path=str(ROOT/'source'/name))
            page.evaluate("""() => {
              window.StudyDialogue=CourseStudyDialogue.mount(document.getElementById('study'),{course:'sd'});
              window.ProfessionalPractice=CourseProfessionalTracks.mount('#professional',{course:'sd'});
              window.backCalls=0;
              window.CareerTraining=CourseCareerTraining.mount('#career',{course:'sd',onBack:()=>{window.backCalls++;}});
            }""")

        page.goto(html.as_uri())
        mount(clear=True)
        for kind in ['career','professional']:
            mount(clear=True)
            fixture=page.evaluate(FIXTURE,kind)
            instance='CareerTraining' if kind=='career' else 'ProfessionalPractice'
            prefix='career' if kind=='career' else 'prof'
            tools='.career-tools' if kind=='career' else '.professional-tools'
            page.evaluate("""({instance,fixture})=>{window[instance].importState(fixture.state);StudyDialogue.importState(fixture.dialogue);window[instance].refresh();}""",{'instance':instance,'fixture':fixture})
            page.locator(tools+' summary').click()
            with page.expect_download() as event:
                page.locator('[data-'+prefix+'-export]').click()
            archive=temp/(kind+'-progress.json')
            event.value.save_as(str(archive))
            payload=json.loads(archive.read_text(encoding='utf-8'))
            assert [s['id'] for s in payload['dialogue']['sessions']]==[kind+'-old',kind+'-current']
            assert 'Unrelated private conversation.' not in archive.read_text(encoding='utf-8')
            checks.append(kind+': actual JSON download contains current + historical AI reviews only')
            with page.expect_download() as event:
                page.locator('[data-career-portfolio]' if kind=='career' else '[data-prof-markdown]').click()
            portfolio=temp/(kind+'-portfolio.md')
            event.value.save_as(str(portfolio))
            markdown=portfolio.read_text(encoding='utf-8')
            for marker in ['browser-fixture-old','browser-fixture-current','comment:c1','artifact:c1','Defense: replay 101','答辯狀態：passed','保留版本 1']:
                assert marker in markdown,marker
            checks.append(kind+': actual Markdown download retains model, criterion evidence, defense and history')

            mount(clear=True)
            page.locator(tools+' summary').click()
            page.locator('[data-'+prefix+'-import]').set_input_files(str(archive))
            page.wait_for_function("instance=>window[instance].snapshot().rows && Object.keys(window[instance].snapshot().rows).length>0",arg=instance)
            page.wait_for_function("() => JSON.parse(localStorage.getItem('sd-study-dialogue-v1')).sessions.filter(s=>s.review).length===2")
            reviewed=page.evaluate("instance=>{const s=window[instance].snapshot(),d=StudyDialogue.snapshot();return instance==='CareerTraining'?!!CourseCareerTraining.feedbackFor(s,'contract',d):!!CourseProfessionalTracks.feedbackFor(s,'swe-contract',d);}",instance)
            assert reviewed
            checks.append(kind+': file upload restores matching AI feedback and persists both sessions')
            mount()
            reviewed=page.evaluate("instance=>{const s=window[instance].snapshot(),d=StudyDialogue.snapshot();return instance==='CareerTraining'?!!CourseCareerTraining.feedbackFor(s,'contract',d):!!CourseProfessionalTracks.feedbackFor(s,'swe-contract',d);}",instance)
            assert reviewed
            checks.append(kind+': reload retains restored AI feedback')
            page.evaluate('packet=>StudyDialogue.openReview(packet)',fixture['current'])
            page.get_by_role('button',name='回到作品修訂').click()
            expected='#career-training' if kind=='career' else '#professional-practice'
            assert page.evaluate('location.hash')==expected
            checks.append(kind+': review returns to the correct module hash')

            old=temp/(kind+'-legacy.json')
            old.write_text(json.dumps({key:value for key,value in payload.items() if key!='dialogue'}),encoding='utf-8')
            mount(clear=True)
            page.locator(tools+' summary').click()
            page.locator('[data-'+prefix+'-import]').set_input_files(str(old))
            page.wait_for_function("instance=>Object.keys(window[instance].snapshot().rows).length>0",arg=instance)
            assert page.evaluate('StudyDialogue.snapshot().sessions.filter(s=>s.review).length')==0
            checks.append(kind+': legacy JSON still imports without inventing AI reviews')

        mount(clear=True)
        page.locator('[data-prof-track]').select_option('principal')
        page.locator('[data-prof-career]').click()
        assert page.evaluate('CareerTraining.snapshot().level')=='principal'
        assert page.evaluate('CareerTraining.snapshot().role')=='swe'
        checks.append('first Staff-to-Principal entry inherits the Principal target')
        assert page.locator('.career-toolbar [data-career-back]').count()==1
        page.locator('[data-career-back]').click()
        assert page.evaluate('window.backCalls')==1
        checks.append('career back button stays in the toolbar and invokes onBack')
        page.locator('[data-career-role]').select_option('research')
        page.locator('[data-prof-track]').select_option('swe')
        page.locator('[data-prof-career]').click()
        assert page.evaluate('CareerTraining.snapshot().role')=='research'
        checks.append('later professional entry preserves personal career preferences')
        assert not errors,errors
        checks.append('no browser JavaScript errors')
        browser.close()
    print(json.dumps({'passed':True,'checks':checks},ensure_ascii=False,indent=2))


if __name__=='__main__':
    main()
