import base64
import gzip
import json
import os
import sys
import time

import requests


BASE_URL = (
    "https://yal2at57cvq.feishu.cn/base/GtSLbyyR3aCENOsJYC6cdlsVnih"
    "?table=tblH4au5rnBcqHgJ&view=vewMjMLWkM"
)
CLIENTVARS_URL = (
    "https://yal2at57cvq.feishu.cn/space/api/v1/bitable/"
    "GtSLbyyR3aCENOsJYC6cdlsVnih/clientvars"
    "?tableID=tblH4au5rnBcqHgJ&viewID=vewMjMLWkM&record="
    "&recordLimit=3000&ondemandLimit=200&needBase=true&viewLazyLoad=true"
    "&ondemandVer=2&openType=0&noMissCS=true&optimizationFlag=1"
    "&removeFmlExtra=true"
)
OUTPUT_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "feishu_library_cache.json")


def request_headers():
    return {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/125.0.0.0 Safari/537.36"
        ),
        "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9",
    }


def text_from_value(value):
    if value is None:
        return ""
    if isinstance(value, list):
        parts = []
        for item in value:
            if isinstance(item, dict):
                parts.append(item.get("text") or item.get("name") or item.get("link") or "")
            else:
                parts.append(str(item))
        return " / ".join([part for part in parts if part])
    if isinstance(value, dict):
        return value.get("text") or value.get("name") or value.get("link") or ""
    return str(value)


def url_from_value(value):
    if not value:
        return ""
    candidates = value if isinstance(value, list) else [value]
    for item in candidates:
        if isinstance(item, dict):
            if item.get("link"):
                return item["link"]
            if item.get("text") and str(item["text"]).startswith("http"):
                return item["text"]
        if isinstance(item, str) and item.startswith("http"):
            return item
    return ""


def option_names(field, value):
    if value is None:
        return []
    ids = value if isinstance(value, list) else [value]
    options = []
    if isinstance(field, dict):
        property_data = field.get("property") or {}
        options = property_data.get("options") or []
    by_id = {option.get("id"): option.get("name") for option in options}
    return [by_id.get(option_id, option_id) for option_id in ids if option_id]


def parse_target_years(values):
    years = set()
    for value in values:
        text = str(value)
        if text.startswith("20") and len(text) >= 4:
            years.add(int(text[:4]))
    if not years and any("不限" in str(value) for value in values):
        years.add(2027)
    return sorted(years)


def normalize_record(record_id, record, field_map, record_meta):
    updated_time = text_from_value(record.get("fldFybXZ5H", {}).get("value"))
    locations = option_names(field_map.get("fldbQGokSd"), record.get("fldbQGokSd", {}).get("value"))
    industries = option_names(field_map.get("fldu6e315A"), record.get("fldu6e315A", {}).get("value"))
    batches = option_names(field_map.get("fldpBKyGy3"), record.get("fldpBKyGy3", {}).get("value"))
    target_labels = option_names(field_map.get("fldlitR3JY"), record.get("fldlitR3JY", {}).get("value"))
    written_labels = option_names(field_map.get("fldt3TG9de"), record.get("fldt3TG9de", {}).get("value"))
    company_nature = option_names(field_map.get("fldrX4a2T5"), record.get("fldrX4a2T5", {}).get("value"))
    company_nature = company_nature[0] if company_nature else ""

    meta = (record_meta or {}).get(record_id, {}).get("recMeta", {})
    source_updated_at = ""
    if updated_time.isdigit():
        source_updated_at = time.strftime(
            "%Y-%m-%dT%H:%M:%S.000Z",
            time.gmtime(int(updated_time) / 1000),
        )
    created_at = (
        time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(meta.get("modifiedTime", time.time())))
        if meta.get("modifiedTime")
        else time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime())
    )
    target_years = parse_target_years(target_labels)
    tags = [
        company_nature,
        " / ".join(batches),
        " / ".join(industries),
        "有笔试" if "有笔试" in written_labels else "",
        f"{target_years[0]}届" if target_years else "",
    ]

    return {
        "id": record_id,
        "companyName": text_from_value(record.get("fldYWRUku6", {}).get("value")),
        "positionsText": text_from_value(record.get("fld7smuEYm", {}).get("value")),
        "locations": locations,
        "city": " / ".join(locations),
        "industry": industries[0] if industries else "",
        "industries": industries,
        "companyNature": company_nature,
        "recruitType": batches[0] if batches else "",
        "recruitTypes": batches,
        "batch": batches,
        "targetYears": target_years,
        "targetLabels": target_labels,
        "applyUrl": url_from_value(record.get("fldcctPVpY", {}).get("value")),
        "announcementUrl": url_from_value(record.get("fldoUd8sNY", {}).get("value")),
        "deadlineText": text_from_value(record.get("fldTDbxIcV", {}).get("value")),
        "deadlineAt": "",
        "noteText": text_from_value(record.get("fldO1dQgQs", {}).get("value")),
        "education": text_from_value(record.get("fldbqd4cur", {}).get("value")),
        "major": text_from_value(record.get("fldUdKfKvY", {}).get("value")),
        "source": text_from_value(record.get("fldcKJ2CoY", {}).get("value")),
        "hasWrittenTest": "有笔试" in written_labels,
        "tags": [tag for tag in tags if tag],
        "createdAt": created_at,
        "sourceUpdatedAt": source_updated_at or created_at,
        "recordUpdatedTime": source_updated_at or created_at,
    }


def build_library(client_vars_data):
    compressed = base64.b64decode(client_vars_data.get("table", ""))
    table = json.loads(gzip.decompress(compressed).decode("utf-8"))
    field_map = table.get("fieldMap") or {}
    record_map = table.get("recordMap") or {}
    record_meta = table.get("recordMeta") or {}
    items = [
        normalize_record(record_id, record, field_map, record_meta)
        for record_id, record in record_map.items()
    ]
    items = [item for item in items if item.get("companyName") or item.get("positionsText")]
    items.sort(key=lambda item: item.get("sourceUpdatedAt") or item.get("createdAt") or "", reverse=True)
    return {
        "source": BASE_URL,
        "sourceName": "【秋招/春招/实习】汇总表-婉清学姐",
        "tableId": "tblH4au5rnBcqHgJ",
        "viewId": "vewMjMLWkM",
        "updatedAt": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime()),
        "recordCount": len(items),
        "items": items,
    }


def main():
    session = requests.Session()
    headers = request_headers()
    base_response = session.get(BASE_URL, headers=headers, timeout=60)
    base_response.raise_for_status()
    headers["Accept"] = "application/json, text/plain, */*"
    headers["Referer"] = BASE_URL
    response = session.get(CLIENTVARS_URL, headers=headers, timeout=120)
    response.raise_for_status()
    payload = response.json()
    if payload.get("code") != 0:
        raise RuntimeError(payload.get("msg") or "Feishu clientvars error")
    library = build_library(payload.get("data") or {})
    tmp_file = OUTPUT_FILE + ".tmp"
    with open(tmp_file, "w", encoding="utf-8") as file:
        json.dump(library, file, ensure_ascii=False, indent=2)
    os.replace(tmp_file, OUTPUT_FILE)
    print(f"Feishu library synced: {library['recordCount']} records")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Feishu sync failed: {exc}", file=sys.stderr)
        sys.exit(1)
