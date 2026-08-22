import argparse
import glob
import os
import shutil
import time
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

from feishu_browser_sync import (
    DOWNLOAD_DIR,
    FEISHU_URL,
    LOGIN_MARKER,
    PROFILE_DIR,
    normalize_exported_rows,
    parse_exported_file,
    rows_to_records,
    write_cache,
    find_edge,
)


def launch_driver(headless=False):
    options = webdriver.EdgeOptions()
    options.binary_location = find_edge()
    options.add_argument("--no-first-run")
    options.add_argument("--user-data-dir=" + str(PROFILE_DIR))
    options.add_argument("--download-default-directory=" + str(DOWNLOAD_DIR))
    options.add_argument("--disable-background-networking")
    if headless:
        options.add_argument("--headless=new")
        options.add_argument("--disable-gpu")
    return webdriver.Edge(options=options)


def clear_downloads():
    if DOWNLOAD_DIR.exists():
        shutil.rmtree(DOWNLOAD_DIR, ignore_errors=True)
    DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)


def latest_download():
    end = time.time() + 240
    while time.time() < end:
        search_dirs = [DOWNLOAD_DIR, Path.home() / "Downloads"]
        files = []
        for directory in search_dirs:
            if directory.exists():
                files.extend(
                    Path(p)
                    for p in glob.glob(str(directory / "*"))
                    if not p.endswith(".crdownload")
                )
        if files:
            return max(files, key=lambda f: f.stat().st_mtime)
        time.sleep(1)
    return None


def wait_for_table(driver):
    WebDriverWait(driver, 240).until(
        lambda d: int(
            d.execute_script(
                "return document.querySelector('.bitable-table-container')?.innerHTML.length || 0"
            )
        )
        > 30000
    )


def click_export(driver):
    driver.find_element(By.CSS_SELECTOR, '[data-selector="more-menu"], .more-btn').click()
    try:
        export_title = WebDriverWait(driver, 8).until(
            EC.presence_of_element_located(
                (By.XPATH, "//div[contains(@class,'ud__menu-normal-submenu-title') and contains(., '导出')]")
            )
        )
        export_title.click()
    except Exception:
        pass
    export_item = WebDriverWait(driver, 30).until(
        EC.presence_of_element_located(
            (By.XPATH, "//li[contains(@class,'ud__menu-normal-item') and contains(., 'Excel/CSV')]")
        )
    )
    driver.execute_script("arguments[0].click();", export_item)
    try:
        download_button = WebDriverWait(driver, 10).until(
            EC.presence_of_element_located(
                (By.XPATH, "//*[self::div or self::span or self::button or self::a][contains(., '下载')]")
            )
        )
        driver.execute_script("arguments[0].click();", download_button)
    except Exception:
        time.sleep(2)
        driver.switch_to.active_element.send_keys(Keys.ENTER)


def run(interactive=True, headless=False):
    clear_downloads()
    driver = launch_driver(headless=headless)
    try:
        driver.get(FEISHU_URL)
        if interactive:
            print("请在弹出的 Edge 窗口中登录飞书并打开这个表格。")
            print("确认表格已经显示后，回到这个终端按 Enter 继续。")
            input()
            LOGIN_MARKER.write_text(time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), encoding="utf-8")
        else:
            if not LOGIN_MARKER.exists():
                raise RuntimeError("飞书浏览器尚未登录，请先运行一次交互登录")

        wait_for_table(driver)
        click_export(driver)
        file = latest_download()
        if not file:
            raise RuntimeError("没有检测到导出文件")

        rows = parse_exported_file(file)
        records = rows_to_records(rows)
        items = normalize_exported_rows(records)
        write_cache(items)
        try:
            file.unlink()
        except Exception:
            pass
        print(f"Feishu selenium sync complete: {len(items)} records")
    finally:
        try:
            driver.quit()
        except Exception:
            pass


def main():
    parser = argparse.ArgumentParser(description="Feishu Selenium exporter")
    parser.add_argument("--headless", action="store_true")
    parser.add_argument("--no-input", action="store_true")
    args = parser.parse_args()
    run(interactive=not args.no_input, headless=args.headless)


if __name__ == "__main__":
    main()
