"""
pipeline_config.py — which stages the pipeline runs.

Leadtrawl is a single-stage pipeline: scrape Google Maps, export. The config object is
kept so the pipeline can grow optional stages later without changing its signature.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class PipelineConfig:
    maps_scrape: bool = True   # always True — it is the whole pipeline


RAPID_CONFIG = PipelineConfig()
