"""Offline journeys for selected goals, quiz priority and portable evidence.
Run with CHROMIUM_PATH pointing to Chrome: python tests/test_adaptive_goal_browser.py
Single-repository CI: append --local-only to validate foreign navigation without requiring a sibling checkout.
"""
from pathlib import Path
import os
import json
import sys
import re
from urllib.parse import urljoin, urlparse, parse_qs

EXPECTED = {
    "swe": [("runtime-engineering", "counter"), ("codebase-engineering", "map"), ("capstone-mixed-systems", "implement"), ("raft-kv", "raft-rules")],
    "ml": [("runtime-engineering", "counter"), ("capstone-autograd-engine", "gradients"), ("capstone-research-stack", "primitives"), ("capstone-inference-engine", "scheduler")],
    "research": [("runtime-engineering", "counter"), ("capstone-autograd-engine", "graph"), ("capstone-research-reproduction", "hypothesis"), ("capstone-research-reproduction", "paired-study")],
}
LEVELS = ["Junior", "Mid-level", "Senior", "Staff", "Principal"]


def main():
    from playwright.sync_api import sync_playwright, expect
    root = Path(__file__).resolve().parents[1]
    base = os.environ.get("COURSE_BASE_URL", "")
    url = urljoin(base.rstrip("/") + "/", root.name + "/index.html") if base else (root / "index.html").as_uri()
    checks = 0
    local_only = "--local-only" in sys.argv
    route_only = 0
    local_ui = 0
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, executable_path=os.environ.get("CHROMIUM_PATH"))

        def fresh(width=1440):
            context = browser.new_context(viewport={"width": width, "height": 900 if width > 500 else 844}, offline=not bool(base))
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(url + "#learning-path")
            return context, page, errors

        def choose(page, role, level):
            page.locator("#growth-role").select_option(role)
            page.locator("#growth-level").select_option(str(level))
            page.locator(".training-nav a[href='#learning-hub']").click()

        for role in EXPECTED:
            for level in range(5):
                context, page, errors = fresh(390 if level == 4 else 1440)
                choose(page, role, level)
                expect(page.locator("#training-plan-title")).to_have_text(re.compile("^" + LEVELS[level]))
                project, step = ("capstone-principal-leadership", "listen") if level == 4 else EXPECTED[role][level]
                target_course = "dsa" if project in {"runtime-engineering", "codebase-engineering", "capstone-mixed-systems", "capstone-autograd-engine"} else "sd"
                current_course = "dsa" if root.name == "data-structures-algorithms-notes" else "sd"
                if local_only and target_course != current_course:
                    target_folder = "data-structures-algorithms-notes" if target_course == "dsa" else "system-design-notes"
                    with page.expect_request(lambda request: target_folder + "/index.html" in request.url) as navigation:
                        page.locator("#training-start").click(no_wait_after=True)
                    params = parse_qs(urlparse(navigation.value.url).query)
                    assert params["project"] == [project]
                    assert params["projectStep"] == [step]
                    assert params["goalRole"] == [role]
                    assert params["goalLevel"] == [str(level)]
                    assert not errors, errors
                    context.close()
                    checks += 1
                    route_only += 1
                    continue
                page.locator("#training-start").click()
                checkpoint = page.locator('[data-eng-checkpoint="' + step + '"]')
                expect(checkpoint.locator("textarea").first).to_be_visible()
                assert page.evaluate("new URL(location.href).searchParams.get('project')") == project
                assert page.evaluate("GrowthPath.snapshot().role") == role
                assert page.evaluate("GrowthPath.snapshot().level") == level
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
                assert not errors, errors
                context.close()
                checks += 1
                local_ui += 1
        print(root.name, "PASS 15 role/level plans:", local_ui, "actual target UI journeys;", route_only, "foreign navigation targets checked", flush=True)

        context, page, errors = fresh()
        choose(page, "research", 4)
        page.evaluate("""() => {
          const q=CoursePractice.questions[0], t=Date.now()-2*86400000;
          const s=TrainingCore.record(TrainingCore.initial(CoursePractice.course),q,{valid:true,correct:true,assisted:false,answer:q.answer},t);
          localStorage.setItem(CoursePractice.course+'-training-v1',JSON.stringify(s));
        }""")
        page.reload()
        expect(page.locator("#training-plan-title")).to_have_text("把上次學過的觀念再解一次")
        page.locator("#training-start").click()
        expect(page.locator(".practice-form")).to_be_visible()
        assert page.evaluate("CourseTraining.snapshot().session.ids[0] === CoursePractice.questions[0].id")
        assert not errors, errors
        context.close()
        checks += 1
        print(root.name, "PASS due recall keeps priority over advanced project work", flush=True)

        context, page, errors = fresh()
        choose(page, "ml", 3)
        page.evaluate("""() => {
          const q=CoursePractice.questions[0],s=TrainingCore.initial(CoursePractice.course);
          s.session={ids:[q.id],cursor:0,mode:'daily',started:Date.now(),answers:{},draft:{response:'17',confidence:'sure',hint:false}};
          localStorage.setItem(CoursePractice.course+'-training-v1',JSON.stringify(s));
        }""")
        page.reload()
        expect(page.locator("#training-plan-title")).to_have_text("繼續完成這一組")
        page.locator("#training-start").click()
        expect(page.locator(".practice-form")).to_be_visible()
        assert page.evaluate("CourseTraining.snapshot().session.draft.response") == "17"
        assert not errors, errors
        context.close()
        checks += 1
        print(root.name, "PASS an unfinished response survives the selected career goal", flush=True)

        context, page, errors = fresh()
        choose(page, "swe", 2)
        result = page.evaluate("""() => {
          const id=CoursePractice.course==='dsa'?'dsa-lower-bound':'sd-04-ack';
          const q=CoursePractice.questions.find(q=>q.id===id),now=Date.now();
          const s=TrainingCore.record(TrainingCore.initial(CoursePractice.course),q,{valid:true,correct:false,assisted:false,confidence:'sure',answer:0},now);
          localStorage.setItem(CoursePractice.course+'-training-v1',JSON.stringify(s));
          return id;
        }""")
        page.reload()
        expect(page.locator("#training-start")).to_have_text("練一題新情境")
        page.locator("#training-start").click()
        assert page.evaluate("CourseTraining.snapshot().session.mode") == "transfer-repair"
        assert page.evaluate("CourseTraining.snapshot().session.ids[0]") != result
        assert not errors, errors
        context.close()
        checks += 1
        print(root.name, "PASS a real mistake directs the learner to a different repair scenario", flush=True)

        context, page, errors = fresh()
        page.evaluate("""() => {
          const c=CoursePractice.course,other=c==='dsa'?'sd':'dsa';
          const project=other==='sd'?'capstone-principal-strategy':'codebase-engineering';
          const [first,second]=GrowthData.projectSteps[other][project];
          const old={artifact:'OLDER CHECKPOINT KEPT',completedAt:10,updatedAt:10,feedback:[]};
          const reviewed={artifact:'OLD DRAFT',completedAt:10,updatedAt:10,feedback:[{artifact:'OLD DRAFT',submittedAt:10,at:11,verdict:'ready',reviewer:'Peer',comment:'OLDER REVIEW KEPT'}]};
          const fresh={artifact:'CURRENT DRAFT',completedAt:20,updatedAt:20,feedback:[]};
          const bundle=(rows,date)=>({format:'course-learning-progress',version:1,course:other,exportedAt:date,training:{course:other},storage:{[other+'-engineering-path-v1']:{projects:{[project]:{checkpoints:rows}}}}});
          const courses={dsa:[],sd:[]};
          courses[other]=[bundle({[first.id]:reviewed,[second.id]:old},'2025-01-01T00:00:00Z'),bundle({[first.id]:fresh},'2025-01-02T00:00:00Z')];
          localStorage.setItem(c+'-learning-passport-v1',JSON.stringify({format:'course-learning-passport',version:1,courses}));
        }""")
        page.reload()
        portfolio = page.evaluate("GrowthPath.exportMarkdown()")
        assert "OLDER CHECKPOINT KEPT" in portfolio
        assert "CURRENT DRAFT" in portfolio
        assert "Peer（先前版本）：OLDER REVIEW KEPT" in portfolio
        inventory_ok = page.evaluate("""() => {
          const inventory=CourseTraining.buildBundle().inventory;
          return EngineeringData.modules.every(m=>inventory[m.id].length===m.checkpoints.length);
        }""")
        assert inventory_ok
        assert not errors, errors
        context.close()
        checks += 1
        print(root.name, "PASS merged foreign portfolio, older review labels and complete portable inventory", flush=True)
        context, page, errors = fresh()
        page.locator(".training-nav a[href='#learning-progress']").click()
        bundle = page.evaluate("CourseTraining.buildBundle()")
        packet = {"format": "course-learning-passport", "version": 1, "courses": {bundle["course"]: [bundle]}}
        page.locator("#growth-passport-file").set_input_files({"name": "older-passport.json", "mimeType": "application/json", "buffer": json.dumps(packet).encode("utf8")})
        expect(page.locator(".growth-toggle input")).to_be_disabled()
        expect(page.locator(".growth-toggle input")).not_to_be_checked()
        with page.expect_navigation():
            page.get_by_role("button", name="合併學習護照", exact=True).click()
        assert page.evaluate("GrowthPath.snapshot().goalAt") == 0
        page.locator(".training-nav a[href='#learning-hub']").click()
        page.locator("#training-start").click()
        expect(page.locator("[data-sa-form]")).to_be_visible()
        assert page.evaluate("SkillAssessment.summary().inProgress")
        assert page.evaluate("SkillAssessment.snapshot().session.tasks.length") > 0
        assert page.evaluate("GrowthPath.snapshot().goalAt") == 0
        assert not errors, errors
        context.close()
        checks += 1
        print(root.name, "PASS an older passport preserves the learner's unselected goal and starts the new diagnostic", flush=True)

        if root.name == "system-design-notes":
            context, page, errors = fresh()
            choose(page, "swe", 4)
            page.evaluate("""() => {
              const now=Date.now(),m=EngineeringData.modules.find(m=>m.id==='capstone-principal-leadership'),c=m.checkpoints.find(c=>c.id==='listen');
              const practice=LeadershipStudio.initial('listen',1);practice.message='I want to understand the on-call cost before changing the plan.';
              const row={artifact:'FORMAL REVIEWED WORK',checks:c.criteria.map(()=>true),completedAt:now-2000,artifactAt:now-2000,dueAt:now+7*86400000,practiceAt:now,updatedAt:now,practice,
                feedback:[{version:2,artifact:'FORMAL REVIEWED WORK',submittedAt:now-2000,at:now-1000,verdict:'ready',reviewer:'Peer',comment:'Current formal work reviewed',
                  evaluation:c.criteria.map(criterion=>({criterion,level:2,evidence:'The peer replayed the on-call handover and checked the owner and stopping threshold.'})),
                  defense:{prompt:'The on-call team has half its original capacity.',response:'Keep the pilot bounded and remove lower-priority work before adoption.',observation:'The author revised the rollout and named the owner who can stop it.'},
                  application:{setting:'project',observation:'A teammate independently repeated the handover and stopped at the error-budget threshold.',nextStep:'Repeat the reduced-capacity pilot next week.'}}]};
              localStorage.setItem('sd-engineering-path-v1',JSON.stringify({version:1,course:'sd',projects:{'capstone-principal-leadership':{checkpoints:{listen:row}}}}));
            }""")
            page.reload()
            assert page.evaluate("EngineeringPath.summary().reviewPassed") == 1
            expect(page.locator("#training-start")).to_have_text("繼續 Principal 訓練")
            page.locator("#training-start").click()
            expect(page.locator('[data-eng-checkpoint="listen"]')).to_be_visible()
            row = page.evaluate("EngineeringPath.snapshot().projects['capstone-principal-leadership'].checkpoints.listen")
            assert row["artifact"] == "FORMAL REVIEWED WORK"
            assert any(f.get("verdict") == "ready" and f.get("artifact") == row["artifact"] and f.get("submittedAt") == row["completedAt"] for f in row["feedback"])
            assert row["practice"]["phase"] == "proposal"
            assert row["practice"]["message"].startswith("I want to understand")
            assert page.evaluate("GrowthPath.goalWork(CourseTraining.snapshot()).kind") == "practice"
            assert not errors, errors
            context.close()
            checks += 1
            print(root.name, "PASS a new leadership rehearsal resumes beside the reviewed formal artifact", flush=True)

            context, page, errors = fresh()
            page.locator(".training-nav a[href='#learning-progress']").click()
            page.locator("#growth-report-file").set_input_files(str(root / "practice/capstones/post-training/example-results.json"))
            expect(page.locator("#growth-status")).to_contain_text("已匯入 post-training")
            expect(page.locator("#growth-reports summary")).to_contain_text("測試通過")
            expect(page.locator("#growth-reports summary")).to_contain_text("停止發布")
            assert "停止發布" in page.evaluate("GrowthPath.exportMarkdown()")
            assert not errors, errors
            context.close()
            checks += 1
            print(root.name, "PASS the real post-training experiment report preserves its rejected release", flush=True)

        browser.close()
    print(str(checks) + " adaptive browser checks passed", flush=True)


if __name__ == "__main__":
    main()
