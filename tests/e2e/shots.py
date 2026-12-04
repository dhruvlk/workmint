import sys, json
from playwright.sync_api import sync_playwright
BASE="http://localhost:3100"
pages=sys.argv[1].split(",")
import os
vps={k:v for k,v in {"desk":(1440,900),"tab":(834,1112),"mob":(390,844)}.items() if k in os.environ.get("VPS","desk,mob").split(",")}
themes=sys.argv[2].split(",") if len(sys.argv)>2 else ["light"]
report=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for name,(w,h) in vps.items():
        for theme in themes:
            ctx=b.new_context(viewport={"width":w,"height":h}, reduced_motion="no-preference")
            ctx.add_init_script(f"localStorage.setItem('wm-theme','{theme}');localStorage.setItem('wm-consent',JSON.stringify({{analytics:false,marketing:false}}))")
            pg=ctx.new_page()
            errs=[]
            pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
            pg.on("pageerror", lambda e: errs.append(str(e)))
            for path in pages:
                errs.clear()
                pg.goto(BASE+path, wait_until="networkidle")
                pg.evaluate("async()=>{for(let y=0;y<document.body.scrollHeight;y+=500){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,120));}window.scrollTo(0,0)}")
                pg.wait_for_timeout(900)
                ov=pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
                fn=f"/tmp/shots/{name}-{theme}-{path.strip('/').replace('/','_').replace('?','_') or 'home'}.png"
                pg.screenshot(path=fn, full_page=True)
                report.append({"vp":name,"theme":theme,"path":path,"overflow":ov,"errors":errs[:5]})
            ctx.close()
    b.close()
print(json.dumps(report,indent=1))
