# -*- coding: utf-8 -*-
"""生成 debug.html：正篇 index.html + F3 调试面板（仅调试版注入，正篇不受影响）"""
import os, re
base = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(base)
html = open(os.path.join(root, "index.html"), encoding="utf-8").read()
panel = open(os.path.join(base, "debug_panel.js"), encoding="utf-8").read()
assert "<script" not in panel and "</script" not in panel, "面板脚本不能含 script 标签"
out = html.replace("</body>", "<script>\n" + panel + "\n</script>\n</body>", 1)
out = out.replace("<title>", "<title>[DEBUG] ", 1)
dest = os.path.join(root, "debug.html")
open(dest, "w", encoding="utf-8").write(out)
print("built:", dest, os.path.getsize(dest), "bytes")
