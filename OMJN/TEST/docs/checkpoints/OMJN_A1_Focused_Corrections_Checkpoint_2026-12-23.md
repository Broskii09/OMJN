# OMJN A1 — Focused corrections checkpoint (December 23, 2026, US Central)

**Status at preparation of the correction commit:** three authorized fixes implemented and locally verified. Full existing automatic source CI, owner review, measured/human/physical acceptance and any further hosted TEST authorization remain pending. No release or deployment action. This record and the corrections are committed together; recover the exact candidate commit and tree from the commit that introduced this file, not from the historical certified source. Post-commit receipt and evidence are retained privately; verify current refs and runs live before certification.

## Authority and governing records

Owner: “Authorize the focused A1 corrections for mobile overflow, light-theme contrast and Special menu keyboard focus. Preserve existing functionality, protected refs and hosted TEST. Defer density decisions and publication pending review.”

Reconciled the approved Website Coding Operating Manual v1.0, OMJN Operating Addendum v1.0, source register, current recovery procedure, recovered Phase 4A v1.3 requirements, v1.3/v1.3r1 design direction, approved Evidence-Gate Amendment v1.1, December 21 refinement plan and December 22 measured acceptance / publication record. The latter records incomplete verbatim v1.2 retrieval; no new waiver is inferred. Original mandatory native source certification, evidence and owner acceptance requirements remain. Browser evaluation checkpoint dated December 23 is archived unchanged in this commit; its historical deferral of repository sync was valid under the earlier no-CI review authorization. The current correction authorizes this coherent source/documentation increment with the existing automatic CI; no manual reruns or workflow changes.

## Exact target and baseline

- Development: Broskii09/OMJN, omjn-phase3-state-reliability, OMJN/TEST/. Verified immediate parent `d3c4529b5ae01ab605ced31a6d4f7c21ee92264f`, tree `a2a30ed73777dec97b41abc6db7039c737cec587`; documentation-only successor of previously certified exact runtime `13fd1836dc05beaa0f2899d417190c29c47d44b7` (tree `553c8429217b6bde1c5fe756b756a4984ec5651c`). Parent automatic source runs 51242868515 / 51242878262 terminal success. Prior exact candidate 50974424355 / 50974433539 eight successful jobs, 187 browser + 12 release tests per job, 7,200 endurance cycles; source artifact 17512338122. These are historical, not certification of a new app revision.
- Hosted: Broskii09/OpenMicAndJamNight / test-site at `ef00504e281c2437afbf6570984ece9099920cc2`, manifest `0d35673e2360c8b3d6d87ad8d6c818697c8457b8806797a07504ecb1dcd2e98a`, namespace `openmicandjamnight-test`, immediate rollback `ec6fa81d8fba27d92d04fffb0b2f44e9cef3ef38`. Previous hosting verification accepted within exact scope. Hosted release remains the currently published candidate, not this correction.

## Corrected findings

| Finding | Authorized correction | Evidence (local exact changed source) |
|---|---|---|
| A1-ME02-01 / AC-51/55, BL-03 | Limit intrinsic title/badge width; allow full release stamp to wrap at narrow sizes; preserve title, accessible label and build provenance. No global horizontal overflow masking. | Before: 474px scroll/layout at requested 320/390/430. After: each actual client, inner and scroll width equals requested width, in both themes with actual full release-style stamp. Settings panel right 302/372/412, Close right 285/355/395 CSS px. Six settings screenshots and 12 geometry records. |
| A1-ME02-02 / AC-01–03/55, TECH-12 | Active light-theme Resume and Hide Viewer Timer use opaque #294f77 background and white text; retain existing active status and animated wrapper; existing hover treatment, transport commands and dark theme unchanged. | Native Start, Pause, Viewer timer toggles, Resume verified. Computed foreground/background contrast 8.470959:1 before hover filter, background alpha 1, glow state retained; active wrapper and screenshots recorded normal/hover. Not a comprehensive contrast audit. |
| A1-ME02-04 / AC-06/55 | Preserve focused Special trigger/position/type across same-owner queue rerenders, return to trigger on same-trigger close or focused menu Escape, prevent Special button Space from invoking global transport while retaining native activation. Respect modal/show-critical priority and ownership; do not change placement, context, modal handoff or outside click. | Native Enter, Space, Tab, Before/After, Escape, blank repeat open/close and Intermission modal handoff/cancel; exact raw show/history/commit/unpaired projection unchanged and zero unintended dialogs; splash phase retained. Native pointer menu and existing cancel tests pass. |

A1-ME02-03 density decision explicitly deferred. No changes to density rules/nominal target, ordinary editor direction, prototype fidelity or A2/B/C/D. Crowd preview/transient Saved contrast and real physical/subjective design acceptance remain open, not waived. The build stamp wraps rather than truncating; opaque navy reuses the candidate light primary color as a narrowly scoped foreground surface. Keyboard Escape closes only an open Special menu while a Special control has focus; Space remains native there, without altering ordinary body transport hotkey behavior.

## Exact files and focused verification

Application source changed only in these two files; added one focused test file. No shared.js, Viewer, Soundboard, HTML, asset, storage, state schema, provider, lockfile, configuration or workflow change. Historical recovery files are unchanged except current index; browser review and this dated record added.

| Path relative to OMJN/TEST | Git blob (SHA-1) | SHA-256 |
|---|---|---|
| operator.js | ec18aba5b340c7f9834fa03f0b7cf61bcfbfc21d | 6db4ac530a95d1368c35a85dd98a80e23e1427aa67853e15a74e63bf4e35c9ba |
| app.css | 20f3a5cf99f987c98de066b89893fddfdb4fb7a4 | 2510e7a98db628de3aa29efbc7b3edf6ad3b41e8725bee02af29611815167df6 |
| tests/omjn-a1-focused-corrections.spec.js | 8e20f12a4496492f40b5dd7e6970a0d2980ab9fd | c84e2ea0f058fb9b12abb1a116922e2a5c68d9f4b020505998c57153f29f5a18 |

Verified in disposable local Chromium 158.0.8127.0 via locked Playwright 1.59.1 test tooling, static server, separate browser contexts; external HTTPS requests blocked, fixture Last Call time and exact previous full release stamp supplied via version endpoint, not deployed. Repository configuration unchanged; scratch-only executable override necessary because the official browser CDN is unavailable in this environment. All source runtime/test files used in local execution and copied existing assets were checked against the exact parent blobs except the three intentionally changed/new source paths and scratch-only configuration. Native cross-engine CI remains mandatory.

- New three focused tests: 3 passed, 0 failed/skipped/flaky.
- Seven directly adjacent existing tests: 7 passed, 0 failed/skipped/flaky. Native active/blank special controls + cancellation at 1440×900, 1536×500 and 390×844; Saved chip expiry native pointer target; existing 390×844 touch selection, inline Cancel and all six tabs in dark and light; real transport update pointer hold.
- Local syntax checks pass; suite discovery 190 browser tests in 13 files (187 retained + 3 added); unchanged 12 release-tool tests per job expected per existing workflow. No full unchanged baseline rerun or manual trigger. Complete automatic push and PR matrix (four jobs each) must be reconciled at the exact successor before declaring source certification. No changed tests or weakened coverage.
- Local evidence: JSON test reporter records and new screenshot/geometry/contrast attachments; private evidence package `OMJN_A1_Focused_Corrections_Evidence_2026-12-23.zip`. Historical browser evaluation evidence remains independent. Local testing does not certify target Firefox/WebKit, actual phone/HDMI/audio hardware, screen reader or all acceptance criteria.

## Protected reference identities (pre-commit reconciliation; only designated development ref may advance)

| Repository | Branch | Exact SHA |
|---|---|---|
| Broskii09/OMJN | omjn-phase3-state-reliability | `d3c4529b5ae01ab605ced31a6d4f7c21ee92264f` |
| Broskii09/OMJN | main | `b9d5d66e47f88a30617292b8aaa05b288fddcfed` |
| Broskii09/OMJN | develop | `6b67843ea7ffb250d86ab0170ccd0239973eab26` |
| Broskii09/OMJN | omjn-phase1-stabilization | `64442bafce4935fcc83975ce32c8a5b79e710eac` |
| Broskii09/OMJN | omjn-phase2-deployment | `81c235c1678a2e8c47e8e41edf725b0b38a68dfe` |
| Broskii09/OMJN | omjn-phase2c-native-ci | `b4e35597addecf98ff71184a5333b76a6a85ba5c` |
| Broskii09/OpenMicAndJamNight | main | `81f5cc119b31bfb9d5677ebd6812ce6caa659a4c` |
| Broskii09/OpenMicAndJamNight | test-site | `ef00504e281c2437afbf6570984ece9099920cc2` |
| Broskii09/OpenMicAndJamNight | candidate-a1-f6c9c97 | `ec6fa81d8fba27d92d04fffb0b2f44e9cef3ef38` |
| Broskii09/OpenMicAndJamNight | candidate-phase4b1-6a6d608 | `c3c56e9a2efa67973799e2392daed25fa155e051` |
| Broskii09/OpenMicAndJamNight | capture-phase4a5-6a6d608 | `f06183d9e0bdf394d0502b0a087832637ec8b037` |
| Broskii09/OpenMicAndJamNight | preview-validation | `e6f49515f9bf1600471c673042de7e80f3b5b3ff` |
| Broskii09/OpenMicAndJamNight | preview-validation-a1-f6c9c97 | `7062efd2f89f4e3a95960675e00a9d7ccdafcfbe` |
| Broskii09/OpenMicAndJamNight | candidate-phase3e-29ce0f7 | `5655a143df8267e88acc44b2ae23bc2f9cff8f73` |
| Broskii09/OpenMicAndJamNight | candidate-phase3f-208c6fb | `5e3e74ae497075eb6e2b15c8692530c275910ce7` |
| Broskii09/OpenMicAndJamNight | rollback-phase3b-09a1e218 | `09a1e21813ec46a5b3399ca328e7c30c86621a03` |
| Broskii09/OpenMicAndJamNight | candidate-phase4b1-46383b7 | `e4c84cbb1c6465e5bc5cb354689c8d2b301cb5a6` |
| Broskii09/OpenMicAndJamNight | candidate-a1-13fd1836 | `ef00504e281c2437afbf6570984ece9099920cc2` |
| Broskii09/OpenMicAndJamNight | preview-validation-a1-13fd1836 | `669aa61f79fc325eacdc03aafdec2aff9ebeb474` |

## Critical feature regression check

Verified unchanged: source-level diff does not alter placement, Go Live eligibility, queue/state persistence, synchronization, timers, audio/media, history implementation, workflow config, source asset bytes or protected releases. Representative native menu cancel with exact raw state/history, touch/Settings, transport labels and pause/resume/timer toggle verified on corrected source. All existing tests retained; previously certified and hosted evidence stays pinned to 13fd1836. Full candidate-wide cross-engine regression verification still pending.

Affected intentionally: mobile version badge wraps retaining provenance, active light transport foreground/background, native Special keyboard focus and Space hotkey scoping; new regression tests and checkpoints. No density decisions.

Not verified: exact successor's complete source CI/artifact, comprehensive contrast and subjective prototype/design review, physical phone/desktop/HDMI/AT/audio/offline/media evaluation, final owner measured acceptance, or a new hosted release. No publication, deployment, rollback, merge, production, external services or later phase authorization.

## Next safe action

Review the corrected candidate and evidence; reconcile its existing automatic push/PR CI runs and exact counts/evidence/artifacts, without redundant testing. Resolve demonstrated issues within authorized scope without weakening coverage; stop for material uncertainty or density/design decisions. Retain current hosted TEST and rollback. Obtain separate owner publication authorization only after mandatory source gates and applicable measured acceptance obligations are reconciled.

Continuation prompt: “Reconcile the December 23 A1 focused correction candidate introduced with this checkpoint and its exact automatic push/PR CI. Verify all mandatory jobs, test counts and artifacts, preserve protected refs and hosted TEST, and resolve only demonstrated regressions within the authorized mobile overflow, light active-control contrast and Special-menu focus scope. Defer density and publication pending owner review; no deployment or A2/B/C/D.” 

