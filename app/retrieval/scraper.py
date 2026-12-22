"""
scraper.py — Google Maps scraper.

Opens Google Maps for a query, scrolls the results panel and extracts the
contact details of every listing (name, phone, address, website, rating, ...).
"""

import asyncio
import random
import re
from urllib.parse import quote

from playwright.async_api import async_playwright, Page

from config import (
    HEADLESS, BROWSER_UA, BROWSER_LOCALE, BROWSER_TIMEZONE, MAX_LISTINGS,
    MAPS_SCROLL_PAUSE, MAPS_DETAIL_DELAY,
    MAX_RETRIES
)
from models import MapsListing


# ═══════════════════════════════════════════════════════════
#  SHARED HELPERS
# ═══════════════════════════════════════════════════════════

def rand(low: float, high: float) -> float:
    """Random float between low and high — used for human-like delays."""
    return random.uniform(low, high)


# Google Maps embeds icon glyphs from its custom font in the Private Use Area
# (U+E000–U+F8FF). Playwright's inner_text() captures them. Strip them out.
_MAPS_ICON_RE = re.compile(r"[-]")

def _clean_field(text: str) -> str:
    """Remove Google Maps icon characters and normalise whitespace."""
    text = _MAPS_ICON_RE.sub("", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


async def safe_text(locator, timeout: int = 3000) -> str:
    """Read text from a Playwright locator without crashing if missing."""
    try:
        return (await locator.first.inner_text(timeout=timeout)).strip()
    except Exception:
        return ""


async def safe_attr(locator, attr: str, timeout: int = 3000) -> str:
    """Read an HTML attribute from a Playwright locator without crashing."""
    try:
        val = await locator.first.get_attribute(attr, timeout=timeout)
        return (val or "").strip()
    except Exception:
        return ""


def extract_coords(url: str) -> tuple[str, str]:
    """Parse @lat,lng from a Google Maps URL."""
    m = re.search(r"@(-?\d+\.\d+),(-?\d+\.\d+)", url)
    return (m.group(1), m.group(2)) if m else ("", "")


async def build_browser_context(playwright):
    """Creates a stealth Chromium browser context."""
    browser = await playwright.chromium.launch(
        headless=HEADLESS,
        args=[
            "--disable-blink-features=AutomationControlled",
            "--no-sandbox",
            "--disable-dev-shm-usage",
        ]
    )
    context = await browser.new_context(
        viewport={"width": 1280, "height": 800},
        locale=BROWSER_LOCALE,
        timezone_id=BROWSER_TIMEZONE,
        user_agent=BROWSER_UA,
        java_script_enabled=True,
    )
    # Hide the `navigator.webdriver` flag that reveals automation
    await context.add_init_script("""
        Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    """)
    return browser, context


# ═══════════════════════════════════════════════════════════
#  PART 1 — GOOGLE MAPS SCRAPER
# ═══════════════════════════════════════════════════════════

class MapsScraper:
    """
    Searches Google Maps for a query and scrapes all business listings.

    Usage:
        async with MapsScraper() as s:
            listings = await s.scrape("cafes in Mumbai")

    Pass detail_delay=(min, max) to override the per-listing pause (default: MAPS_DETAIL_DELAY).
    Rapid Leads mode uses a tighter range to reduce idle time between listings.
    """

    def __init__(
        self,
        detail_delay: tuple[float, float] | None = None,
        max_leads: int | None = None,
        rapid_mode: bool = False,
    ):
        self._detail_delay = detail_delay or MAPS_DETAIL_DELAY
        self._max_leads = max_leads if max_leads is not None else MAX_LISTINGS
        self._rapid_mode = rapid_mode
        # "Skip leads I've already extracted": keys remembered from earlier jobs (see seen_leads.py).
        # Off (empty set) unless LEADTRAWL_SKIP_SEEN=1 and a history file is configured.
        import os
        from seen_leads import load_keys
        _db = os.getenv("LEADTRAWL_SEEN_DB", "")
        self._skip_seen = bool(_db) and os.getenv("LEADTRAWL_SKIP_SEEN") == "1"
        self._seen: set[str] = load_keys(_db) if self._skip_seen else set()
        self._skipped = 0

    async def __aenter__(self):
        self._pw      = await async_playwright().start()
        self._browser, self._ctx = await build_browser_context(self._pw)
        self._page    = await self._ctx.new_page()
        return self

    async def __aexit__(self, *_):
        await self._browser.close()
        await self._pw.stop()

    # ── Public API ─────────────────────────────────────
    async def scrape(self, query: str) -> list[MapsListing]:
        """Full pipeline: search → scroll → collect URLs → extract details."""
        await self._open_maps(query)
        await self._scroll_panel()
        links = await self._collect_links()
        return await self._extract_all(links)

    # ── Internal steps ──────────────────────────────────

    async def _open_maps(self, query: str) -> None:
        """Navigate to a pre-built Maps search URL (more reliable than typing)."""
        url = f"https://www.google.com/maps/search/{quote(query)}"
        print(f"\n🗺️  Maps → {url}")
        await self._page.goto(url, wait_until="domcontentloaded")
        await asyncio.sleep(rand(3, 5))

        # Dismiss cookie / consent dialogs (common in India)
        for sel in ['button[aria-label*="Accept"]', 'button[jsname="higCR"]',
                    'form[action*="consent"] button']:
            try:
                btn = self._page.locator(sel)
                if await btn.count() > 0:
                    await btn.first.click()
                    print("  ✅ Dismissed consent dialog")
                    await asyncio.sleep(1)
                    break
            except Exception:
                pass

    async def _scroll_panel(self) -> None:
        """Scroll the lazy-loading results panel until no new cards appear."""
        print("\n📜 Scrolling results panel...")
        panel_sel = 'div[role="feed"]'
        try:
            await self._page.wait_for_selector(panel_sel, timeout=12_000)
        except Exception:
            print("  ⚠️  Results panel not found"); return

        prev, stale = 0, 0
        while True:
            cards = self._page.locator('div[role="feed"] > div > div[jsaction]')
            now   = await cards.count()
            print(f"  → {now} listings loaded...")

            # With "skip already-extracted" on, some cards will be filtered out later, so load extra.
            scroll_cap = self._max_leads + (min(len(self._seen) // 2, 150) if self._skip_seen else 0)
            if self._max_leads and now >= scroll_cap:
                print(f"  ✅ Hit cap ({self._max_leads})"); break

            # Scroll to the bottom of the panel
            await self._page.evaluate("""
                const p = document.querySelector('div[role="feed"]');
                if (p) p.scrollTop = p.scrollHeight;
            """)
            await asyncio.sleep(MAPS_SCROLL_PAUSE)

            # Check for "end of list" message
            end = self._page.locator("span:has-text(\"You've reached the end\")")
            if await end.count() > 0:
                print("  ✅ Reached end of list"); break

            stale = stale + 1 if now == prev else 0
            if stale >= 3:
                print("  ✅ No new listings — stopping"); break
            prev = now

    async def _collect_links(self) -> list[str]:
        """Gather all /maps/place/ URLs from the panel after scrolling."""
        loc   = self._page.locator('div[role="feed"] a[href*="/maps/place/"]')
        count = await loc.count()
        seen, links = set(), []

        for i in range(count):
            href = await safe_attr(loc.nth(i), "href")
            if href and href not in seen:
                seen.add(href)
                links.append(href)

        if self._skip_seen:
            from seen_leads import place_key
            fresh = [u for u in links if place_key(u) not in self._seen]
            self._skipped += len(links) - len(fresh)
            if len(fresh) != len(links):
                print(f"\n⏭️  {len(links) - len(fresh)} already-extracted listings skipped")
            links = fresh

        cap   = self._max_leads if self._max_leads else len(links)
        links = links[:cap]
        print(f"\n🔗 {len(links)} unique listing URLs found")
        return links

    async def _extract_all(self, links: list[str]) -> list[MapsListing]:
        """Visit each listing URL and extract business details."""
        results = []
        total   = len(links)
        for idx, url in enumerate(links, 1):
            print(f"\n  [{idx}/{total}] {url[:65]}...")
            listing = await self._extract_one(url)
            if listing.name and self._skip_seen:
                from seen_leads import phone_key
                pk = phone_key(listing.phone)
                if pk and pk in self._seen:
                    self._skipped += 1
                    print(f"    ⏭️  Skipped — phone already extracted earlier ({listing.name})")
                    await asyncio.sleep(rand(*self._detail_delay))
                    continue
                if pk:
                    self._seen.add(pk)   # also avoids duplicates inside this run
            if listing.name:
                results.append(listing)
                print(f"    ✅ {listing.name}  |  ⭐ {listing.rating}  |  📞 {listing.phone}")
                # Emit [collected/target] so the backend runner can track progress
                print(f"  [{len(results)}/{self._max_leads}]")
                if len(results) >= self._max_leads:
                    print(f"\n  ✅ Reached target of {self._max_leads} leads — stopping extraction")
                    break
            else:
                print("    ⚠️  Skipped — no name found")
            await asyncio.sleep(rand(*self._detail_delay))
        return results

    async def _extract_one(self, url: str) -> MapsListing:
        """Extract all fields from a single Maps business detail page."""
        listing = MapsListing(maps_url=url)
        for attempt in range(MAX_RETRIES + 1):
            try:
                await self._page.goto(url, wait_until="domcontentloaded")
                await asyncio.sleep(rand(2, 3.5))

                # Name — strip PUA icon chars, then truncate at "|" to remove SEO stuffing
                raw_name = await safe_text(self._page.locator('h1.DUwDvf'))
                if not raw_name:
                    raw_name = (await self._page.title()).replace(" - Google Maps", "")
                listing.name = _clean_field(raw_name).split("|")[0].strip().rstrip(",")

                # Category (e.g. "Cafe")
                listing.category = _clean_field(await safe_text(
                    self._page.locator('button[jsaction*="category"], span.mgr77e')
                ))

                # Rating
                listing.rating = await safe_text(
                    self._page.locator('div.F7nice span[aria-hidden="true"]')
                )

                # Reviews count
                raw = await safe_text(
                    self._page.locator('span[aria-label*="review"], button[jsaction*="review"] span')
                )
                listing.reviews = raw.strip("() ").replace(",", "")

                # Address — strip leading icon char and normalise whitespace
                listing.address = _clean_field(await safe_text(
                    self._page.locator('button[data-item-id="address"]')
                ))

                # Phone — strip leading icon char and normalise whitespace
                listing.phone = _clean_field(await safe_text(
                    self._page.locator('button[data-item-id*="phone"]')
                ))

                # Website
                listing.website = await safe_attr(
                    self._page.locator('a[data-item-id="authority"]'), "href"
                )

                # Opening hours — try to expand the section first
                try:
                    hb = self._page.locator('div[jsaction*="openhours"]')
                    if await hb.count() > 0:
                        await hb.first.click()
                        await asyncio.sleep(0.8)
                except Exception:
                    pass
                rows = self._page.locator('table.eK4R0e tr')
                lines = [_clean_field(await safe_text(rows.nth(i))) for i in range(await rows.count())]
                listing.timings = " | ".join(l for l in lines if l)

                # Coordinates from the final URL; also try the canonical Maps link
                # for listings that redirect to a chain URL without @lat,lng
                await asyncio.sleep(0.8)
                listing.latitude, listing.longitude = extract_coords(self._page.url)
                if not listing.latitude:
                    # Fallback: look for coords in the page's canonical link
                    try:
                        canonical = await safe_attr(
                            self._page.locator('link[rel="canonical"]'), "href"
                        )
                        if canonical:
                            listing.latitude, listing.longitude = extract_coords(canonical)
                    except Exception:
                        pass

                break   # Success — exit retry loop

            except Exception as e:
                if attempt < MAX_RETRIES:
                    print(f"    ⚠️  Retry {attempt+1}: {e}")
                    await asyncio.sleep(3)

        return listing
