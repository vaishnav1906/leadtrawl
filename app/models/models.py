"""
models.py — data structures used by the pipeline.

  MapsListing    one business listing scraped from Google Maps
"""

from dataclasses import dataclass, field


# ─────────────────────────────────────────────────────────
#  SHARED — Google Maps raw data
# ─────────────────────────────────────────────────────────
@dataclass
class MapsListing:
    name      : str = ""
    category  : str = ""
    rating    : str = ""
    reviews   : str = ""
    address   : str = ""
    phone     : str = ""
    website   : str = ""
    timings   : str = ""
    maps_url  : str = ""
    latitude  : str = ""
    longitude : str = ""
