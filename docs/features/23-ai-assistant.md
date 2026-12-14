# 23 · Ask AI assistant

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 4 | P3 | Ask AI | 23. AI |

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| AI-01 | Chat about the current tree | P3 | 4 |
| AI-02 | Answers list the profiles/documents used, as links | P3 | 4 |
| AI-03 | Draft a biography; save as story marked "AI draft"; longer; translate to Hindi | P3 | 4 |
| AI-04 | Read/translate an attached document image | P3 | 4 |
| AI-05 | Draft wishes | P3 | 4 |
| AI-06 | Suggested questions, past chats, new chat | P3 | 4 |
| AI-07 | Monthly usage limit per tree | P3 | 4 |

## Design
Retrieval over data the asking user may see (privacy applied before anything reaches the model). Model asked
for strict JSON with cited ids; ids validated before display. Never writes tree data itself. Tree data not used
for outside training (privacy policy).

## Test cases
API: Viewer asking about hidden person → "I can't see that person"; cited ids all belong to the tree; limit
enforced. Prompt-injection tests with hostile names/notes.

## Status
- [ ] Provider chosen · [ ] Backend · [ ] Tests · [ ] Frontend · [ ] Done
