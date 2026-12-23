# OMJN Phase 4B.1 — certified development checkpoint

Date: December 18, 2026 (Central time); GitHub completion timestamps below use UTC.
Status: **CI-certified review candidate; not deployed; hosted/hardware and final visual acceptance remain open.**

## Authority and scope

- Approved governing procedure: Website Coding and Projects Operating Manual v1.0 (December 18, 2026).
- Development repository `Broskii09/OMJN`; review branch `omjn-phase3-state-reliability`; application directory `OMJN/TEST/`.
- Exact certified commit `6a6d60830f68df242c5fcadb0acb178aabeb9058`; parent `0a777df8ca385ee801105887c54fdeb7b3e5569e`.
- Draft PR #2 remains open, unmerged; base `6b67843ea7ffb250d86ab0170ccd0239973eab26`; synthetic PR merge `e8837718dca128e991e99c26701767828b78134a` has identical source tree `cd816862710345735e43632a970e577b4fa98cf7` to the push candidate.
- Previous authorized correction was limited to `OMJN/TEST/tests/omjn-smoke.spec.js` (blob `17f9d91f78da2011a87d5930334398b43e69e399`), isolating Apple Music/Spotify embeds in two affected local audio/hotkey tests and collecting test-only activation evidence. No application logic, test assertions, test count or timeout changes. This closeout performed no repository writes, reruns, deployment, settings or subsequent implementation.

## Certification evidence

Both runs are terminal success, attempt 1. Every job log independently confirms 151 Playwright passes + 12 release-tool passes = 163. Push run completed 2026-12-19 01:15:14 UTC, PR run 01:19:44 UTC.

| Gate | Push run 50421310007 | PR run 50421316681 |
|---|---|---|
| Standard Chromium | 155572038672 — pass | 155572060783 — pass |
| Extended Chromium | 155572039109 — pass | 155572060719 — pass |
| Extended Firefox | 155572038894 — pass | 155572060208 — pass |
| Extended WebKit | 155572039090 — pass | 155572060522 — pass |

Run URLs: https://github.com/Broskii09/OMJN/actions/runs/50421310007 and https://github.com/Broskii09/OMJN/actions/runs/50421316681

All eight checkout identities were checked in logs. All six extended jobs used 600 Viewer sponsor cycles and 600 Soundboard playback cycles each, totaling 3,600 + 3,600 = 7,200 extended cycles. Both named endurance tests passed in every job. Both native WebKit persistent IndexedDB Blob round-trip, reload and second-page probes passed. Ephemeral/private-session Blob storage remains unsupported as documented; no storage shim. Both standard jobs passed packaged TEST and combined-site rehearsal.

All six extended ZIPs were checked against GitHub artifact SHA-256 values and ZIP CRCs. Embedded report data was decoded as data without executing report JavaScript. All six reports show 151 expected passes, zero unexpected, flaky or skipped tests, and 151 successful first-attempt result records. Both previously failing local audio/hotkey tests passed across both Firefox runs. All 24 activation attachments (four per extended job) show trusted active-user clicks, Settings opened, overlay aria-hidden true and display none. Chromium and WebKit record native resume settlement to running; observed resume-call-to-resolution intervals 33–46 ms (Chromium) and 17–29 ms (WebKit). These are attachment observations, not independent latency measurements. Firefox reports `resume-probe-unavailable` in all eight attachments; native resume timings/state are not directly recorded. Original intermittent activation cause remains unproven. No further correction or rerun justified by present results.

| Extended report | Artifact ID | SHA-256 |
|---|---|---|
| Push Chromium | 17281737945 | a0fb216fb98c3f6eedd4df0328b3d904fa8bd2c6dcff9073f616129c0cc1a15d |
| PR Chromium | 17281104473 | 18a809787bc8dc757dd4689beb8324cb3afef992bd97578aaafe4695c89881e6 |
| Push Firefox | 17282263427 | d082b339270bb739e59c6c8e1b33fd69ddc4fd33e4d6b91096db1f17d2b420b6 |
| PR Firefox | 17281924955 | 9c36a8e1ba6aaccb44e8761c4481b7ac8e56ee3ddcba7e6eef9570fb039a999f |
| Push WebKit | 17282726953 | 3f82e34de11e4dda8239f61ce6c3016ba405eef9e68a4fd5d8cef7c131158d72 |
| PR WebKit | 17283770248 | fddd07b6b53e1263c96f6c4644652548b3d00e45ab35e7772fe86fe137423f4a |

## Release artifact and protected environments

- Source TEST release artifact `17282280809` from push `50421310007`, local copy `OMJN_Phase4B1_Candidate_6a6d608.zip`, 4,569,297 bytes, SHA-256 `4194763e45f90a970fc3365febfb16e697d5e5891ad63313e762e12b4d264648`.
- GitHub expiry 2027-01-18 00:58:32 UTC. Retain downloaded ZIP externally before expiry. 24 unique packaged files; all 23 manifest-listed entries verified byte lengths and SHA-256, exact source commit and TEST environment. Manifest SHA-256 `fe5a641090392f59c11328f5f122931bd1f142182b74f6d9b45658bb74ffe0da`; runtime SHA-256 `46a1d3165396206bb8bc2a69bc04bfea6ee515d9cfc318dca7aae154792d4620`. Compared preceding artifact: 21 byte-identical files, release-manifest.json/site-version.json metadata changes, shared.js only generated source-commit stamp replacement. No packaged logic changes.
- Combined review preview artifact `17281838810` (not publishing artifact).
- Protected `Broskii09/OMJN` main `b9d5d66e47f88a30617292b8aaa05b288fddcfed`, develop `6b67843ea7ffb250d86ab0170ccd0239973eab26`.
- Hosting `Broskii09/OpenMicAndJamNight` test-site `5e3e74ae497075eb6e2b15c8692530c275910ce7`, source Phase 3F `208c6fbc73fe2d5e4ae54469a55a9608f3f82fa5`, certified 159-test runs `50395866807`, `50395876400`, namespace `openmicandjamnight-test`. Hosted provenance reread; current endpoint behavior not newly verified.
- Recovery branches: candidate-phase3e-29ce0f7 `5655a143df8267e88acc44b2ae23bc2f9cff8f73`; candidate-phase3f-208c6fb `5e3e74ae497075eb6e2b15c8692530c275910ce7`; superseded candidate-phase4b1-46383b7 `e4c84cbb1c6465e5bc5cb354689c8d2b301cb5a6`. All references rechecked unchanged.

## Design authority and handoff files

Retain the original `OMJN_New_Chat_Handoff_2026-12-18.zip`, `OMJN_Phase4A_Interactive_Prototype_v1.3.html`, `OMJN_Phase4A_Workflow_Review_Package_v1.3r1.zip`, `OMJN_Phase4B1_Source_Reconciliation_and_Diagnostic_Proposal_2026-12-18.md`, this checkpoint and the exact candidate ZIP. The original handoff includes approved manual, source register, recovered design specification and workflow review, baseline audit and recovery supplement. The workflow review package contains exact recovered `OMJN_Phase4A_Design_Specification_v1.3.md`, `OMJN_Phase4A_Workflow_Prototype_v1.3r1.html`, `OMJN_Phase4A_Workflow_Review_v1.3r1.md`, review board, screenshots and historical simulated verification. The written specification is binding; prototypes are visual/interaction references, not application runtime. Retain all 47 preferences, 13 decisions, six technical policies, 15 visual decisions, ESC keycap requirement and 78 acceptance criteria by exact source references. Original transcripts/later approvals remain unverified; no final design freeze implied. This checkpoint supersedes older pending certification status, not the specifications or operating manual.

## Critical feature regression check

- Verified unchanged: all protected references, hosted provenance, application logic in compared source artifacts, existing baseline and tested runtime behavior under the eight successful jobs.
- Affected intentionally: none in this read-only closeout; downloaded and verified evidence; saved local checkpoint.
- Not verified: original intermittent Firefox root cause, direct Firefox resume observations, ephemeral WebKit Blob persistence, real physical workstation/audio hardware, hosted Phase 4B.1 operation, full final visual acceptance and native branch protection enforcement.

## Next action (not authorized by this checkpoint)

Read-only planning for a separately authorized hosted TEST publication of the exact certified candidate. Confirm intended hosting adaptations, storage isolation, preservation of Phase 3F/3E recovery, exact staged diff, manifest/fingerprints, publication gate and hosted smoke/rollback plan. No code, repository, CI, hosting or settings changes without explicit approval. No merge, production promotion or Phase 4B.2 implementation. Do not repeat completed Phase 4A discovery or rerun already-passed certification merely to obtain fresh results.
