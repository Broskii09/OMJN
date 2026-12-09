# OMJN Phase 1 stabilization

## Scope and release gate

- Base: main at 6fbab527ad3e341e17ec411620460b08b9eeb88c.
- Review branch: omjn-phase1-stabilization. Only TEST and OMJN-specific CI tooling may change.
- Production OMJN files, historical builds, other websites, Pages settings and main are not targets.
- Do not merge or promote TEST until all existing and new regression checks pass, hosted TEST is verified and the owner explicitly approves release.
- No application behavior changes are intended by the infrastructure/test commits.

## Diagnostic evidence

The historical May 2026 OMJN workflow runs failed. Their job logs returned HTTP 410, so their cause remains unknown. Fresh diagnostic run 48228893546 (commit d8b3cc5faf74f8504176a6d4bd1d0893bc139499) passed Node syntax checks for all four runtime scripts, npm ci and test discovery but failed browser installation before any assertions ran:
`Error: ERROR: Playwright does not support chromium on ubuntu26.04-x64`.

Pin Ubuntu 24.04 rather than changing the locked Playwright 1.59.1 dependency. Retain full logs, HTML report and test results for 30 days, capture failure traces/screenshots, and keep all existing assertions. Set the browser timezone to America/Chicago because Last Call fixtures use fixed Central Daylight Time offsets and local Date arithmetic. These are test infrastructure changes, not application changes.

Diagnostic run: https://github.com/Broskii09/Broskii09.github.io/actions/runs/48228893546
Runner-pinned baseline run: https://github.com/Broskii09/Broskii09.github.io/actions/runs/48228981515
New regression run (before deterministic timezone configuration): https://github.com/Broskii09/Broskii09.github.io/actions/runs/48229034526

## Preservation inventory / coverage ledger

Status: source inventory and test definitions only; passing executions and hosted checks must be recorded separately.

| Area | Preserve | Existing coverage / remaining checks |
| --- | --- | --- |
| Operator queue | paper slots, swap/reorder, drag handles, inline add/edit/save/cancel, delete/undo, bulk blanks, numbering, completed collapsed by default, special insertion | queue-state, smoke, special-slots; validate history and import recovery |
| Timer | start/end, combined pause/resume, paused badge, adjust/reset, warning/overtime pulse and repeat cue, original/effective schedule | smoke, timer-overtime; new paused reload test; test sleep/wake and long sessions |
| Viewer | adaptive text fit, splash/next performers, live overlay, timer/progress hide-show, PAUSED indicator, synchronized presentation | smoke, media-houseband, timer-overtime; manual visual and timer-toggle verification |
| ETA | transition buffers, estimated end, forecasts, adjustments and overtime | timer-overtime; retain production five-minute buffer behavior where applicable; test forecast math |
| Specials | intermission Add Top/Next and Go Live Now/Arm Next, graphic/video ad, Jamaoke, All Star Jam untimed presentation and planning minutes | special-slots, media-houseband; Jamaoke and intermission modal combinations require explicit checks |
| House Band | roster display, category queues, selected-player rotation, lineup, transition timing | media-houseband |
| Sponsor and ads | sponsor asset source, show/hide/restore, crowd prompt suspend/restore during ads, enablement setting | special-slots/media tests; new TEST scoped-status write check; overlay recovery still needs dedicated coverage |
| Crowd Prompt | modal opens/closes, save and save-close, presets and viewer display | existing ledger; dedicated browser tests still needed |
| Last Call | Operator only, midnight/custom/1 AM close, snooze/dismiss, END trigger, reschedule and confirm | queue-state, refresh-prompt; fixed timezone in test config |
| Soundboard | categorized pads, search, hotkeys, freeze, volume, fade, cached media, Drive, embeds, operator timer commands | smoke and refresh-prompt; hardware/audio and offline playback not verified |
| Refresh notification | force check, dismissal reset, prompt open tabs, stacked prompts | refresh-prompt; release identity remains a separate deployment task |
| Synchronization | same-browser state and commands, environment namespacing, storage fallback | smoke; new scoped state and storage fallback tests; concurrent writers remain a risk |

Existing suite: 45 declared tests in six specs. Added three cases to the smoke spec (48 declared tests total, subject to discovery): paused Operator/Viewer reload recovery, preservation of a synthetic production storage sentinel and TEST sponsor status key, and state/command fallback without BroadcastChannel. The sentinel test does not exercise a real production tab; it is deliberately non-invasive.

## Open source-level findings (no production patch)

1. Production sponsor status mismatch: OMJN/operator.js:1609 uses `omjn.sponsorBug.viewerStatus.v1`, while OMJN/viewer.js:426 uses `OMJN.scopedKey("sponsorBug.viewerStatus.v1")`. TEST Operator and Viewer both use the scoped key. Status reporting may be wrong; no evidence that graphic playback is itself broken. Do not edit production in Phase 1.
2. Release identity: prod marker 2026-04-10T20:07:34-05:00; TEST marker 2026-04-21T22:18:21-05:00, older than May TEST code changes. Version polling cannot detect an unchanged marker. Do not bump either marker for undeployed branch work; automate environment-specific release identity in Phase 2.
3. Deploy helper: -Environment controls version marker selection, not the broad git add scope; previously staged unrelated files can be committed. Defaults to both, does not require green tests, and pushes current branch. Do not run it here. Phase 2 should use explicit allowlists, clean staging, tested artifact promotion, release verification and explicit approval.
4. Synchronization: shared.js publishes full snapshots through both storage and BroadcastChannel; subscribers listen to both, so duplicate deliveries are possible. Operator tabs all listen for commands and can race; IDs alone do not enforce deduplication or exclusive writer ownership. Preserve current behavior; investigate revisioning, single-writer ownership and controlled failover in a separate scoped phase.
5. Persistence: loadState falls back to defaults after parse/normalization errors; publish logs failures; import has limited schema checks and clears history before applying input. JSON state export does not include IndexedDB assets. Add validation and backup/recovery separately.
6. Local server /TEST/ differs from hosted /OMJN/TEST/; hosted route and actual production/TEST isolation need a separate smoke pass. Current tests run Chromium only.

## Run locally

From OMJN/TEST:
```sh
npm ci
npx playwright install chromium
npm run test:smoke:all -- --reporter=list,html
```
On supported Linux CI use `npx playwright install --with-deps chromium`.

## Rollback

Revert only the review-branch CI/test/documentation commits. No production rollback is needed unless independent deployment changes occurred. No application runtime files or release markers are changed by this stabilization pass.

## Exit criteria

- Fresh CI run reaches browser tests, all 48 cases pass without retries or weakened assertions.
- Investigate each failing test from fresh logs before any application patch.
- Record exact verified commit and CI run.
- Confirm branch diff excludes production and unrelated websites.
- Obtain separate approval for merging or hosted release.

## Verified CI closeout (2026-12-08 Central / 2026-12-09 UTC)

Fresh GitHub Actions job logs establish the following:

| Run | Commit | Results |
| --- | --- | --- |
| [48228893546](https://github.com/Broskii09/Broskii09.github.io/actions/runs/48228893546) | d8b3cc5 | Browser installation failed; tests not executed |
| [48228981515](https://github.com/Broskii09/Broskii09.github.io/actions/runs/48228981515) | b0ef96b | 42 passed, 3 failed |
| [48229034526](https://github.com/Broskii09/Broskii09.github.io/actions/runs/48229034526) | bbdc193 | 45 passed, 3 failed |
| [48229111438](https://github.com/Broskii09/Broskii09.github.io/actions/runs/48229111438) | 328caf03bdbbb26ad513d7a49ccbfbfdfabbb235 | 48 passed, 0 failed, 0 skipped (2.5m) |
| [48229213356](https://github.com/Broskii09/Broskii09.github.io/actions/runs/48229213356) | 2666e78bd7335e72fd99e933b68b3f1731c4fa33 | 48 passed, 0 failed, 0 skipped (2.4m) |

Both failing browser suites failed the same three Last Call cases in queue-state: manual reminder/snooze/dismiss, custom closing time, and END/extend/reschedule. All other cases passed. After setting America/Chicago in the Playwright configuration, both successive full runs passed all 48 tests without reported retries or skipped cases. All three newly added stabilization cases passed. The original 45 cases remain unchanged. Runtime application source is unchanged. This supports the timezone-fixture diagnosis, not a claim that every production runtime scenario is verified.

The most recent verified runtime/test baseline is commit 2666e78bd7335e72fd99e933b68b3f1731c4fa33. The closeout documentation commit does not change executable source. Any subsequent run must be checked separately. Main remains 6fbab527ad3e341e17ec411620460b08b9eeb88c; branch comparison confirms changes are confined to the OMJN workflow and three TEST tooling/documentation files. No deployment or merge authorized or performed.

**Phase 1 automated baseline gate: PASS.** Remaining manual/hosted verification and release approval are separate gates. Actual audio hardware, multi-hour endurance, real hosted production/TEST isolation, full visual/accessibility coverage and the documented architectural risks remain unverified or unresolved. Phase 2 may be planned on the review branch; no promotion without explicit approval.
