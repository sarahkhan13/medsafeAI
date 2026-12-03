import logging

import httpx

from schemas.safety import ExternalReferenceInfo

logger = logging.getLogger(__name__)

RXNORM_BASE = "https://rxnav.nlm.nih.gov/REST"
OPENFDA_BASE = "https://api.fda.gov/drug/label.json"


async def lookup_salt_external(salt: str) -> ExternalReferenceInfo | None:
    """Optional live lookup against RxNorm & openFDA for supplementary verification."""
    rxcui: str | None = None
    warning_snippet: str | None = None

    async with httpx.AsyncClient(timeout=4.0) as client:
        try:
            rx_resp = await client.get(f"{RXNORM_BASE}/rxcui.json", params={"name": salt})
            if rx_resp.status_code == 200:
                data = rx_resp.json()
                ids = data.get("idGroup", {}).get("rxnormId", [])
                if ids:
                    rxcui = str(ids[0])
        except Exception as exc:
            logger.debug("RxNorm lookup skipped for %s: %s", salt, exc)

        try:
            fda_resp = await client.get(
                OPENFDA_BASE,
                params={"search": f'openfda.generic_name:"{salt}"', "limit": 1},
            )
            if fda_resp.status_code == 200:
                results = fda_resp.json().get("results", [])
                if results:
                    label = results[0]
                    raw_warn = (
                        label.get("drug_interactions")
                        or label.get("boxed_warning")
                        or label.get("warnings")
                        or []
                    )
                    if raw_warn:
                        text = str(raw_warn[0]).strip().replace("\n", " ")
                        warning_snippet = text[:260] + ("..." if len(text) > 260 else "")
        except Exception as exc:
            logger.debug("openFDA lookup skipped for %s: %s", salt, exc)

    if rxcui or warning_snippet:
        return ExternalReferenceInfo(
            salt=salt,
            rxnorm_rxcui=rxcui,
            openfda_warning_snippet=warning_snippet,
            source="RxNorm / openFDA",
        )
    return None


async def enrich_salts_external(salts: list[str]) -> list[ExternalReferenceInfo]:
    unique_salts = list(dict.fromkeys([s.strip() for s in salts if s.strip()]))[:5]
    results: list[ExternalReferenceInfo] = []
    for salt in unique_salts:
        info = await lookup_salt_external(salt)
        if info:
            results.append(info)
    return results
