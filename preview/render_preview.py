from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent
OUT = ROOT / "frontend-preview.png"


def font(size, bold=False):
    candidates = [
        "C:/Windows/Fonts/msyhbd.ttc" if bold else "C:/Windows/Fonts/msyh.ttc",
        "C:/Windows/Fonts/simhei.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ]
    for candidate in candidates:
        path = Path(candidate)
        if path.exists():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


F = {
    "title": font(30, True),
    "h1": font(24, True),
    "body": font(16),
    "body_bold": font(16, True),
    "small": font(14),
    "small_bold": font(14, True),
}


def round_rect(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def text(draw, xy, value, fill="#172033", font_key="body"):
    draw.text(xy, value, fill=fill, font=F[font_key])


def tag(draw, x, y, label, kind=None):
    colors = {
        "reach": ("#fff1f0", "#b42318"),
        "match": ("#fff7e6", "#b54708"),
        "safe": ("#ecfdf3", "#027a48"),
        None: ("#eef4ff", "#1849a9"),
    }
    bg, fg = colors[kind]
    w = max(42, len(label) * 15 + 18)
    round_rect(draw, (x, y, x + w, y + 24), 7, bg)
    text(draw, (x + 9, y + 3), label, fg, "small_bold")
    return x + w + 6


def panel(draw, x, y, w, h, fill="#ffffff"):
    round_rect(draw, (x, y, x + w, y + h), 12, fill, "#e6eaf2")


def phone(draw, x, title, active):
    round_rect(draw, (x, 30, x + 390, 820), 28, "#f5f7fb", "#d8dee9", 2)
    round_rect(draw, (x, 30, x + 390, 88), 28, "#ffffff", "#ffffff")
    draw.line((x, 88, x + 390, 88), fill="#e6eaf2")
    tw = draw.textlength(title, font=F["body_bold"])
    text(draw, (x + 195 - tw / 2, 50), title, "#172033", "body_bold")
    draw.line((x, 766, x + 390, 766), fill="#e6eaf2")
    text(draw, (x + 63, 784), "测算", "#2563eb" if active == 0 else "#6b7280", "small_bold" if active == 0 else "small")
    text(draw, (x + 181, 784), "推荐", "#2563eb" if active == 1 else "#6b7280", "small_bold" if active == 1 else "small")
    text(draw, (x + 298, 784), "志愿表", "#2563eb" if active == 2 else "#6b7280", "small_bold" if active == 2 else "small")


def draw_index(draw, x):
    phone(draw, x, "志愿测算", 0)
    px = x + 14
    panel(draw, px, 108, 362, 108)
    text(draw, (px + 16, 126), "高考志愿测算", "#111827", "h1")
    text(draw, (px + 16, 164), "按省份、选科、位次和方向生成冲稳保推荐。", "#667085", "small")
    text(draw, (px + 16, 188), "当前内置样例数据，后续可接入真实招生库。", "#667085", "small")

    panel(draw, px, 228, 362, 388)
    fields = [("报考省份", "浙江"), ("选科组合", "物理+化学"), ("高考分数", "612"), ("全省位次", "22000"), ("专业方向", "工科")]
    y = 246
    for label, value in fields:
        text(draw, (px + 16, y), label, "#344054", "small_bold")
        round_rect(draw, (px + 16, y + 24, px + 346, y + 68), 10, "#ffffff", "#d7deea")
        text(draw, (px + 30, y + 36), value, "#111827", "body")
        y += 70
    round_rect(draw, (px + 16, 552, px + 346, 598), 10, "#2563eb")
    text(draw, (px + 148, 565), "生成推荐", "#ffffff", "body_bold")

    panel(draw, px, 628, 362, 110, "#f8fafc")
    text(draw, (px + 16, 646), "第一版测算规则", "#1d2939", "body_bold")
    text(draw, (px + 16, 676), "位次优先、硬性过滤、冲稳保风险分层。", "#667085", "small")
    text(draw, (px + 16, 700), "正式版会接入省考试院真实招生数据。", "#667085", "small")


def draw_results(draw, x):
    phone(draw, x, "推荐结果", 1)
    px = x + 14
    panel(draw, px, 108, 362, 76)
    text(draw, (px + 16, 126), "浙江 · 物理+化学 · 22000 位", "#111827", "body_bold")
    text(draw, (px + 16, 154), "分数 612，方向 工科", "#667085", "small")

    panel(draw, px, 196, 362, 82, "#fffbeb")
    text(draw, (px + 16, 212), "数据与结果说明", "#93370d", "small_bold")
    text(draw, (px + 16, 240), "当前展示为 MVP 样例数据。正式版会展示", "#7a2e0e", "small")
    text(draw, (px + 16, 260), "省教育考试院或高校招生官网来源。", "#7a2e0e", "small")

    text(draw, (px + 4, 298), "稳妥志愿", "#1d2939", "body_bold")
    panel(draw, px, 328, 362, 246)
    text(draw, (px + 16, 346), "浙江工业大学", "#101828", "body_bold")
    text(draw, (px + 16, 374), "杭州 · 省重点 · 公办", "#667085", "small")
    tag(draw, px + 310, 346, "稳", "match")
    text(draw, (px + 16, 412), "机械与自动化类", "#1d2939", "body_bold")
    text(draw, (px + 16, 440), "机械工程、自动化、机器人工程", "#667085", "small")
    round_rect(draw, (px + 16, 474, px + 346, 534), 10, "#f8fafc")
    text(draw, (px + 30, 488), "近三年位次 16800-17500    均分 621", "#475467", "small")
    text(draw, (px + 30, 510), "数据 2025 · MVP样例数据", "#475467", "small")
    text(draw, (px + 16, 544), "你的位次接近历史录取区间，匹配度较高。", "#667085", "small")

    text(draw, (px + 4, 596), "保底志愿", "#1d2939", "body_bold")
    panel(draw, px, 626, 362, 118)
    text(draw, (px + 16, 644), "浙江水利水电学院", "#101828", "body_bold")
    text(draw, (px + 16, 672), "杭州 · 普通本科 · 公办", "#667085", "small")
    tag(draw, px + 310, 644, "保", "safe")
    text(draw, (px + 16, 710), "水利工程类", "#1d2939", "body_bold")


def draw_saved(draw, x):
    phone(draw, x, "志愿表", 2)
    px = x + 14
    panel(draw, px, 108, 362, 104)
    text(draw, (px + 16, 126), "我的志愿表", "#111827", "h1")
    text(draw, (px + 16, 164), "收藏后的院校专业组会保存在本机。", "#667085", "small")
    text(draw, (px + 16, 188), "正式版建议同步到账号并支持导出报告。", "#667085", "small")

    for i, (y, school, group, kind, label) in enumerate([
        (232, "浙江工业大学", "机械与自动化类", "match", "稳"),
        (472, "浙江水利水电学院", "水利工程类", "safe", "保"),
    ], 1):
        panel(draw, px, y, 362, 206)
        text(draw, (px + 16, y + 18), f"第 {i} 志愿", "#2563eb", "small_bold")
        text(draw, (px + 16, y + 48), school, "#101828", "body_bold")
        text(draw, (px + 16, y + 76), f"杭州 · {group}", "#667085", "small")
        tag(draw, px + 310, y + 48, label, kind)
        text(draw, (px + 16, y + 112), "历史位次、选科要求、学费等关键指标", "#667085", "small")
        round_rect(draw, (px + 16, y + 148, px + 346, y + 184), 10, "#fff1f0")
        text(draw, (px + 151, y + 157), "移除", "#b42318", "small_bold")


def main():
    image = Image.new("RGB", (1280, 880), "#eef2f7")
    draw = ImageDraw.Draw(image)
    draw_index(draw, 30)
    draw_results(draw, 445)
    draw_saved(draw, 860)
    image.save(OUT)
    print(OUT)


if __name__ == "__main__":
    main()
