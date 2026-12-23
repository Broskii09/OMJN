# OMJN — A1 Prototype Convergence technical verification checkpoint
December 22, 2026 (US Central) | All eight candidate CI jobs passed; no corrective edit, rerun, staging or deployment.

## Authority and disposition
Owner requested verification of the exact December 21 consolidated A1 refinement candidate, both CI runs, all eight jobs, exact counts, candidate evidence and artifact bytes; resolve actual demonstrated failures only. No failed mandatory automated check was demonstrated. No new repository, workflow, CI, hosted, production, A2/B/C/D or external-service transaction was executed. Source CI and retained artifact verification are complete for this exact candidate. This is not final G-A1V owner measured design acceptance, authority to stage/publish, physical acceptance, production certification, or a waiver of any deferred evidence. Preserve original requirements, history, all prior accepted 49 pairs plus limited BL04, and all recovery release identities. Use installed manuals, original v1.3 spec/prototypes v1.3 and v1.3r1, the approved v1.1 amendment, and owner-approved December 21 refinement plan. Read the actual plan from Library (private OMJN project file identifier omitted) and original v1.1 approved amendment from package again. Prior context corroborates v1.2 and bounded hosted release amendment, but exact texts remain unavailable after source/title reconciliation; do not apply an uncertain exception or infer permission. Preserve their actual authorized sequencing when recovered.

## Exact candidate / checkout
- Broskii09/OMJN, omjn-phase3-state-reliability, OMJN/TEST/; head 13fd1836dc05beaa0f2899d417190c29c47d44b7, tree 553c8429217b6bde1c5fe756b756a4984ec5651c, parent f6c9c97eae0baa134c70cf063917379179506654.
- Push actual checked-out source: 13fd1836dc05beaa0f2899d417190c29c47d44b7. Actual PR #2 merge-test commit: 5d57a7e59d7b3ea7410ac4cea990b6ac0b7949f1, parents 6b67843ea7ffb250d86ab0170ccd0239973eab26 and source head, identical candidate tree. It is a synthetic test commit, not an authorized branch merge.
- Exact six changed blobs (scratch bytes hashed against candidate identity):
- operator.js: 5cdefe7fce0a25d1f10a5c691ed89f310d8bf47c
- operator.html: 4762ee9c00e3beff677fcbc0c1235505f068cf75
- app.css: ca549573372492de0eaaafd8fc842f92fef53721
- tests/omjn-queue-state.spec.js: 17906f0481d1e88ad2f57c7945929e2f8b100a43
- tests/omjn-a1-workspace.spec.js: e9f7f6cfe45848aacf65987beaab60d9065b4abd
- PHASE4A_A1_PROTOTYPE_CONVERGENCE.md: 15614acdce21de492d8a48241c0d5574a3c84b95
All other tree files including workflow blob 381e85f8a734c30b55f1bea009eccbd0b6e05e11 remain unchanged from parent as established in previous increment. No current source edits or weakening of test assertions. Release shared.js carries the expected generated source stamp; no source shared.js change.
Candidate: https://github.com/Broskii09/OMJN/commit/13fd1836dc05beaa0f2899d417190c29c47d44b7

## Verified terminal CI results
Both exact-source push and PR runs finished success, attempt 1. All eight job logs reviewed, all 187 browser tests discovered and passed in each job; each job also passed 12 release-tool tests, none skipped/failed. Each job 199 checks; push 796/796, PR 796/796, 1,592/1,592 executions (187+12 distinct test cases, not 1,592 unique tests). Old 185+12 baseline kept; two additional native queue tests, strengthened workspace geometry tests. All six extended reports also independently show 187 total, 187 expected, 0 unexpected/flaky/skipped, ok true.

| Suite | Push 50974424355 job | PR 50974433539 job | Per job (browser + release) |
|---|---|---|---|
| Standard TEST | 157367389973 pass | 157367420703 pass | 187+12 |
| Chromium | 157367390298 pass | 157367420079 pass | 187+12 |
| Firefox | 157367390471 pass | 157367420435 pass | 187+12 |
| WebKit | 157367390265 pass | 157367420579 pass | 187+12 |

https://github.com/Broskii09/OMJN/actions/runs/50974424355
https://github.com/Broskii09/OMJN/actions/runs/50974433539

Standard push/PR browser suites 6.3m/8.5m, extended Chromium 11.0m/10.8m, Firefox 14.5m/13.7m, WebKit 21.8m/27.7m. Native persistent WebKit Blob-storage preflight succeeded. Six extended jobs each set OMJN_AUDIO_SOAK_CYCLES=600 and OMJN_VIEWER_SOAK_CYCLES=600; both exact loop-count/resource-release tests passed in all six (7,200 combined cycles, excluding standard short-cycle samples). Real cached Web Audio node start/end/disconnect and Viewer object URL release assertions retained; no redundant rerun.

## Artifact verification and provenance
Downloaded all eight archives from Actions, checked actual size and SHA-256 against metadata, ZIP CRC integrity. All artifact metadata associated with exact candidate source and not expired at verification. Six compatibility archives' embedded Playwright report ZIPs opened, detailed per-test JSON attachment bodies parsed, 54 referenced PNG and 94 JSON attachments per report (324 screenshots and 564 JSON attachments total across six reports, not independent visual approvals). Selected screenshots visually inspected; not every screenshot individually viewed. Historical evidence remains intact.
| Artifact | ID | Bytes | SHA-256 |
|---|---:|---:|---|
| Source TEST release | 17512338122 | 4591111 | 37750086c6c717460a00775a3c8ca2d0e913eed6e3fa7a7bbd3f454a0f883a77 |
| Review-only native site preview | 17512591419 | 11072881 | 49e1d13530c763c569c8eed5cbed70c2aef78f9bf0a1f2bcdede569f8ab46e45 |
| Push Chromium | 17511504126 | 8206936 | 11925e69ff2aaa1fc2c21686eb4621735bd9228af7a5d11b2f1a5faa8bb5c6c0 |
| Push Firefox | 17511794549 | 9364538 | fecfc8fe41c4c5ce88c341caedfeb351a11e7c15e98f2d74175baa38dd5dd2f6 |
| Push WebKit | 17513497334 | 8856599 | 786c46c24b3c257574094eb818a3b063a8a5501e614856c48123fc1164f73740 |
| PR Chromium | 17513305254 | 8239629 | 4b9890148d36d4ba4be8d84af3a60b18702a998910f4e2a00f8fbf36da85abce |
| PR Firefox | 17512788592 | 9385476 | 6a82b7f013ec93126909c7d085c329e146558f84d56bdfcb1a2d99c10981405b |
| PR WebKit | 17513951111 | 8969241 | 0bd6def5f03292a5a333d7eef087ba942a51ee426b31aa1bead4484492911926 |

Independent local read-only release.cjs verify passed:
- Source commit 13fd1836dc05beaa0f2899d417190c29c47d44b7; version 13fd1836dc05beaa0f2899d417190c29c47d44b7-f2c02b391865bc4a-test.
- TEST release archive 17512338122 contains 24 files; runtime SHA-256 f2c02b391865bc4aff7c61d7f154e574e1e11209832fd232de4701fa9f6fef1d; manifest SHA-256 d63b9377d8e5bf0e262edd23bed6493e486cf6af802d61b4b9bdef3d7d969d7d. Manifest file set, hashes, local references, source stamp, version/environment, runtime fingerprint all verified. Available local non-generated textual source files matched bundle except expected stamped shared.js (11 matched after matching stamp); binary assets not present in scratch were validated by the release manifest and CI build rather than manually compared to original Git blobs.
- Preview 17512591419: all 49 assembly-report file entries independently validated by byte count and SHA-256, all 24 TEST payload files exactly equal release bundle. Report purpose review-only-not-approved-for-publishing, production source b9d5d66e47f88a30617292b8aaa05b288fddcfed, 25 production files. Site digest recorded b3c861d341767ca0bc004c6dc40dbe96190ffe2b5170d9163d30253bd7811d90; no hosted rehearsal/promotion performed this turn. CI checked native assembly/smoke in standard run.
- Review artifact IDs (not a release transaction): preserve use of exact source artifact, not an arbitrary rebuild. Artifacts have finite retention; use current availability/provenance on subsequent authorization.

## Candidate-specific evidence
All Star Jam native Add Performer uses selected blank's visual position before preserved numbered blank; first/repeated/last positions, stable history and ordinary fill, cancellation, failed-save retry, undo/redo, duplicate ID/Viewer next ordering checks passed. Existing explicit Before/After, live guard, existing first-three Go Live, House Band/ads and special-slot tests remain passed, within assertions. No speculative reorder patch.

Actual ordinary and blank row heights in CSS px, identical measured fixture, both push/PR equal within each engine:
| Engine | Ordinary compact / normal / spacious | Blank compact / normal / spacious |
|---|---|---|
| Chromium | 74.172 / 80.172 / 102 | 46 / 52 / 64 |
| Firefox | 75 / 81 / 102 | 46 / 52 / 64 |
| WebKit | 74.172 / 80.172 / 92.172 | 44 / 50 / 62 |
All density deltas exceed 4 px; ordinary actual heights exceed original nominal CSS targets because of content/action stacks, not a claim of pixel-identical prototype. Idle action computed opacity 1 and visibility visible, hover height stability within 1px, control geometry/label clipping assertions, blank special width and mixed-state geometry passed. Screenshot review shows clear row actions and visible density capacity change, desktop independent elapsed/remaining card and right transport, six horizontal settings tabs in neutral light theme. Desktop card center error 0 CSS px in all six reports for each dark/light 1440x900, 1920x1080, 1536x322 fixture (36 observations, threshold <=1 px). Split 960x1080 and responsive phone/shallow tests, Settings tabs, native pointer/keyboard/coarse touch, saved workspace presentation-only, ownership, notices and narrow no-overflow test assertions passed. Relative measurements support improvement; exact design taste remains owner's judgment. Formal full-state contrast/assistive technology, actual physical devices and all human visual/pixel references not newly validated. Automated splash-state captures are not full live physical/manual acceptance. No later phase Viewer composition or Soundboard redesign.

## Protected references — fresh readback unchanged
Development main b9d5d66e47f88a30617292b8aaa05b288fddcfed; develop 6b67843ea7ffb250d86ab0170ccd0239973eab26; omjn-phase1-stabilization 64442bafce4935fcc83975ce32c8a5b79e710eac; omjn-phase2-deployment 81c235c1678a2e8c47e8e41edf725b0b38a68dfe; omjn-phase2c-native-ci b4e35597addecf98ff71184a5333b76a6a85ba5c.
Hosted Broskii09/OpenMicAndJamNight: main 81f5cc119b31bfb9d5677ebd6812ce6caa659a4c; test-site ec6fa81d8fba27d92d04fffb0b2f44e9cef3ef38; candidate-phase4b1-6a6d608 c3c56e9a2efa67973799e2392daed25fa155e051; capture-phase4a5-6a6d608 f06183d9e0bdf394d0502b0a087832637ec8b037; preview-validation e6f49515f9bf1600471c673042de7e80f3b5b3ff; candidate-phase3e-29ce0f7 5655a143df8267e88acc44b2ae23bc2f9cff8f73; candidate-phase3f-208c6fb 5e3e74ae497075eb6e2b15c8692530c275910ce7; rollback-phase3b-09a1e218 09a1e21813ec46a5b3399ca328e7c30c86621a03; candidate-phase4b1-46383b7 e4c84cbb1c6465e5bc5cb354689c8d2b301cb5a6.
Historical Phase4B.1 certified: 6a6d60830f68df242c5fcadb0acb178aabeb9058. Current hosted A1 manual TEST remains f6c9c97 source / exact source artifact 17400859096 / Pages 50851696237 / isolated namespace openmicandjamnight-test. No current live behavior reverified. No merge, deployment, CI YAML, production, remote services or A2/B/C/D implementation.

## Critical feature regression check
- Verified unchanged: exact source candidate and preserved refs above; all 185 prior browser cases and 12 release tools still included and passing, old and new tests cover queue, timer/warnings/guards, ownership/recovery, history, synchronization, media, settings, storage/cache/audio and Viewer's existing rendering; scoped source and artifact identities verified. Automated assertions support preservation within their coverage, not blanket real-world assurance.
- Affected intentionally by previous candidate: All Star Jam positioning, Operator queue density and action presentation, centered timer/transport, Settings presentation, optional shared light palette. This verification turn made no app edits, no corrections and no reruns; only checkpoint and scratch evidence readback.
- Not verified: formal full-state visual/contrast and full accessibility acceptance; owner final measured/physical/manual checks, Mac/Windows/TV, local integrated TEST and hosted live smoke on refined candidate, provider behavior outside test fixtures; exact v1.2 and bounded hosted release amendment wording. No unverified exception used. Previous hosted release is unchanged, not newly live-smoke-tested. All technical CI checks passed; G-A1V owner measured acceptance and deferred evidence disposition are outstanding, G-STAGE/G-TEST separately authorized only after requirements reconciled. No need to repeat green CI on unchanged exact commit.

## Recommended next action / handoff
Present candidate-specific measured acceptance and read-only release preparation. Resolve exact governing amendment wording and any remaining candidate-specific evidence prerequisites without reopening accepted historic captures. Obtain explicit narrow owner authorization for hosted TEST review of exact artifact 17512338122, preserving old hosted TEST, isolated namespace, protected refs, manifest adaptation, rollback, and live smoke; no publishing or deployment until separately approved. Human/physical acceptance not waived. A2/B/C/D and production remain out of scope.

Suggested continuation prompt:
Use the December 22 OMJN A1 Prototype Convergence technical verification checkpoint. Preserve exact head 13fd1836dc05beaa0f2899d417190c29c47d44b7, tree 553c8429217b6bde1c5fe756b756a4984ec5651c, successful push 50974424355 and PR 50974433539, all 1,592 automated executions and 7,200 extended endurance cycles, verified source release artifact 17512338122 (manifest d63b9377d8e5bf0e262edd23bed6493e486cf6af802d61b4b9bdef3d7d969d7d). Reconcile remaining measured acceptance and exact later approved evidence/release amendments, then prepare a read-only isolated hosted TEST release/rollback and human review proposal. Reuse current successful CI and artifact evidence; no unnecessary code or test changes, no staging, publishing, deployment, production or later phase implementation.
