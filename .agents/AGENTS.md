1. Surgical changes only — never mass-rename fields; add fields, hide UI, keep API shapes (additive).
2. Hide before delete. Delete only when S0's dependency map + tests prove it's unused.
3. Simple wording. Every new UI string must be plain English a shop owner understands.
4. Mobile first. Build the small-screen layout first, then enhance for desktop.
5. No new libraries without asking.
6. Server decides money. No client price math; paid/due computed on the server.
7. Tests: update or add tests for each change; run backend tests + lint before declaring done.
8. One phase per session. Plan first, wait for approval, then implement in small slices.