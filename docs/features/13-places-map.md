# 13 · Places map

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 1 (place text only), 3 (place records + map), 4 (animation) | MVP / P2 | Places map | 13. MAP |

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| MAP-01 | Place records (name, district, state, country, lat/lng via lookup, editable) | MVP | 3 (Phase 1 stores free-text place on people/events) |
| MAP-02 | Map with clustered pins sized by people count | P2 | 3 |
| MAP-03 | Layers: births, marriages, deaths, lived in, migration lines | P2 | 3 |
| MAP-04 | Time slider + "Play migration" | P3 | 4 |
| MAP-05 | Pin panel: counts, first record year, people | P2 | 3 |
| MAP-06 | Top places table | P2 | 3 |
| MAP-07 | Merge duplicate places | P2 | 3 |

## Design notes
Phase 3 migrates free-text places to `places` records (script in `src/scripts/`, dry run by default).
Old names kept and linked to modern place (Bombay → Mumbai). Map tiles provider and geocoder chosen in Phase 3.

## Test cases
Unit: place matching/normalisation. API: entering "Sikar" reuses existing record; pin counts. Browser: pin
click shows people.

## Status
- [ ] Decide map/geocoder · [ ] Backend · [ ] Tests · [ ] Frontend · [ ] Done
