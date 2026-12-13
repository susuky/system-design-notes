"""Build offline project downloads and readable/printable Principal curriculum."""
import base64
import html
import io
import json
from pathlib import Path
import zipfile

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"source"/"principal-data.js"
PREFIX="/* Original Principal Engineer curriculum. All exercise figures are stated teaching assumptions. */\n(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PrincipalData=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';return "
SUFFIX=";\n});\n"

def escape(value):
    return html.escape(str(value),quote=True)

def source_list(items):
    return "<ul>"+"".join('<li><a href="'+escape(item["url"])+'">'+escape(item["title"])+"</a></li>" for item in items)+"</ul>"

def headings(value):
    return value.replace("<h4>","<h5>").replace("</h4>","</h5>").replace("<h3>","<h4>").replace("</h3>","</h4>")

def main():
    text=DATA.read_text(encoding="utf-8")
    if not text.startswith(PREFIX) or not text.endswith(SUFFIX):
        raise ValueError("principal-data.js must keep its generated JSON wrapper")
    data=json.loads(text[len(PREFIX):-len(SUFFIX)])
    for project in data["projects"]:
        folder=ROOT/project["path"]
        project["files"]=[{"name":name,"content":(folder/name).read_text(encoding="utf-8")} for name in project["fileNames"]]
        archive=io.BytesIO()
        with zipfile.ZipFile(archive,"w",compression=zipfile.ZIP_DEFLATED) as packed:
            for item in project["files"]:
                entry=zipfile.ZipInfo(project["id"]+"/"+item["name"],(2020,1,1,0,0,0))
                entry.create_system=3
                entry.compress_type=zipfile.ZIP_DEFLATED
                packed.writestr(entry,item["content"].encode("utf-8"))
        project["download"]={"filename":project["id"]+".zip","mime":"application/zip","base64":base64.b64encode(archive.getvalue()).decode("ascii")}
    with DATA.open("w",encoding="utf-8",newline="\n") as stream:
        stream.write(PREFIX+json.dumps(data,ensure_ascii=False,indent=2)+SUFFIX)
    out=['<section class="principal-reading" id="principal-reading"><h2>Principal Engineer</h2>',
         '<p>從問題定義、實驗與系統交付，練到跨團隊決策。情境數值為教材自設，計算與參考產出可離線閱讀。</p>']
    for module in data["modules"]:
        out.extend(['<article id="principal-reading-'+escape(module["id"])+'">','<h3>'+escape(module["title"])+'</h3>',
                    '<p>'+escape(module["summary"])+'</p>',headings(module["lessonHtml"]),
                    '<h4>練習</h4><p>'+escape(module["exercise"]).replace("\n","<br>")+'</p>',
                    '<details><summary>參考產出</summary>'+headings(module["workedExample"])+'</details>','<h4>分級評審</h4>'])
        for rubric in module["rubric"]:
            out.append('<h5>'+escape(rubric["label"])+'</h5><ol start="0">'+"".join("<li>"+escape(level)+"</li>" for level in rubric["levels"])+"</ol>")
        out.extend(["<h4>延伸閱讀</h4>",source_list(module["sources"]),"</article>"])
    out.append("<h3>多階段決策案例</h3>")
    for case in data["cases"]:
        out.extend(['<article id="principal-reading-case-'+escape(case["id"])+'"><h4>'+escape(case["title"])+'</h4><p>'+escape(case["brief"])+"</p>"])
        for stage in case["stages"]:
            out.extend(["<h5>"+escape(stage["title"])+"</h5><p>"+escape(stage["brief"])+"</p><ol>"])
            for question in stage["questions"]:
                if question["type"]=="number":
                    value=question["answer"]
                    answer=(format(value,".8g") if isinstance(value,(int,float)) else str(value))+" "+question.get("unit","")
                else:
                    accepted=question.get("answers",[question.get("answer")])
                    answer="；".join(option["label"] for option in question["options"] if option["value"] in accepted)
                option_list=""
                if question["type"]=="choice":
                    option_list="<ul>"+"".join("<li>"+escape(option["label"])+"</li>" for option in question["options"])+"</ul>"
                out.append("<li><p>"+escape(question["label"])+"</p>"+option_list+"<details><summary>參考解與推導</summary><p>"+escape(answer)+"</p><p>"+escape(question["explanation"])+"</p></details></li>")
            out.append("</ol>")
            for field in stage["writing"]:
                out.append("<p><strong>"+escape(field["label"])+"</strong>："+escape(field["prompt"])+"</p><details><summary>參考決策</summary><p>"+escape(field["example"])+"</p><ol start=\"0\">"+"".join("<li>"+escape(level)+"</li>" for level in field["rubric"])+"</ol></details>")
            out.append("<p>"+escape(stage["workedExample"])+"</p>")
        out.append("</article>")
    out.append("<h3>工程專題</h3>")
    for project in data["projects"]:
        download=project["download"]
        out.extend(["<article><h4>"+escape(project["title"])+"</h4><p>"+escape(project["summary"])+"</p>",
                    '<p><a download="'+escape(download["filename"])+'" href="data:application/zip;base64,'+download["base64"]+'">下載 '+escape(download["filename"])+"</a></p>",
                    "<ol>"+"".join("<li>"+escape(step)+"</li>" for step in project["steps"])+"</ol><pre><code>"+escape(project["command"])+"</code></pre></article>"])
    out.append("</section>")
    with (ROOT/"source"/"principal-reading.html").open("w",encoding="utf-8",newline="\n") as stream:
        stream.write("\n".join(out)+"\n")
    print(json.dumps({"modules":len(data["modules"]),"cases":len(data["cases"]),"stages":sum(len(case["stages"]) for case in data["cases"]),"projects":[{"id":p["id"],"files":len(p["files"])} for p in data["projects"]]},ensure_ascii=False))

if __name__=="__main__":
    main()
