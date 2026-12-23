# OMJN — A1 Prototype Convergence checkpoint
December 21, 2026 (US Central) | Source refinement committed; mandatory CI in progress; no new deployment.

## Authority and source
Owner explicitly authorized one consolidated refinement increment under OMJN_A1_Refinement_Plan_2026-12-21.md. Retain installed Operating Manual v1.0, OMJN Addendum v1.0, Source Register, original v1.3 Design Specification + prototypes v1.3/v1.3r1, v1.1 approved evidence amendment, continuation package, and accepted 49 screenshot/geometry pairs plus limited BL04. Exact later v1.2 and bounded hosted release amendment texts not recovered; no reliance on an unverified exception. Original authorization and current explicit scope govern; do not reopen superseded baseline capture cadence.

Development: Broskii09/OMJN, omjn-phase3-state-reliability, OMJN/TEST/. Base exact f6c9c97eae0baa134c70cf063917379179506654, tree 90eaebe142533cf22b7bb531c211b6012b3ca056. Existing push 50712417975 and PR 50712422333: eight completed successful jobs; baseline standard push and native WebKit logs re-read (185 browser tests each; standard 12 release tests; native WebKit duration 28.2 minutes). No baseline reruns.

New review candidate: **13fd1836dc05beaa0f2899d417190c29c47d44b7**; tree **553c8429217b6bde1c5fe756b756a4984ec5651c**. Parent exact f6c9c97e; one non-force ref update with expected parent, readback verified. Synthetic PR #2 merge-test commit 5d57a7e59d7b3ea7410ac4cea990b6ac0b7949f1, parents 6b67843ea7ffb250d86ab0170ccd0239973eab26 and new candidate, identical tree. Actual checkout still needs confirmation in completed CI logs. Current candidate links: https://github.com/Broskii09/OMJN/commit/13fd1836dc05beaa0f2899d417190c29c47d44b7.

Exact six-file changed blob inventory under OMJN/TEST/:
- operator.js: 5cdefe7fce0a25d1f10a5c691ed89f310d8bf47c
- operator.html: 4762ee9c00e3beff677fcbc0c1235505f068cf75
- app.css: ca549573372492de0eaaafd8fc842f92fef53721
- tests/omjn-queue-state.spec.js: 17906f0481d1e88ad2f57c7945929e2f8b100a43
- tests/omjn-a1-workspace.spec.js: e9f7f6cfe45848aacf65987beaab60d9065b4abd
- PHASE4A_A1_PROTOTYPE_CONVERGENCE.md: 15614acdce21de492d8a48241c0d5574a3c84b95

All other source tree blobs, including workflow 381e85f8a734c30b55f1bea009eccbd0b6e05e11, unchanged. Exact tree compared to parent. Source-only design decisions: independent equal-sided grid at >=1040 CSS px; safe stacked controls at narrower widths; flat queue visual grouping, all native action buttons visible, responsive horizontal Settings, neutral optional workspace palette. Add Performer All Star Jam retains the edited item's ID (media/draft/history) and creates the replacement numbered blank after it in the same canonical transaction, using preceding active paper anchor without changing general sorting or explicit special insertion. Tests add first/repeated/last placement, no duplicate IDs, normal fill, cancellation, failed-save retry, undo/redo, Viewer ordering, strengthened real density and idle visibility checks, centered timer geometry and 1920x1080 evidence. No native results claimed until CI. Syntax checked four app JS and two test JS files; HTML ID multiset of 337 preserved. Local release-tool tests 12/12 passed with no skips; local Chromium launch failed, so no local runtime screenshots/test passes.

## Candidate CI — last read
Both exact source-associated runs attempt 1, in progress. All below jobs in progress; no terminal candidate result or artifact claimed. Expected 187 browser tests (185 previous + two new tests) and 12 release-tool checks per job, subject to actual discovery/log readback. Existing extended CI uses 600 Viewer + 600 Soundboard cycles per extended job. No workflow changes or reruns dispatched manually.

| Suite | Push 50974424355 | PR 50974433539 |
| --- | --- | --- |
| Standard TEST | 157367389973 | 157367420703 |
| Chromium | 157367390298 | 157367420079 |
| Firefox | 157367390471 | 157367420435 |
| WebKit | 157367390265 | 157367420579 |

Run links: https://github.com/Broskii09/OMJN/actions/runs/50974424355 and https://github.com/Broskii09/OMJN/actions/runs/50974433539. PR synthetic ref tree matched source; verify exact actual CI checkout and artifact bytes/logs when obtainable. In-progress standard log endpoint returned BlobNotFound; don't infer pass or failure.

## Protected references — post-write readback unchanged
Development main b9d5d66e47f88a30617292b8aaa05b288fddcfed; develop 6b67843ea7ffb250d86ab0170ccd0239973eab26; omjn-phase1-stabilization 64442bafce4935fcc83975ce32c8a5b79e710eac; omjn-phase2-deployment 81c235c1678a2e8c47e8e41edf725b0b38a68dfe; omjn-phase2c-native-ci b4e35597addecf98ff71184a5333b76a6a85ba5c.
Hosted Broskii09/OpenMicAndJamNight: main 81f5cc119b31bfb9d5677ebd6812ce6caa659a4c; test-site ec6fa81d8fba27d92d04fffb0b2f44e9cef3ef38; candidate-phase4b1-6a6d608 c3c56e9a2efa67973799e2392daed25fa155e051; capture-phase4a5-6a6d608 f06183d9e0bdf394d0502b0a087832637ec8b037; preview-validation e6f49515f9bf1600471c673042de7e80f3b5b3ff; candidate-phase3e-29ce0f7 5655a143df8267e88acc44b2ae23bc2f9cff8f73; candidate-phase3f-208c6fb 5e3e74ae497075eb6e2b15c8692530c275910ce7; rollback-phase3b-09a1e218 09a1e21813ec46a5b3399ca328e7c30c86621a03; candidate-phase4b1-46383b7 e4c84cbb1c6465e5bc5cb354689c8d2b301cb5a6.
Historical Phase4B.1 certified: 6a6d60830f68df242c5fcadb0acb178aabeb9058. Current hosted A1 manual TEST remains f6c9c97 source / exact source artifact 17400859096 / Pages 50851696237 / isolated namespace openmicandjamnight-test. No current live behavior reverified. No merge, deployment, CI YAML, production, remote services or A2/B/C/D implementation.

## Remaining gates / next safe action
Read-only reconcile candidate head, push and PR logs/jobs (all eight), actual new test discovery count, artifacts, source and synthetic merge checkout, final both-theme geometry evidence, and applicable original acceptance obligations. Diagnose actual failing tests if present and resolve surgically within existing consolidated owner scope; avoid duplicate successful baseline jobs or speculative revisions. If all mandatory technical gates pass, present exact measured acceptance evidence and separate hosted TEST approval decision; remaining owner manual, physical, local, integrated and deferred acceptance checks are not passed or waived. No publication without separate approval.

Copyable continuation:
Verify OMJN A1 prototype convergence candidate 13fd1836dc05beaa0f2899d417190c29c47d44b7, tree 553c8429217b6bde1c5fe756b756a4984ec5651c, push 50974424355 and PR 50974433539. Reconcile all eight jobs and actual tests (expected 187 native browser + 12 release checks), exact checkout, special placement tests, density/transport/action and mixed-state geometry, required safety/compatibility/endurance gates and artifacts. Diagnose and resolve any real failures within the existing Dec 21 consolidated A1 refinement authorization; preserve every approved feature, test assertion, protected ref and prior hosted TEST release. No redundant unchanged-baseline tests, workflow edits, A2/B/C/D, merge, publication, deployment or production. Once eligible, present measured acceptance and a separately authorized hosted TEST review.
