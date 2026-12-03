# Service Area ZIP Data

The pickup form uses `data/service-area-zips.json` to validate physical pickup ZIP codes and determine county-specific minimum quantities.

## Source

- Dataset: New York State ZIP Codes-County FIPS Cross-Reference (`juva-r6g2`)
- Catalog: https://catalog.data.gov/dataset/new-york-state-zip-codes-county-fips-cross-reference
- NY Open Data endpoint: https://data.ny.gov/api/v3/views/juva-r6g2/query.json?accessType=DOWNLOAD
- Retrieved: 2026-11-21
- Dataset last updated: 2019-06-10
- Source file date reported by the dataset: 2007-07-25

## Method

All 2,543 New York ZIP/county rows were read from the official endpoint. ZIP codes associated with Oneida, Madison, Onondaga, Herkimer, Otsego, Cayuga, or Oswego County were retained. Duplicate ZIPs were removed within each county while preserving every county association for ZIPs that cross county boundaries, including overlaps with counties outside the service area.

The result contains 257 unique ZIP codes. County lists intentionally overlap. The browser builds a reverse index from these lists at runtime.

For a ZIP that crosses county boundaries, the form requires the visitor to confirm the physical pickup county. Only supported counties associated with that ZIP are offered. If the pickup is in another county sharing the ZIP, the visitor is directed to use the general inquiry form.

Sherburne is a ZIP-specific exception: the Chenango County side of 13460 is eligible with a 50-item minimum. The Madison County side keeps its 25-item minimum. No other Chenango County ZIPs are enabled.

## Limitations

ZIP codes are postal delivery constructs rather than exact municipal or county boundaries. This static GitHub Pages site has no server-side geocoder or backend validation. Client-side validation improves ordinary form accuracy but cannot prevent deliberately altered or automated requests. The submitted county and ZIP remain subject to manual review before scheduling.
