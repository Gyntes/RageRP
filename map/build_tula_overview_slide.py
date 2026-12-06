import copy
import html
import importlib.util
import sys
import xml.etree.ElementTree as ET
from pathlib import Path


sys.dont_write_bytecode = True

MAP_DIR = Path(__file__).resolve().parent
ROOT = MAP_DIR.parent
SOURCE_SVG = MAP_DIR / "tula_city_masterplan_context_draft.svg"
OUTPUT_SVG = MAP_DIR / "tula_city_overview_slide.svg"
SVG_NS = "http://www.w3.org/2000/svg"
NS = f"{{{SVG_NS}}}"
ET.register_namespace("", SVG_NS)

spec = importlib.util.spec_from_file_location(
    "tula_masterplan_builder", MAP_DIR / "build_tula_masterplan_context.py"
)
if spec is None or spec.loader is None:
    raise ImportError("Could not load the Tula map builder")
map_builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(map_builder)


def add_text(parts, x, y, value, css_class):
    parts.append(
        f'<text class="{css_class}" x="{x}" y="{y}">{html.escape(value)}</text>'
    )


def add_rect(parts, x, y, width, height, css_class, radius=14):
    parts.append(
        f'<rect class="{css_class}" x="{x}" y="{y}" width="{width}" '
        f'height="{height}" rx="{radius}"/>'
    )


def build_slide():
    map_builder.main()
    source = ET.parse(SOURCE_SVG).getroot()
    government = map_builder.load_json(map_builder.GOVERNMENT_POIS_PATH)["features"]
    categories = map_builder.load_json(map_builder.CATEGORY_POIS_PATH)["features"]
    features = government + categories

    point_classes = {"gov-point", "crime-point", "service-point", "activity-point"}
    source_points = [
        element
        for element in source.iter(NS + "circle")
        if element.get("class") in point_classes
    ]
    if len(source_points) != len(features):
        raise ValueError(
            f"Expected {len(features)} map points but found {len(source_points)}"
        )
    point_positions = {
        feature["properties"]["map_code"]: (
            float(point.get("cx", "0")),
            float(point.get("cy", "0")),
        )
        for feature, point in zip(features, source_points)
    }

    inner = copy.deepcopy(source)
    inner.attrib.update(
        {
            "x": "50",
            "y": "210",
            "width": "640",
            "height": "800",
            "viewBox": "40 135 900 1410",
            "preserveAspectRatio": "xMidYMid meet",
            "overflow": "hidden",
        }
    )
    inner.attrib.pop("role", None)
    inner.attrib.pop("aria-labelledby", None)
    for child in list(inner):
        if child.tag in {NS + "title", NS + "desc"}:
            inner.remove(child)

    for child in list(inner):
        tag = child.tag.rsplit("}", 1)[-1]
        css_class = child.get("class")
        keep = (
            tag in {"style", "defs"}
            or (tag == "rect" and css_class == "map-frame")
            or (tag == "rect" and child.get("fill") == "#f3f6f9")
            or (tag == "g" and child.get("clip-path") == "url(#city-frame)")
            or (tag == "circle" and css_class in point_classes)
            or (tag == "path" and child.get("stroke") == "#b94f1f")
        )
        if not keep:
            inner.remove(child)

    inner_style = ET.SubElement(inner, NS + "style")
    inner_style.text = """
      .slide-business-pin{stroke:#fff;stroke-width:3}
      .slide-business-number{font:700 16px "Segoe UI",Arial,sans-serif;fill:#fff;text-anchor:middle;dominant-baseline:central;pointer-events:none}
    """
    feature_by_code = {
        feature["properties"]["map_code"]: feature for feature in features
    }
    highlight_points = [
        ("1", "B19"),
        ("2", "B20"),
        ("3", "B21"),
        ("4", "B22"),
        ("5", "B23"),
        ("6", "B24"),
    ]
    colors = {
        "convenience_store": "#23735e",
        "weapon_store": "#334b7a",
        "fuel_station": "#b36b25",
    }
    for number, map_code in highlight_points:
        feature = feature_by_code[map_code]
        category = feature["properties"]["function_layer_id"]
        x, y = point_positions[map_code]
        title = f'{map_code} — {feature["properties"]["name"]}'
        marker = ET.SubElement(
            inner,
            NS + "circle",
            {
                "class": "slide-business-pin",
                "cx": f"{x:.2f}",
                "cy": f"{y:.2f}",
                "r": "17",
                "fill": colors[category],
                "aria-label": title,
            },
        )
        ET.SubElement(marker, NS + "title").text = title
        number_text = ET.SubElement(
            inner,
            NS + "text",
            {
                "class": "slide-business-number",
                "x": f"{x:.2f}",
                "y": f"{y:.2f}",
            },
        )
        number_text.text = number
        ET.SubElement(number_text, NS + "title").text = title

    parts = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        (
            f'<svg xmlns="{SVG_NS}" width="1920" height="1080" '
            'viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid meet" '
            'style="display:block;width:100vw;height:100vh" '
            'role="img" aria-labelledby="slide-title slide-description">'
        ),
        "<title id=\"slide-title\">Тула — обзор городских служб и бизнесов</title>",
        (
            '<desc id="slide-description">Презентационный обзор кандидатных точек Тулы. '
            "На карте цифрами 1–6 отмечены новые магазины, оружейные магазины и АЗС; "
            "справа приведены количество и районы размещения.</desc>"
        ),
        """<style>
          text{font-family:"Segoe UI",Arial,sans-serif;fill:#172033}
          .slide-title{font-size:38px;font-weight:700}
          .slide-subtitle{font-size:18px;fill:#526174}
          .section-title{font-size:18px;font-weight:700;letter-spacing:.4px}
          .body-title{font-size:20px;font-weight:650}
          .body{font-size:16px}
          .small{font-size:14px;fill:#526174}
          .panel{fill:#fff;stroke:#d7dee7;stroke-width:1.5}
          .business-card{fill:#fff;stroke:#d7dee7;stroke-width:1}
          .business-row{fill:#fbfcfe;stroke:#d7dee7;stroke-width:1}
          .metric{font-size:36px;font-weight:700}
          .card-title{font-size:19px;font-weight:700}
          .card-detail{font-size:15px;fill:#526174}
          .pin-number{font-size:16px;font-weight:700;fill:#fff;text-anchor:middle;dominant-baseline:central}
          .key-letter{font-size:16px;font-weight:700;fill:#fff;text-anchor:middle;dominant-baseline:central}
          .key-label{font-size:15px;font-weight:600}
          .business-24{fill:#23735e}
          .business-weapon{fill:#334b7a}
          .business-fuel{fill:#b36b25}
        </style>""",
        '<rect width="1920" height="1080" fill="#f3f6f9"/>',
    ]

    add_text(parts, 48, 58, "Тула — службы, бизнесы и игровые точки", "slide-title")
    add_text(
        parts,
        50,
        94,
        "46 кандидатных маркеров: 10 фракций · 4 учреждения · 3 базы · 24 бизнеса/сервиса · 5 сценариев",
        "slide-subtitle",
    )

    add_rect(parts, 40, 130, 670, 900, "panel", 18)
    add_text(parts, 68, 174, "ГОРОДСКОЙ ОБЗОР", "section-title")
    add_text(
        parts,
        68,
        198,
        "Цветные точки — категории; номера 1–6 — новые бизнесы",
        "small",
    )
    parts.append(ET.tostring(inner, encoding="unicode"))

    add_rect(parts, 730, 130, 1150, 900, "panel", 18)
    summary_cards = [
        (758, "#23735e", "3", "магазина 24/7", "B14 · B19 · B20"),
        (1127, "#334b7a", "2", "оружейных магазина", "B21 · B22 · вымышленные зоны"),
        (1496, "#b36b25", "3", "АЗС", "B08 · B23 · B24"),
    ]
    for x, color, count, label, detail in summary_cards:
        add_rect(parts, x, 158, 350, 130, "business-card", 14)
        parts.append(
            f'<rect x="{x}" y="158" width="7" height="130" rx="3" fill="{color}"/>'
        )
        add_text(parts, x + 24, 207, count, "metric")
        add_text(parts, x + 92, 199, label, "card-title")
        add_text(parts, x + 92, 228, detail, "card-detail")

    add_text(parts, 758, 335, "НОВЫЕ ЛОКАЦИИ", "section-title")
    add_text(parts, 758, 360, "Номер в кружке соответствует метке на карте", "small")
    locations = [
        ("1", "B19", "Магазин 24/7", "Северо-западная жилая зона", "business-24"),
        ("2", "B20", "Магазин 24/7", "Юго-западная городская зона", "business-24"),
        ("3", "B21", "Оружейный магазин", "Западный въездной коридор", "business-weapon"),
        ("4", "B22", "Оружейный магазин", "Юго-восточный коридор", "business-weapon"),
        ("5", "B23", "АЗС", "Западный городской въезд", "business-fuel"),
        ("6", "B24", "АЗС", "Юго-восточный городской въезд", "business-fuel"),
    ]
    for index, (number, code, name, zone, color_class) in enumerate(locations):
        column = index // 3
        row = index % 3
        x = 758 + column * 550
        y = 382 + row * 91
        add_rect(parts, x, y, 520, 78, "business-row", 12)
        parts.append(
            f'<circle class="{color_class}" cx="{x + 29}" cy="{y + 39}" r="18"/>'
        )
        parts.append(
            f'<text class="pin-number" x="{x + 29}" y="{y + 39}">{number}</text>'
        )
        add_text(parts, x + 60, y + 32, f"{name} · {code}", "body-title")
        add_text(parts, x + 60, y + 57, zone, "small")

    add_text(parts, 758, 699, "КАК ЧИТАТЬ ОСТАЛЬНЫЕ КОДЫ", "section-title")
    keys = [
        ("G", "10 госфракций", "#334b7a"),
        ("A", "4 учреждения", "#334b7a"),
        ("K", "3 резервные базы", "#8b3450"),
        ("B", "24 бизнеса/сервиса", "#23735e"),
        ("C", "5 игровых сценариев", "#b36b25"),
    ]
    for index, (letter, label, color) in enumerate(keys):
        x = 758 + index * 215
        add_rect(parts, x, 716, 202, 68, "business-card", 12)
        parts.append(
            f'<circle cx="{x + 26}" cy="750" r="15" fill="{color}"/>'
        )
        parts.append(
            f'<text class="key-letter" x="{x + 26}" y="750">{letter}</text>'
        )
        add_text(parts, x + 50, 756, label, "key-label")

    add_text(parts, 758, 825, "ВАЖНО", "section-title")
    add_text(
        parts,
        758,
        852,
        "24/7 — планируемый игровой формат: OSM подтверждает для B14 только магазин у дома, не часы работы.",
        "body",
    )
    add_text(
        parts,
        758,
        879,
        "B21/B22 вымышлены. Все точки — кандидаты, не утверждённые адреса или готовые игровые объекты.",
        "body",
    )
    add_text(
        parts,
        758,
        906,
        "Оранжевый пунктир на карте — центральный тестовый сектор; магазины распределены по городу.",
        "body",
    )
    add_text(
        parts,
        758,
        1002,
        "Схема планирования · © OpenStreetMap contributors, ODbL 1.0 · игровые ресурсы не изменялись",
        "small",
    )

    parts.append("</svg>")
    OUTPUT_SVG.write_text("\n".join(parts) + "\n", encoding="utf-8")
    ET.parse(OUTPUT_SVG)
    print(f"Wrote {OUTPUT_SVG}")


if __name__ == "__main__":
    build_slide()
