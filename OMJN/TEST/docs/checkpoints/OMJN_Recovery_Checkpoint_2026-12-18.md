# OMJN — Phase 4B.1 recovery checkpoint

**Observed:** December 18, 2026, approximately 5:34 p.m. America/Chicago (23:34 UTC).
**Purpose:** Recover the interrupted “Verify Review Branch” conversation from current GitHub evidence. This is a dated checkpoint, not a declaration that CI has finished or a grant of publishing authority. Refresh all live status before resuming.

## Scope and actions in this recovery

Read-only GitHub inspection of branch refs, commit details, PR metadata, certification job status, a completed standard-job log, the failed Firefox report/trace, hosted release provenance, and the documented Pages deployment job. No application code was edited. No commits, merges, CI reruns, cancellations, deployments, branch changes, or project-settings updates were made. Only local recovery documents and a downloaded evidence archive were created.

## Authoritative source and environment separation

| Role | Repository / branch or location | Verified identity |
|---|---|---|
| Current development source | Broskii09/OMJN — omjn-phase3-state-reliability — OMJN/TEST/ | 0a777df8ca385ee801105887c54fdeb7b3e5569e |
| Review PR | Broskii09/OMJN #2 | Open, draft, not merged; target develop |
| Development base | Broskii09/OMJN — develop | 6b67843ea7ffb250d86ab0170ccd0239973eab26 |
| Protected production-source baseline | Broskii09/OMJN — main | b9d5d66e47f88a30617292b8aaa05b288fddcfed |
| Hosted TEST release branch | Broskii09/OpenMicAndJamNight — test-site | 5e3e74ae497075eb6e2b15c8692530c275910ce7 |
| Phase 3F retained candidate | Broskii09/OpenMicAndJamNight — candidate-phase3f-208c6fb | 5e3e74ae497075eb6e2b15c8692530c275910ce7 |
| Phase 3E recovery candidate | Broskii09/OpenMicAndJamNight — candidate-phase3e-29ce0f7 | 5655a143df8267e88acc44b2ae23bc2f9cff8f73 |
| Superseded Phase 4B.1 candidate: reference only | Broskii09/OpenMicAndJamNight — candidate-phase4b1-46383b7 | e4c84cbb1c6465e5bc5cb354689c8d2b301cb5a6 |

Do not mix these builds. The older Phase 4B.1 hosted candidate does not contain the current correction and must not be promoted as though it does. No production/root update is authorized by this checkpoint. Preserve the original website and unrelated projects.

## Last saved correction

Commit `0a777df8ca385ee801105887c54fdeb7b3e5569e`, parent `46383b7d6ec397d067f58fdfb84ec9b172b23f24`, was committed at 2026-12-18 23:14:26 UTC with message:

> fix: bound explicit native lock handoff retries and isolate video test teardown

The checked-in `OMJN/TEST/PHASE4B_WORKSPACE_FOUNDATION.md` and commit diff record:

- Explicit “Take control” retries nonqueued native `ifAvailable` lock requests at 100 ms intervals within a two-second monotonic window; no lock stealing. Startup/BFCache behavior remains single-attempt, and release/pagehide cancels the pending retry.
- A new native-lock regression checks refusal to steal, bounded return to standby, and actual handoff during an explicit request.
- The VP8 archive test closes pages before its persistent WebKit context. Its WebKit overall timeout is 60 seconds, while retaining the ten-second playback deadline and media/state assertions.
- No audio-activation runtime correction was claimed; the previous Firefox activation timeout remained of unconfirmed cause.

The branch ref was re-read during this recovery and still pointed to this commit. The screenshot's later tool messages do not prove additional changes were committed. Uncommitted working files from the interrupted chat were not recovered.

## Certification — last observed state, attempt 1

| Job | Push run 50408570656 | PR run 50408577423 |
|---|---|---|
| Standard TEST suite | Success — job 155529065898 | Success — job 155529087572 |
| Extended Chromium | Success — job 155529066264 | Success — job 155529087276 |
| Extended Firefox | FAILURE — job 155529066162 | Success — job 155529087784 |
| Extended WebKit | In progress — job 155529066504 | In progress — job 155529087821 |

Both runs reference source head `0a777df8ca385ee801105887c54fdeb7b3e5569e`. Reconcile the PR job's actual checkout separately if comparing runtime traces: PR workflows may test a merge checkout rather than the push checkout.

The completed standard push-job log explicitly reported **151 Playwright passed**, **12 release-tool passed**, no skipped release-tool tests, and successful candidate build/verification plus local release/site-layout smoke checks. This verifies that job, not full cross-browser certification. The complete baseline is 163 tests, not 163 Playwright tests. Extended jobs use the configured 600 Viewer and 600 Soundboard endurance cycles.

Do not rerun, cancel, or duplicate the pending WebKit jobs merely to obtain a cleaner report. First read their current status and exact attempt. Preserve failed-attempt evidence and diagnose before choosing any rerun.

## Confirmed Firefox failure evidence

Artifact `17277211500` (`omjn-compatibility-firefox-50408570656`) was downloaded. Its SHA-256 matched GitHub's metadata:

`98adac6e27d5ac63de46261735131b5fb48d8480457c62fe8d3d19a0c956692c`

The Playwright HTML report's embedded JSON was decoded without running the report's JavaScript. It reported:

- Total Playwright tests: 151.
- Expected outcomes: 150; unexpected: 1; flaky: 0; skipped: 0.
- Failed test: `intentional layering has a bounded active-source count and Stop All releases every node`.
- Test location: `OMJN/TEST/tests/omjn-smoke.spec.js:2230:3`.
- Actual failing step: `openSoundboardSettings`, `OMJN/TEST/tests/omjn-test-helpers.js:110`, called from the test at line 2235.
- Assertion: after clicking `#sbEnableBtn`, `expect(page.locator("#sbEnable")).toBeHidden({timeout:15000})` failed; the Enable Audio dialog remained visible.

This is a failure during audio activation/settings setup, before the test's later layering and Stop All checks. It does **not** establish that the Stop All implementation is defective. The trace contains an AudioContext/user-gesture warning; that warning alone does not prove why the later explicit click failed. Firefox passed in the PR job, which warrants comparing execution evidence, not declaring the failure harmless.

No root cause has yet been established. Do not hide/remove the overlay, disable real audio, remove assertions, or indiscriminately increase timeouts to make CI green. Determine whether the fault is application initialization/event handling, the test harness, browser activation, or runner/backend readiness using trace evidence.

## Saved artifacts, not deployment approval

The completed standard push job uploaded:

- TEST release artifact `17276072339`, name `omjn-test-release-0a777df8ca385ee801105887c54fdeb7b3e5569e`.
- Review-only combined preview artifact `17276461517`.

The build log recorded source `0a777df8ca385ee801105887c54fdeb7b3e5569e`, 24 TEST bundle files, runtime digest `8b3792c649a32db42d026b0cc89e81e2dca62c2f769bcbb93b356d4889098cf0`, and manifest digest `8dbb65d8aed5f1ff31042b61105e77ac6aeea34668efb6ff53d8cf92b22d74f2`.

These release artifacts were identified but their bytes were not independently downloaded/rehashed in this recovery. Their existence does not certify the failed/pending browsers or authorize publishing. A future code correction requires artifacts and certification for the new exact source commit; never attach old green results to new bytes.

## Hosted and recovery state

The hosted TEST branch remains on the Phase 3F candidate. Its `release-provenance.json` names development source `208c6fbc73fe2d5e4ae54469a55a9608f3f82fa5`, source certification runs `50395866807` and `50395876400`, dedicated namespace `openmicandjamnight-test`, and the Phase 3E rollback ref above. The checked-in Phase 4B foundation note records a 159-test certified Phase 3F baseline. The historical source certification jobs were not all reopened in this recovery.

Pages run `50400976550` in Broskii09/OpenMicAndJamNight reports successful build and deployment jobs. Direct hosted `TEST/site-version.json` and `TEST/operator.html` requests were not accessible through the browser tool. Therefore this recovery confirms repository/provenance/deployment-job evidence, **not** a fresh public endpoint byte comparison or interactive hosted smoke test.

## Design requirements and unresolved context

The checked-in foundation note references approved v1.3 and v1.3r1 material, 47 preferences, 13 design decisions, six technical policies, 15 visual decisions, and 78 acceptance criteria. The original full specification, approvals, and standalone prototype were **not reopened/recovered** during this session. Their exact attachment filenames and accessibility in a new chat are not established. These counts cannot replace their actual contents.

Before new design/layout work, locate and read those authoritative materials; do not reconstruct them from the project summary or this checkpoint. Retain the ESC-keycap requirement and the user's observation about Undo/Redo visibility/discoverability as unresolved design context, not permission to remove or redesign controls.

The foundation note explicitly leaves Phase 4B.2 layout/density/splitter/preset/full-workspace-persistence work open and gated on passing and publishing the preceding increment. Preserve existing Soundboard splitters and compact/sticky preferences. Do not begin Phase 4B.2 merely because Chromium passes.

## Next safe action

1. Refresh the review branch, PR, both certification runs and their latest attempts. Reconcile any newer commits before using this checkpoint.
2. Collect terminal results for the existing WebKit jobs when available. Inspect failures without automatic reruns or cancellation.
3. Investigate the confirmed Firefox audio-enable setup failure using the downloaded trace and the passing PR comparison. Separate evidence from hypotheses, and present the smallest justified patch plan before editing.
4. Only under implementation authorization, apply a surgical correction to `Broskii09/OMJN`, branch `omjn-phase3-state-reliability`, TEST source and directly relevant tests. Preserve real-audio/video behavior and all regression assertions.
5. Certify the exact corrected source across both complete workflows, then separately verify its release artifact. Publishing to the dedicated TEST repository is a distinct gate, not an action authorized by this recovery. No production publishing.

## Ready-to-paste continuation prompt

Continue OMJN Phase 4B.1 recovery using the attached checkpoint dated December 18, 2026. Start with read-only reconciliation of Broskii09/OMJN branch omjn-phase3-state-reliability, last verified at 0a777df8ca385ee801105887c54fdeb7b3e5569e, PR #2, and runs 50408570656 and 50408577423. Check current attempts before rerunning anything. The push Firefox job 155529066162 failed because the Enable Audio dialog remained visible after the click; its report showed 150/151 Playwright tests passed. The two WebKit jobs were still running at the checkpoint. Diagnose the Firefox setup failure and inspect any terminal WebKit failures. Present a focused root-cause assessment and minimal patch plan before editing. Do not weaken assertions, simulate away real audio/video, publish, merge, cancel existing jobs, or start Phase 4B.2. Keep the Phase 3F hosted TEST release and Phase 3E/3F recovery refs intact. Treat the superseded Phase 4B.1 candidate as reference-only. Recover the full approved design documents before new design work. End with a compact continuation checkpoint and the critical feature regression check.

## Evidence locators

Live references must be refreshed; fixed-commit file references are historical evidence.

- Review branch ref: `https://api.github.com/repos/Broskii09/OMJN/git/ref/heads/omjn-phase3-state-reliability`
- PR: `https://github.com/Broskii09/OMJN/pull/2`
- Last saved correction: `https://github.com/Broskii09/OMJN/commit/0a777df8ca385ee801105887c54fdeb7b3e5569e`
- Foundation record: `https://github.com/Broskii09/OMJN/blob/0a777df8ca385ee801105887c54fdeb7b3e5569e/OMJN/TEST/PHASE4B_WORKSPACE_FOUNDATION.md`
- Push workflow: `https://github.com/Broskii09/OMJN/actions/runs/50408570656`
- PR workflow: `https://github.com/Broskii09/OMJN/actions/runs/50408577423`
- Firefox failure artifact: `https://github.com/Broskii09/OMJN/actions/runs/50408570656/artifacts/17277211500`
- Hosted provenance: `https://github.com/Broskii09/OpenMicAndJamNight/blob/5e3e74ae497075eb6e2b15c8692530c275910ce7/release-provenance.json`
- Phase 3F Pages job: `https://github.com/Broskii09/OpenMicAndJamNight/actions/runs/50400976550`

## Critical feature regression check

**Verified unchanged by this recovery:** No repository or hosted-release mutations were performed. The observed hosted TEST and Phase 3E/3F recovery refs remain separate from the correction under review.

**Affected intentionally:** No application features. Recovery documentation/evidence was created locally only.

**Not verified:** Full cross-browser certification, root cause of the Firefox setup failure, terminal WebKit results, live endpoint byte equivalence, interactive hosted behavior, completeness of uncommitted interrupted-chat work, and the full approved design-document set.
