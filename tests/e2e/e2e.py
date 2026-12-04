from playwright.sync_api import sync_playwright, expect
import subprocess, json
B="http://localhost:3100"
def q(sql): return subprocess.run(["su","postgres","-c",f"psql -d wmtest -Atc \"{sql}\""],capture_output=True,text=True).stdout.strip()
res={}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    ctx=b.new_context(viewport={"width":1280,"height":900}, user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36")
    ctx.add_init_script("localStorage.setItem('wm-consent',JSON.stringify({analytics:false,marketing:false}))")
    pg=ctx.new_page()
    # 1 search via dialog
    pg.goto(B+"/"); pg.wait_for_timeout(500)
    pg.keyboard.press("Control+k"); pg.fill("input[aria-label='Search query']","sleep"); pg.wait_for_timeout(1200)
    res["suggestions"]=pg.locator("#search-suggestions [role=option]").count()
    pg.keyboard.press("Enter"); pg.wait_for_url("**/search?q=sleep"); pg.wait_for_timeout(500)
    res["search_results_text"]=pg.locator("[aria-live=polite]").first.inner_text()
    # 2 newsletter
    pg.goto(B+"/"); pg.locator("#newsletter").scroll_into_view_if_needed(); pg.wait_for_timeout(2500)
    f=pg.locator("#newsletter form")
    f.locator("input[type=email]").fill("e2e.reader@example.com"); f.locator("input[name=consent]").check()
    f.locator("button[type=submit]").click(); pg.wait_for_timeout(2500)
    res["newsletter_msg"]=pg.locator("#newsletter [role=status]").inner_text()
    res["newsletter_db"]=q("select status from subscribers where email='e2e.reader@example.com'")
    # 3 article: view, comment, ad impression, click
    pg.goto(B+"/articles/designing-a-workday-that-doesnt-drain-you"); pg.wait_for_timeout(1500)
    ad=pg.locator("aside[aria-label=Advertisement] a").first; ad.scroll_into_view_if_needed(); pg.wait_for_timeout(2000)
    res["ad_href"]=ad.get_attribute("href"); res["ad_rel"]=ad.get_attribute("rel")
    pg.locator("#comments").scroll_into_view_if_needed(); pg.wait_for_timeout(2500)
    cf=pg.locator("#comments form").last
    cf.locator("input[name=name]").fill("E2E Tester"); cf.locator("input[name=email]").fill("e2e@example.com"); cf.locator("textarea[name=content]").fill("Really useful framing, thanks for writing this.")
    cf.locator("button[type=submit]").click(); pg.wait_for_timeout(2500)
    res["comment_msg"]=pg.locator("#comments [role=status]").inner_text()
    res["comment_db"]=q("select status from comments where author_name='E2E Tester'")
    r=ctx.request.get(B+res["ad_href"], max_redirects=0)
    res["click_redirect"]=(r.status, r.headers.get("location"))
    # 4 inquiry
    pg.goto(B+"/advertise"); pg.wait_for_timeout(2500)
    f=pg.locator("#inquiry")
    f.locator("input[name=company_name]").fill("E2E Brand"); f.locator("input[name=contact_person]").fill("Pat"); f.locator("input[name=email]").fill("pat@brand.example"); f.locator("input[name=website]").fill("https://brand.example"); f.locator("textarea[name=message]").fill("We would like to sponsor the newsletter in Q1.")
    f.locator("button[type=submit]").click(); pg.wait_for_timeout(2500)
    res["inquiry_db"]=q("select status from advertiser_inquiries where company_name='E2E Brand'")
    # 5 contact
    pg.goto(B+"/contact"); pg.wait_for_timeout(2500)
    pg.fill("#cf-name","Casey"); pg.fill("#cf-email","casey@example.com"); pg.fill("#cf-subject","Correction"); pg.fill("#cf-message","Small typo in the pricing article, second paragraph.")
    pg.click("form button[type=submit]"); pg.wait_for_timeout(2500)
    res["contact_db"]=q("select status from contact_messages where name='Casey'")
    # 6 bookmarks + theme
    pg.goto(B+"/articles/sleep-is-a-skill"); pg.wait_for_timeout(1000)
    pg.get_by_role("button",name="Save").first.click(); pg.goto(B+"/saved"); pg.wait_for_timeout(800)
    res["saved_count"]=pg.locator("main li").count()
    # 7 admin gate
    r=ctx.request.get(B+"/admin", max_redirects=0); res["admin_redirect"]=(r.status, r.headers.get("location"))
    pg.wait_for_timeout(1500)
    b.close()
res["page_views"]=q("select path||':'||views from page_views where path<>'__site__' order by path")
res["ad_stats"]=q("select impressions||'/'||clicks from ad_stats_daily")
res["sitemap_ok"]=subprocess.run(["curl","-s",B+"/sitemap.xml"],capture_output=True,text=True).stdout.count("<url>")
res["robots"]=subprocess.run(["curl","-s",B+"/robots.txt"],capture_output=True,text=True).stdout[:120]
res["rss_items"]=subprocess.run(["curl","-s",B+"/feed.xml"],capture_output=True,text=True).stdout.count("<item>")
res["og_status"]=subprocess.run(["curl","-s","-o","/dev/null","-w","%{http_code} %{content_type}",B+"/og/article/sleep-is-a-skill"],capture_output=True,text=True).stdout
print(json.dumps(res,indent=1))
