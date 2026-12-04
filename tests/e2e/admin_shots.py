import sys, json, base64, os
from playwright.sync_api import sync_playwright
B="http://localhost:3100"
def b64u(b): return base64.urlsafe_b64encode(b).decode().rstrip("=")
payload={"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aud":"authenticated","exp":4102444800,"email":"super@test.dev"}
tok="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9."+b64u(json.dumps(payload).encode())+".sig"
sess={"access_token":tok,"refresh_token":"r","expires_at":4102444800,"expires_in":3600,"token_type":"bearer","user":{"id":payload["sub"],"email":payload["email"],"aud":"authenticated","role":"authenticated","app_metadata":{},"user_metadata":{}}}
cookie="base64-"+b64u(json.dumps(sess).encode())
paths=sys.argv[1].split(",") if len(sys.argv)>1 else []
theme=sys.argv[2] if len(sys.argv)>2 else "light"
W=int(os.environ.get("W","1440"))
rep=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx=b.new_context(viewport={"width":W,"height":900})
    ctx.add_cookies([{"name":"sb-127-auth-token","value":cookie,"url":B}])
    ctx.add_init_script(f"localStorage.setItem('wm-theme','{theme}')")
    pg=ctx.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.on("console", lambda m: errs.append(m.text[:200]) if m.type=="error" else None)
    for path in paths:
        errs.clear()
        r=pg.goto(B+path, wait_until="networkidle"); pg.wait_for_timeout(900)
        fn=f"/tmp/shots/admin-{W}-{theme}-{path.strip('/').replace('/','_').replace('?','_') or 'root'}.png"
        pg.screenshot(path=fn, full_page=True)
        rep.append((path, r.status, pg.url.replace(B,""), pg.evaluate("document.documentElement.scrollWidth-innerWidth"), errs[:3]))
    b.close()
for x in rep: print(*x)
