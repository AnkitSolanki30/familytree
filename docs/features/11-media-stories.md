# 11 · Photos, documents & stories

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 2 (albums, audio, comments 3; video, AI 4) | MVP | Photos & stories; profile tabs | 11. MEDIA |

## Summary
The family's shared gallery: photos, documents, written and audio stories, tagged to people and events.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| MEDIA-01 | Upload photos (JPG, PNG, HEIC, WebP) drag-and-drop, ≤ 50 files, ≤ 25 MB each, per-file progress | MVP | 2 |
| MEDIA-02 | Upload documents (PDF, scans) ≤ 50 MB | MVP | 2 |
| MEDIA-03 | Item fields: title, date (accuracy), place, description, tagged people, event, uploader | MVP | 2 |
| MEDIA-04 | Tag people (list); face boxes (P2) | MVP / P2 | 2 / 3 |
| MEDIA-05 | Gallery tabs and filters (person, decade, place, uploader), sort | MVP | 2 |
| MEDIA-06 | Viewer: next/prev, zoom, details, download, rotate, set as profile photo | MVP | 2 |
| MEDIA-07 | Albums | P2 | 3 |
| MEDIA-08 | Written stories (rich text) | MVP | 2 |
| MEDIA-09 | Audio stories (record ≤ 30 min / upload) | P2 | 3 |
| MEDIA-10 | Video (premium) | P3 | 4 |
| MEDIA-11 | Comments | P2 | 3 |
| MEDIA-12 | Enhance / colourise | P3 | 4 |
| MEDIA-13 | Read date/place from EXIF | MVP | 2 |
| MEDIA-14 | Duplicate photo detection (hash) | P2 | 3 |
| MEDIA-15 | Audio transcription | P3 | 4 |

## API (Phase 2)
| Method | Path | Permission |
| --- | --- | --- |
| POST | /media/upload-url | media.create — presigned upload to storage |
| POST | /media | media.create — register uploaded file + metadata |
| GET | /media?type&person&decade&place&uploader&page&limit&sortBy | media.view |
| GET/PUT/DELETE | /media/:id | view / own item or media.editAny |
| POST | /stories · PUT/DELETE /stories/:id | media.create / own or editAny |
| GET | /media/:id/download | media.view — signed, expiring URL |

## Data
`media`: `tree`, `type` (photo|document|audio|video|story), `file { key, mime, size, width, height, hash }`,
`thumbs { s200, s800 }`, `title`, `date`, `place`, `description`, `people[]`, `event`, `storyHtml` (sanitised),
`uploadedBy`, `isDeleted`. Storage decision needed before Phase 2 (S3 / Spaces).

## Business rules
1. Storage counts against the plan; show remaining before upload; block when over.
2. Originals kept; thumbnails generated (200 px, 800 px); HEIC converted for display.
3. Deleting a person removes tags, never media.
4. Contributors edit/delete only their own uploads.
5. Files only via signed, expiring URLs; story HTML sanitised.
6. Interrupted uploads keep finished files; failed ones can be retried.

## Test cases
**API:** type/size limits; tag only people in this tree; Contributor edits other's item → 403; signed URL
expiry; storage limit → 409; XSS in story stripped. **Component:** upload queue progress/retry; filters.
**Browser:** upload 3 photos, tag Ramesh, see on his profile; Viewer has no upload button.

## Status
- [ ] Storage decided · [ ] Backend · [ ] Tests · [ ] Frontend · [ ] Done
