# -*- coding: utf-8 -*-
"""把 base.html + engine.js + 模型文案 合并为单文件游戏"""
import json, re, os
base = os.path.dirname(os.path.abspath(__file__))
# 输出：仓库根 index.html（唯一维护产物，本地与 Pages 同源）
html = open(os.path.join(base, "base.html"), encoding="utf-8").read()
js = open(os.path.join(base, "engine.js"), encoding="utf-8").read()
content = json.load(open(os.path.join(base, "content_raw.json"), encoding="utf-8"))
try:
    review = json.load(open(os.path.join(base, "review_raw.json"), encoding="utf-8"))
except Exception:
    review = {}

# content_raw 里每组多包了一层同名 key，拍平
flat = {
    "photos": content["photos"]["photos"],
    "events": content["events"]["events"],
    "comments": content["comments"]["comments"],
    "ui": content["ui"]["ui"],
    "endings": content["endings"]["endings"],
    "postg": content.get("postg",{}),
}
# 用 photo id 建 map，并把 entities 的中文键映射到 PEOPLE id
keymap = {"妈": "mom", "爸": "dad", "我": "self", "狗豆豆": "dog", "豆豆": "dog",
          "阿哲": "azhe", "奶奶": "grandma", "主管": "boss"}
pmap = {}
for p in flat["photos"]:
    ents = {keymap.get(k, k): v for k, v in p.get("entities", {}).items()}
    pmap[p["id"]] = {"cap": p["caption"], "detail": p.get("detail", ""), "ents": ents}
flat["photos"] = pmap

js = js.replace("__CONTENT__", json.dumps(flat, ensure_ascii=False))
js = js.replace("__REVIEW__", json.dumps(review, ensure_ascii=False))
html = html.replace('<script src="game.js"></script>', "<script>\n" + js + "\n</script>")

dest = os.path.join(os.path.dirname(base), "index.html")
open(dest, "w", encoding="utf-8").write(html)
print("built:", dest, os.path.getsize(dest), "bytes")
