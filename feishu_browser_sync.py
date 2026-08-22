import argparse
import base64
import csv
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import websocket


FEISHU_URL = (
    "https://yal2at57cvq.feishu.cn/base/GtSLbyyR3aCENOsJYC6cdlsVnih"
    "?table=tblH4au5rnBcqHgJ&view=vewMjMLWkM"
)

ROOT = Path(__file__).resolve().parent
CACHE_FILE = ROOT / "feishu_library_cache.json"
PROFILE_DIR = Path(os.environ.get("LOCALAPPDATA", str(ROOT))) / "Offercome" / "feishu_profile"
DOWNLOAD_DIR = Path(os.environ.get("TEMP", str(ROOT))) / "offercome_feishu_downloads"
LOGIN_MARKER = PROFILE_DIR / "feishu_logged_in.marker"
DEBUG_PORT = 9224

EDGE_CANDIDATES = [
    Path(os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)"))
    / "Microsoft"
    / "Edge"
    / "Application"
    / "msedge.exe",
    Path(os.environ.get("PROGRAMFILES", r"C:\Program Files"))
    / "Microsoft"
    / "Edge"
    / "Application"
    / "msedge.exe",
    Path(os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)"))
    / "Microsoft"
    / "Edge Dev"
    / "Application"
    / "msedge.exe",
]


FIELD_ALIASES = {
    "companyName": ["公司名称", "企业名称", "单位名称"],
    "positionsText": ["招聘岗位", "岗位名称", "职位名称", "招聘职位"],
    "locations": ["工作地点", "工作城市", "城市"],
    "batch": ["批次", "招聘批次"],
    "industry": ["行业分类", "行业", "行业大类"],
    "companyNature": ["企业性质", "公司性质", "单位性质"],
    "targetLabels": ["届次", "届别", "毕业届次", "招聘届次"],
    "education": ["学历要求", "学历"],
    "major": ["专业要求", "专业"],
    "applyUrl": ["投递链接", "网申链接"],
    "announcementUrl": ["公告链接", "招聘公告"],
    "deadlineText": ["截止时间", "截止日期"],
    "noteText": ["备注"],
    "source": ["公告来源", "信息来源"],
    "hasWrittenTest": ["是否笔试", "笔试"],
    "updatedAt": ["更新时间"],
}


def find_edge():
    for candidate in EDGE_CANDIDATES:
        if candidate.exists():
            return str(candidate)
    raise FileNotFoundError("未找到 Edge/Edge Dev，请手动安装 Edge 或修改 EDGE_CANDIDATES")


def launch_edge(headless=False):
    edge = find_edge()
    PROFILE_DIR.mkdir(parents=True, exist_ok=True)
    DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)
    args = [
        edge,
        "--no-first-run",
        "--remote-debugging-port=" + str(DEBUG_PORT),
        "--remote-allow-origins=*",
        "--user-data-dir=" + str(PROFILE_DIR),
        "--download-default-directory=" + str(DOWNLOAD_DIR),
        "--disable-background-networking",
    ]
    if headless:
        args.append("--headless=new")
        args.append("--disable-gpu")
    args.append(FEISHU_URL)
    return subprocess.Popen(args)


def get_debugger_targets():
    with urllib.request.urlopen(f"http://127.0.0.1:{DEBUG_PORT}/json/list", timeout=5) as response:
        return json.loads(response.read().decode("utf-8"))


def get_page_target():
    for _ in range(60):
        try:
            targets = get_debugger_targets()
            page = next(
                (target for target in targets if target.get("type") == "page" and "feishu" in target.get("url", "")),
                None,
            )
            if page:
                return page
        except Exception:
            pass
        time.sleep(1)
    raise RuntimeError("等待飞书页面超时")


def connect():
    page = get_page_target()
    return websocket.create_connection(page["webSocketDebuggerUrl"], timeout=60, suppress_origin=True)


def cdp_call(ws, method, params=None, timeout=60):
    call_id = int(time.time() * 1000)
    ws.send(json.dumps({"id": call_id, "method": method, "params": params or {}}))
    end = time.time() + timeout
    while time.time() < end:
        ws.settimeout(max(1, min(timeout, 5)))
        try:
            message = ws.recv()
        except Exception:
            continue
        data = json.loads(message)
        if data.get("id") == call_id:
            if "error" in data:
                raise RuntimeError(data["error"])
            return data.get("result", {})
    raise TimeoutError(f"CDP call timeout: {method}")


def evaluate(ws, expression, timeout=30):
    result = cdp_call(
        ws,
        "Runtime.evaluate",
        {"expression": expression, "returnByValue": True, "awaitPromise": True},
        timeout=timeout,
    )
    value = result.get("result", {}).get("value")
    if "exceptionDetails" in result:
        raise RuntimeError(result["exceptionDetails"])
    return value


def wait_until(ws, expression, description, timeout=120):
    end = time.time() + timeout
    while time.time() < end:
        try:
            if evaluate(ws, expression, timeout=5):
                return True
        except Exception:
            pass
        time.sleep(1)
    raise TimeoutError(f"等待超时: {description}")


def body_text(ws):
    try:
        return evaluate(ws, "document.body.innerText || ''", timeout=10) or ""
    except Exception:
        return ""


def click_by_text(ws, patterns, description):
    pattern_list = patterns if isinstance(patterns, (list, tuple)) else [patterns]
    expression = (
        "(() => {"
        "const patterns = " + json.dumps(pattern_list) + ";"
        "const els = Array.from(document.querySelectorAll('button, [role=menuitem], [role=option], [role=button], li.ud__menu-normal-item'));"
        "const el = els.find(e => patterns.some(p => (e.textContent || '').includes(p)));"
        "if (!el) return false;"
        "el.click();"
        "return true;"
        "})()"
    )
    return evaluate(ws, expression, timeout=30)


def clear_download_dir():
    if DOWNLOAD_DIR.exists():
        for file in DOWNLOAD_DIR.iterdir():
            try:
                if file.is_file():
                    file.unlink()
                else:
                    shutil.rmtree(file)
            except Exception:
                pass


def latest_download(extension):
    end = time.time() + 180
    while time.time() < end:
        files = [Path(p) for p in glob.glob(str(DOWNLOAD_DIR / ("*" + extension)))]
        files = [f for f in files if not f.name.endswith(".crdownload")]
        if files:
            return max(files, key=lambda f: f.stat().st_mtime)
        time.sleep(1)
    return None


def configure_downloads(ws):
    # Edge/Chromium receives the download directory via the CLI flag.
    # Keeping this function separate makes it easy to switch back to CDP if needed.
    pass


def export_file(ws):
    clear_download_dir()
    configure_downloads(ws)

    more = evaluate(
        ws,
        "(() => { const b = document.querySelector('[data-selector=\"more-menu\"], .more-btn'); if (!b) return false; b.click(); return true; })()",
    )
    if not more:
        raise RuntimeError("找不到更多菜单，无法开始导出")
    time.sleep(2)
    clicked = evaluate(
        ws,
        "(() => { const el = Array.from(document.querySelectorAll('li.ud__menu-normal-item')).find(e => (e.textContent || '').includes('Excel/CSV')); if (!el) return false; el.click(); return true; })()",
        timeout=20,
    )
    if not clicked:
        raise RuntimeError("找不到 Excel/CSV 导出菜单项")
    file = latest_download(".xlsx") or latest_download(".csv")
    if not file:
        text = body_text(ws)
        raise RuntimeError("没有检测到导出文件。当前页面文本：" + text[:1200])
    return Path(file)


def parse_target_years(values):
    years = set()
    for value in values:
        match = re.search(r"(20\d{2})", str(value))
        if match:
            years.add(int(match.group(1)))
    if not years and any("不限" in str(value) for value in values):
        years.add(2027)
    return sorted(years)


def split_values(value):
    if value is None:
        return []
    if isinstance(value, list):
        raw = value
    else:
        raw = re.split(r"[/,，;；]+", str(value))
    return [str(item).strip() for item in raw if str(item).strip()]


def normalize_exported_rows(rows):
    items = []
    for index, row in enumerate(rows):
        company_name = row.get("companyName", "")
        position = row.get("positionsText", "")
        if not company_name and not position:
            continue

        locations = split_values(row.get("locations", ""))
        industries = split_values(row.get("industry", ""))
        batches = split_values(row.get("batch", ""))
        target_labels = split_values(row.get("targetLabels", ""))
        target_years = parse_target_years(target_labels)
        written = str(row.get("hasWrittenTest", "")).strip()
        has_written_test = "有" in written or "是" in written
        updated_at = str(row.get("updatedAt", "")).strip()
        now = time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime())
        source_updated_at = updated_at or now

        items.append(
            {
                "id": f"feishu-export-{index + 1}",
                "companyName": str(company_name).strip(),
                "positionsText": str(position).strip(),
                "locations": locations,
                "city": " / ".join(locations),
                "industry": industries[0] if industries else "",
                "industries": industries,
                "companyNature": str(row.get("companyNature", "")).strip(),
                "recruitType": batches[0] if batches else "",
                "recruitTypes": batches,
                "batch": batches,
                "targetYears": target_years,
                "targetLabels": target_labels,
                "applyUrl": str(row.get("applyUrl", "")).strip(),
                "announcementUrl": str(row.get("announcementUrl", "")).strip(),
                "deadlineText": str(row.get("deadlineText", "")).strip(),
                "deadlineAt": "",
                "noteText": str(row.get("noteText", "")).strip(),
                "education": str(row.get("education", "")).strip(),
                "major": str(row.get("major", "")).strip(),
                "source": str(row.get("source", "")).strip(),
                "hasWrittenTest": has_written_test,
                "tags": [
                    str(row.get("companyNature", "")).strip(),
                    " / ".join(batches),
                    " / ".join(industries),
                    "有笔试" if has_written_test else "",
                    f"{target_years[0]}届" if target_years else "",
                ],
                "createdAt": now,
                "sourceUpdatedAt": source_updated_at,
                "recordUpdatedTime": source_updated_at,
            }
        )
    return [item for item in items if item["tags"]]


def parse_exported_file(file):
    if file.suffix.lower() == ".csv":
        with file.open("r", encoding="utf-8-sig", errors="ignore") as handle:
            reader = list(csv.reader(handle))
        return reader

    import pandas as pd

    workbook = pd.ExcelFile(file)
    for sheet_name in workbook.sheet_names:
        frame = workbook.parse(sheet_name, header=None)
        rows = frame.where(pd.notnull(frame), None).astype(object).values.tolist()
        try:
            find_header_index(rows)
            return rows
        except Exception:
            continue
    raise RuntimeError("没有在导出文件中找到可用工作表")


def header_to_field(header):
    normalized = re.sub(r"\s+", "", str(header or ""))
    for field, aliases in FIELD_ALIASES.items():
        if normalized in [re.sub(r"\s+", "", alias) for alias in aliases]:
            return field
    return normalized


def find_header_index(rows):
    for index, row in enumerate(rows[:30]):
        fields = {header_to_field(cell) for cell in row if cell not in (None, "")}
        if {"companyName", "positionsText"}.issubset(fields):
            return index
    raise RuntimeError("导出文件中找不到公司名称和招聘岗位表头")


def rows_to_records(rows):
    header_index = find_header_index(rows)
    headers = [header_to_field(cell) for cell in rows[header_index]]
    records = []
    for row in rows[header_index + 1 :]:
        if not any(cell not in (None, "") for cell in row):
            continue
        record = {}
        for header, value in zip(headers, row):
            if header and header not in FIELD_ALIASES:
                continue
            record[header] = value
        records.append(record)
    return records


def write_cache(items):
    library = {
        "source": FEISHU_URL,
        "sourceName": "【秋招/春招/实习】汇总表-婉清学姐",
        "tableId": "tblH4au5rnBcqHgJ",
        "viewId": "vewMjMLWkM",
        "updatedAt": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime()),
        "recordCount": len(items),
        "items": items,
    }
    tmp = CACHE_FILE.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8") as handle:
        json.dump(library, handle, ensure_ascii=False, indent=2)
    os.replace(tmp, CACHE_FILE)
    print(f"Feishu browser sync complete: {len(items)} records")


def import_file(file_path):
    file = Path(file_path)
    if not file.exists():
        raise FileNotFoundError(file)
    rows = parse_exported_file(file)
    records = rows_to_records(rows)
    items = normalize_exported_rows(records)
    write_cache(items)
    print(f"Imported {len(items)} records from {file}")


def run(interactive_login=True, headless=False):
    process = launch_edge(headless=headless)
    try:
        ws = connect()
        if interactive_login:
            print("请在弹出的 Edge 窗口中登录飞书并打开这个表格。")
            print("确认表格已经显示后，回到这个终端按 Enter 继续。")
            input()
            LOGIN_MARKER.write_text(time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), encoding="utf-8")
        else:
            if not LOGIN_MARKER.exists():
                raise RuntimeError("飞书浏览器尚未登录，请先运行一次交互登录")
        wait_until(
            ws,
            "document.querySelector('.bitable-table-container') && document.querySelector('.bitable-table-container').innerHTML.length > 30000",
            "表格数据加载完成",
            timeout=240,
        )
        file = export_file(ws)
        rows = parse_exported_file(file)
        records = rows_to_records(rows)
        items = normalize_exported_rows(records)
        write_cache(items)
        try:
            file.unlink()
        except Exception:
            pass
        print("临时导出文件已清理。")
    finally:
        try:
            process.terminate()
        except Exception:
            pass


def main():
    parser = argparse.ArgumentParser(description="Feishu Bitable browser exporter and importer")
    parser.add_argument("--headless", action="store_true", help="无头模式，仅用于已登录后的定时同步")
    parser.add_argument("--no-input", action="store_true", help="不等待人工登录，直接尝试同步")
    parser.add_argument("--import-file", help="直接导入本地 Excel/CSV 文件，跳过浏览器导出")
    args = parser.parse_args()
    if args.import_file:
        import_file(args.import_file)
        return
    run(interactive_login=not args.no_input, headless=args.headless)


if __name__ == "__main__":
    main()
