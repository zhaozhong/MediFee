# -*- coding: utf-8 -*-
"""把 app/ 目录的多文件应用打包成一个自包含 HTML，便于上传到云电脑直接打开。"""
import base64
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
APP = ROOT / "app"

html = (APP / "index.html").read_text(encoding="utf-8")
css = (APP / "styles.css").read_text(encoding="utf-8")
data_js = (APP / "data.js").read_text(encoding="utf-8")
rules_js = (APP / "rules.js").read_text(encoding="utf-8")
app_js = (APP / "app.js").read_text(encoding="utf-8")

# 内联图标（favicon 与品牌区 logo），保持单文件自包含
icon_uri = "data:image/png;base64," + base64.b64encode(
    (APP / "icon.png").read_bytes()
).decode("ascii")
html = html.replace('href="icon.png"', f'href="{icon_uri}"')
html = html.replace('src="icon.png"', f'src="{icon_uri}"')

# 内联样式
html = html.replace(
    '<link rel="stylesheet" href="styles.css">',
    "<style>\n" + css + "\n</style>",
)
# 内联脚本，注意顺序：数据 -> 规则 -> 应用逻辑
for src, code in (
    ('<script src="data.js"></script>', data_js),
    ('<script src="rules.js"></script>', rules_js),
    ('<script src="app.js"></script>', app_js),
):
    assert src in html, f"未找到引用: {src}"
    # 防止脚本内容里出现 </script> 提前闭合
    safe = code.replace("</script>", "<\\/script>")
    html = html.replace(src, "<script>\n" + safe + "\n</script>")

assert 'href="icon.png"' not in html and 'src="icon.png"' not in html \
    and 'href="styles.css"' not in html and "<script src=" not in html, "仍有外部资源引用"

out = ROOT / "医保费用计算器-单文件版.html"
out.write_text(html, encoding="utf-8")
print(f"已生成: {out}")
print(f"大小: {out.stat().st_size:,} 字节")
