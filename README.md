# VXT Performance

## Optional AI coach pilot (development branch)

Athlete profile now includes a cloud-evidence preview and an optional AI review. The endpoint is disabled by default. Activating it requires a separately deployed Node backend, server-side model credentials, and an explicit pilot account allowlist; see `server/README.md`. Reviews send selected athlete data to OpenAI only after acknowledgment. Earlier local-only descriptions below describe the default app without this optional integration. Workout generation and saving are not implemented. Automated checks cover adapters, evidence references, account changes, and stale responses; live model/RLS and iPhone verification remain outstanding.

A responsive, local-first coach workspace for sprint testing and athlete progress. No build step, paid service, account, or API key is needed.

## Run

Download the repository ZIP and extract it. With Python 3 installed, run `python3 -m http.server 8000` from the extracted folder, then open http://localhost:8000. On Windows, use `py -m http.server 8000`. Keep the same browser and address to access saved data.

Alternatively open `index.html` directly; browser storage behavior for file URLs varies, so a local server is preferred. To make it accessible on a phone, host these static files over HTTPS. This repository has not automatically published a live app.

For GitHub Pages: in repository Settings → Pages, choose **Deploy from a branch**, then **main** and **/(root)**. When GitHub reports deployment complete, use its provided URL. Relative asset paths support this repository's trailing hyphen. No private athlete records are included in the repository.

## First session

1. Add an athlete from Overview (or load fictional demo data under Data & backup).
2. Choose the active athlete and log a dated result with a timing method.
3. See personal bests grouped by event and timing method, and event progress.
4. Calculate a 100m, 200m, or 400m estimate and explicitly save it to the athlete.
5. Later results for that event are compared against saved estimates. Comparisons use the earliest result on a later date, not same-day results.
6. Export a JSON backup regularly. Import validates the backup before replacing current records and requires an explicit checkbox.

## Data and limitations

Data is stored in localStorage under `vxt-performance-v1`. It is browser/device/origin specific, not encrypted by this app and not cloud-synced. Clearing browser data removes records. Storage failures are shown rather than reported as successful saves. Corrupt existing data is not silently overwritten. An exported backup contains athlete names, results, notes, and predictions; keep it private. Nothing is sent to a server by the application.

This is a usable MVP, not a multi-user service. Athlete login, access roles, cloud storage, automated imports are future work. There are no automatic conversions between hand, gates, video, and FAT timing.

## Predictor provenance

Formulas are inherited from `VXT_Predictor_App_v1_1.html` (Hemphill prototype), with input validation added. These are **unvalidated heuristics**, not published scientific models. Numerical confidence ratings and statistical-looking ranges were removed because no calibration dataset supports them. Long jump and training prescriptions are outside this sprint-focused starter.

- 100m: `30m acceleration + 7 × fly10 equivalent + 0.18 + max(0, fly10 equivalent − 1) × 0.9`. The selected flying distance is normalized to 10m. Fly speed is segment-average speed, not instantaneous top speed.
- 200m: `2 × 100m PB + profile offset`; optional 150m blends 65% of that result with 35% of `150m × 1.36`.
- 400m: use measured 200m or `100m × (profile factor + level adjustment)`, then multiply by the adjusted 400m factor. Optional 300m blends 60% of this with 40% of `300m + 100m × adjusted finish factor`.

All coefficients are visible in `model.js`. Age, wind, reaction time and timing-system differences are not modeled. The development level is a user-selected heuristic, not an age-specific validation. Predictions retain model version and inputs in backups.

## Development

- `index.html`, `styles.css`: accessible forms and responsive layout.
- `app.js`: athlete/result workflows, local storage, comparisons, backup/import.
- `model.js`: pure prediction and backup validation functions.
- `npm test`: Node's built-in tests; no dependencies or npm install needed.
- GitHub Actions runs tests on pushes and pull requests.

Before adding cloud storage, implement authentication and per-athlete authorization, migrations, server-side validation, and a deliberate data retention policy. Keep real athlete data out of public source files.

## Verification

Run `npm test` for formula, flying-distance normalization, input validation, and backup validation checks. JavaScript syntax is checked with `node --check app.js` and `node --check model.js`. Full visual and end-to-end browser verification remains outstanding.

## Record management (v0.2)

Use Edit in Result history to correct dates, times, events, methods, or notes. Cancel leaves the saved record unchanged. Roster Delete asks for confirmation and removes that athlete’s results and predictions too. Export a backup first if needed. Your selected athlete is remembered on this browser.

The predictor fills saved personal bests for the active athlete and selected timing method, displaying source dates. Flying distance uses only the matching Fly event, never a standing-start time. Missing results stay blank. Change the timing method or click Use saved bests to refill; manual changes remain editable. Changing athletes, events, or saved results resets the predictor. Formulas are unchanged and remain experimental.

## v0.3: manual cloud sync

Supabase project URL and publishable key are public browser configuration in `sync.js`. Never add a secret/service-role key.

1. Run `supabase/schema.sql` in the project SQL Editor. It creates one JSON workspace per account, enables RLS, grants only owner reads, and restricts writes to an authenticated revision-checked function.
2. In Authentication → URL Configuration set Site URL and an allowed redirect to `https://ryhemp1711-ux.github.io/VXT-performance-/`.
3. Open Cloud sync in VXT, create an account, confirm the email if required, and sign in. This account is separate from the Supabase dashboard login.
4. On the original device, Upload to cloud. On the other device, sign in with the same VXT account and Download from cloud.

Transfers replace the full destination workspace; no automatic merging or background sync. Review confirmations before replacing records. Upload checks the revision atomically to reject concurrent changes. Before replacement, the old destination is saved as a single local recovery backup. Export recovery backup before another transfer if needed. Sign-out retains local records. Browser storage and independent JSON exports remain supported offline. Auth loads the pinned Supabase JS 2.57.4 UMD bundle only when Cloud sync opens.

Validation: local tests cover cloud action cancellation, errors, stale revision rejection, account switching and successful transfer; live auth/RLS verification requires the owner to run SQL and sign in on two devices.

## v0.4: screenshot season-record import

Import screenshot reads PNG/JPEG/WebP images locally with pinned Tesseract.js 5.1.1. Upload one screenshot at a time, select an existing athlete, check editable candidates, and append reviewed results. Source images are never sent to an OCR API or stored in the repository. Initial OCR loading requires internet. If recognition fails, paste/correct extracted text in the fallback editor.

The parser targets the supplied Athletic.net season-summary layout (event heading, year, Indoor/Outdoor, grade, decimal result, optional wind). It does not claim to parse arbitrary meet sheets. Unknown athlete names are never inferred; timing defaults to Unknown. Exact dates are not fabricated: imported year-only dates remain YYYY. 55m is supported. Season-only results appear in bests and trends but are excluded from subsequent-race prediction comparisons. Wind remains in notes; bests do not automatically exclude wind-assisted results.

Import preserves existing data and skips exact duplicates matching athlete, event, date, time, method and notes. Changing reviewed fields can create a distinct record. Refresh both devices to v0.4 before syncing year-only or 55m results; old validation does not support them. No Supabase schema change is needed.

Validation: all 20 Node tests pass. Local Tesseract CLI recognition plus the parser recovered all 16 and 15 visible rows from the two supplied screenshots, including signed wind. iPhone browser OCR performance still needs user verification.

## v0.5: standardized dates and imported predictor inputs

Result displays and screenshot review use MM/DD/YYYY. Season-only dates display --/--/YYYY and retain YYYY in storage. Complete dates remain canonical YYYY-MM-DD in storage. Shared validation normalizes numeric US MM/DD/YYYY, M/D/YYYY, US hyphen dates and year-first slash/ISO dates from backups, screenshots, existing storage and cloud downloads, and rejects impossible calendar dates. Ambiguous numeric dates are interpreted month-first; unsupported formats require correction.

Predictor autofill defaults to All methods so imported Unknown-method results are available, and retains explicit method filters. It shows the selected date, timing method and source notes/wind. It picks the fastest matching event for the active athlete, so review older, wind-assisted or mixed-method results before calculating. 100m still needs standing 30m plus a fly split; race 55m/60m results are not substituted for fly times. 200m/400m use matching saved race times.

Validation: 25 unit tests and a DOM integration check for screenshot append, standardized dates, default imported Unknown result autofill, 200m calculation, 400m inputs, and timing-method filtering.

## v0.6: group training sessions

Training sessions saves a named, dated practice with multiple athletes and reps. Each standing-start effort accepts a required finish time and optional cumulative 10m/20m/30m/60m splits strictly before the finish. All entered splits must increase in elapsed time. Flying events are separate and accept a finish time only; standing split differences are never relabeled as flying efforts. One timing method applies to a session.

Saving adds the complete session atomically to local storage. A bad row prevents partial saves; successful saves clear the entered reps. Results retain sessionId, repId, repNumber, repEvent and isSplit to group times from the same run. Optional sessions metadata is backward-compatible with existing v1 backups. Sessions and links are included in existing JSON exports and manual cloud transfers without database changes. Refresh both devices to v0.6.

The saved session summary reads current linked results, so individual edits/deletions in Results are reflected. Athlete deletion removes their times; session metadata may remain with zero reps. Session drafts persist while moving between app tabs but are not saved across page refreshes.

Validation: 32 unit tests and a DOM integration check confirm multi-athlete save, optional cumulative splits, rejection of inconsistent times, atomic failure, backup round-trip, separate fly events, saved session summaries and 100m predictor autofill from a standing 30m split plus a flying effort.

## v0.7: drills, longer runs, broken runs and session-save feedback

Training sessions now includes continuous 250m, 300m, 350m, 450m and 500m runs; sled pushes with distance, optional load/unit and optional time; wicket runs with count, uniform spacing in feet/meters, calculated first-to-last wicket span and optional time; and broken 200m/300m/400m with 2–4 consecutive distance segments totaling the selected distance. Segment times are optional. Rest between segments is required in seconds (zero accepted); rest after any rep is optional. Total running time excludes rest and appears only when every segment is timed. Drills and broken runs stay in sessions and never become continuous-race predictor inputs.

The session form uses explicit validation with visible save status instead of native browser validation that can stop submission before feedback. Successful saves clear entries only after the local commit succeeds, then open the saved summary. Empty-name, invalid splits, missing athletes and incorrect broken totals retain the form with errors. A normal Results entry alone does not create a training session. New session effort metadata retains drills without timed results and survives JSON backups and cloud transfers; no database migration is required. Refresh both devices to v0.7 before transferring new distances. Athlete deletion also removes associated stored efforts.

Validation: 38 tests pass, plus DOM save-button checks for field errors, wrong-total rejection without partial writes, drill persistence after reload, automatic opening of the saved summary, and athlete deletion.

## v0.8: 400 the hard way

Choose **400 the hard way** in Training sessions. Run 100m, walk back 50m and repeat until reaching the end of the 400m lap: seven 100m runs, six 50m walk-backs, 700m total running and 300m walking. There is no walk-back after the final run. One session entry records the full workout, with optional individual run and walk-back times, optional rest after the workout and notes. Running time appears only when all seven runs are timed and excludes walking. This drill never becomes a continuous 400m result or predictor input.

The fixed structure, optional times and totals survive reloads, JSON backups and manual cloud transfers. Refresh both devices to v0.8 before transferring this drill; older clients reject the new effort type. No database migration is required.

## v0.9: tempo sessions

Choose **Tempo** in Training sessions. The editable default is 2 sets of 5 × 100m. Set the number of sets, reps per set and distance, with optional rest between reps, rest between sets, individual rep times, notes and rest after the complete workout. Between-set recovery replaces between-rep recovery at set boundaries. One-set or one-rep workouts omit the unused recovery field. The summary shows total running distance and per-set times; total running time appears only when all reps are timed and excludes recovery. Up to 200 runs are supported per tempo entry.

Tempo is training-only: no continuous race results or predictor inputs are created. Tempo structure and times survive local reloads, JSON backups and manual cloud transfers. Refresh both devices to v0.9 before transferring tempo entries; no database migration is needed.

Tempo entries now include a category: Extensive or Intensive. Extensive is the editable default for new entries. Previously saved tempo entries keep their original data and display Unspecified rather than being assigned a category. The category is retained in session summaries and backups.

## v0.10: training blocks

Training blocks creates editable plans lasting 3–51 weeks in three-week increments. Choose a start date, block name, optional roster athletes and goals; fill in each week’s focus and workout/recovery notes. Date ranges and three-week cycles are calculated automatically. A three-week block includes 21 calendar days starting on the chosen date. Future plans are allowed. Blank weekly plans can be filled in later with Edit; Cancel leaves the saved plan unchanged. Plans never become completed sessions or race results.

Blocks persist in the existing local workspace and JSON backups/manual cloud transfers. Athlete deletion removes their block assignment while preserving the plan. Existing backups without blocks remain valid. Refresh both devices to v0.10 to view and edit blocks. No SQL migration is required. Unsaved form drafts do not survive page reloads.

## v0.11: team training

Use Team training to write one shared workout and assign it to multiple roster athletes in a single save. Select all or choose individuals; enter the workout date, detailed prescription and optional notes. Each athlete starts as planned and has a separate completion checkbox. Edits update the shared assignment. Changing the prescription or date resets completion; adding athletes alone preserves existing completion and starts new assignments as planned. Cancel discards unsaved edits.

Assignments and completion persist in local storage, backups and manual cloud transfers. Athlete deletion removes only their assignments, preserving the workout for remaining athletes (or for later reassignment). Older backups remain valid. These plans and completion flags create no measured results or predictor inputs; record actual times in Training sessions. Refresh both devices to v0.11. No database migration is needed.

## v0.11.1 — Grouped training navigation

Open Training sessions for Session log, Training blocks, and Team training. The three sections share a secondary navigation bar; existing saved data and forms are retained when switching sections.

## v0.11.2 — Team scheduling conflicts

Team training checks selected athletes against explicitly assigned training blocks (inclusive start/end dates) and other team workouts on the same date. The current workout is excluded during editing. Choose Skip conflicting athletes or Include anyway to save when conflicts exist; skipping everyone leaves the form and existing records intact. Changing the date or selection requires a fresh choice. General blocks with no assigned athletes do not imply roster-wide assignments. Blocks contain weekly free text, so a date-range overlap is a warning, not proof of a daily workout. New or edited blocks do not retroactively remove team assignments.

## v0.12 — Session scheduling and deletion

Session log and Team training both check saved sessions, team workouts and assigned block date ranges before saving. Same-day assignments require an explicit Skip conflicting athletes or Include anyway choice even when start times differ. Multiple reps inside a single session are allowed; existing duplicates are preserved. Logging measured results from a planned workout may require Include anyway. General unassigned blocks are not roster-wide assignments.

Optional local start times appear in saved summaries and survive backup/cloud transfers. Older records display Time not set. Team workout times can be changed through Edit. Session log remains a completed-results log; use Team training for future planned sessions.

Open a saved session or team workout to delete it, then confirm. Deleting a logged session keeps its measured results by default and detaches their session links; select Also delete this session’s measured results and splits to remove those results too. Other sessions and results are preserved. Team deletion removes its assignments and completion statuses without deleting measured results. Deletion is local until the next manual cloud upload. Export a backup if needed before deleting.

## v0.13 — Coaching workspace

Training sessions now includes Calendar, Templates and Groups alongside Session log, Team training and Training blocks. Athlete reports is available from the main menu.

- Save, edit and delete training groups. Group selection adds current members to a workout or block; later membership changes do not retroactively change assignments.
- Save reusable workout templates with written instructions, an effort type, rep-entry count and recovery. Load one in Team training, or save an existing team workout as a template. No measured times are generated. Drill details in free text must still be entered when logging.
- Expand an assigned team workout to save each athlete’s target times/instructions, attendance (unrecorded/present/absent/modified), energy (1–5), soreness (0–10), and readiness/modification notes.
- Choose Log results on a planned workout. On or after its date, eligible athletes receive blank rep entries with the date, start time, effort and recovery prefilled. Absent and already-logged athletes are excluded. Review drill parameters and enter actual measurements. Saving retains the prescription/target snapshots, links the session and marks only logged athletes complete. The source workout is not a scheduling conflict; other workouts and block ranges still trigger review. A second linked log for the same athlete is blocked. Delete its linked session before rebuilding that athlete’s log, or edit continuous times in Results.
- Linked workouts cannot change their date, prescription or remove athletes with linked results. Targets and check-ins remain editable. Deleting the source plan detaches its logs while preserving measured results and historical snapshots. Deleting a linked log reopens completion; optionally keep its measured results as independent results.
- The Monday–Sunday calendar filters by athlete, shows local start times, planned workouts, completed session logs and block ranges, and flags possible same-day conflicts. Linked logs are grouped under their plan. Open workouts and logs directly from calendar entries.
- Athlete reports show personal bests grouped by timing method, first/latest dated performance, training/attendance, individual targets, readiness and saved coach notes. Print/Save PDF through the browser or download a standalone HTML report to share. Positive improvement means faster. Season-only results are excluded from dated trends. No validated readiness score or race prediction is inferred.

All additions are included in JSON backup and existing manual cloud transfers. Update both devices before changing these records. Existing backups without the new fields remain supported. Automated suite: 75 tests. Live Supabase auth/RLS and two-device verification remain separate deployment prerequisites.

## v0.14 — Faster practice workflows

The app opens on Today, showing the weekly calendar and Plan workout / Start practice / Review results actions. Four main areas replace the long menu: Today, Athletes (roster, results, groups, screenshot import), Training (session log, workout planning, blocks, templates, Practice mode), and Reports (athlete reports, predictor). Backup and cloud transfer controls are under Settings.

Workout planning uses three steps: Workout, Athletes, Schedule. Individual targets can be entered before assignment. Optional notes are collapsed. Conflict lists offer Skip athlete and Open existing record buttons, plus the explicit Keep both choice. Start times still do not bypass same-day checks.

Practice mode opens a shared workout with attendance and an athlete-by-rep timing grid for continuous/flying runs. Attendance is saved immediately; rep times are autosaved as a draft on this device. Finish & save timed results creates linked results atomically. Blank reps are omitted; athletes with saved times become complete. Skipped athletes’ entered times remain in the practice draft. Absent/already-logged athletes cannot receive duplicate results. A changed prescription invalidates an old timing draft. Drill workouts use the existing detailed session log, with draft saving, for distances, tempo, wickets and broken-run fields.

Unfinished session logs (including dynamic drill fields), workout plans, blocks, groups and templates are autosaved locally and restored after reload. Each form shows its draft status and an explicit discard action. Drafts are separate from completed records and are not included in cloud uploads or JSON backups. Replacing the workspace by import or cloud download clears old drafts. Storage failures are shown instead of claiming success. Do not clear browser data if you need unfinished drafts.

The latest deletion has an Undo action, saved on this device when storage permits. Undo restores affected records and links without replacing unrelated subsequent records. It refuses to overwrite an affected record that has since changed. A later deletion replaces the previous undo point. Replacement imports/cloud downloads clear undo.

Phone controls have larger touch targets, decimal keyboards for rep times, wrapping navigation, and a sticky Practice mode finish action. Wide rep grids scroll horizontally while keeping athlete names visible.

Automated suite: 83 tests, covering backward compatibility, drafts, storage errors, linked sessions, prescription changes, targets, safe deletion restoration and later-edit conflicts. Supabase auth/RLS and two-device verification remain separate prerequisites.

## v0.15 — On-device wicket video review

Open **Reports → Video review**. Choose a local video, select an athlete, and review it with native playback controls, 0.25×/0.5×/1× playback, approximate seek steps and start/end markers. Enter the source FPS for seek steps (30 by default); browser seeking is not guaranteed frame accurate. Unsupported codecs display an error; MP4/H.264 is a useful fallback.

Lane presets: lane 7 = 6 ft; lane 8 = 6 ft 8 in. Wicket count defaults to 12 and is editable. Select start/end wicket numbers to review a partial zone. Distance uses the number of gaps: 12 wickets have 11 gaps. Mark the same body reference crossing the selected wickets. Do not use a touchdown beyond the final wicket with the first-to-last distance. Analyze one uninterrupted segment without edits, freezes or speed changes. Elapsed time uses media timestamps regardless of player playback rate. Estimated zone-average speed appears only after confirming the recording segment is real time. This is not instantaneous top speed, FAT timing, a race prediction or automatic biomechanics analysis.

Save multiple titled reviews with date, athlete, lane, spacing, timestamps, file metadata and coach-written observations. Open to edit, or choose New review for another rep. Records appear in the selected athlete's video history and their latest ten reviews appear in the athlete report. Deletion supports the existing Undo action. Deleting an athlete removes associated reviews. Workspace replacement clears the open video editor.

Videos are accessed via temporary local object URLs, never uploaded, stored in localStorage or committed to this repository. Close/reload releases access: reselect the original video to replay a saved review. Filename, file size and modification time are checked before attaching it; this is not a cryptographic identity check. Changing/renaming the original file requires a new review. Keep the original files separately. Unsaved review edits warn before leaving; they are not autosaved. Saved timing and notes are included in JSON backups and manual cloud workspace transfers; video files are not. Refresh **both devices to v0.15** before transferring reviews; older clients cannot validate or display these records. No Supabase migration or paid API is required. AI-generated feedback remains future work.

Validation: 90 automated tests, including wicket-gap calculations, partial zones, withholding speed for unconfirmed recordings, invalid timing/source/athlete rejection, backup round-trip and safe review Undo. Browser QA is recorded separately; an emulated mobile viewport is not a physical iPhone test.

Additional v0.15 DOM integration checks passed for navigation, simulated video-metadata loading, marking/stepping/playback-rate controls, lane calibration, save/update without duplicates, workspace replacement, reopening, wrong-file rejection, athlete reports, and both review/athlete deletion with Undo. These checks simulate media metadata; they do not verify real decoding or mobile layout. Browser downloads were unavailable in the build environment, so actual video playback and physical iPhone/Safari checks remain outstanding.


## v0.16 — Athlete profiles

Open **Athletes → Athlete profile** or choose **Profile** beside a roster athlete. Each profile stores a roster name, preferred name, pronouns (optional), birth year (optional), grade/level, team/club, events, goals and coach notes. Preferred name and team appear in the roster; profile details and goals appear in athlete reports.

Profile data stays linked to the athlete ID, is included in JSON backups and manual cloud sync, and is removed when the athlete is deleted. Existing v0.15 workspaces remain valid. This release adds profile records to the coach workspace; athlete sign-in, invitations and restricted athlete permissions remain a later access-control layer.

## Biomechanics test page v0.17.2 — athlete area and model comparison

The isolated `/preview/biomechanics/` page adds **Draw athlete box** (mouse or touch), **Use full frame**, and a **Detection model** selector for Lite or Full. Mark a short segment, draw a fixed rectangle around the athlete and their path, and use **Show analysis area** to inspect it. Zoom/center controls remain available for keyboard use and replace a drawn box when adjusted. The box does not follow the athlete. Full is an optional comparison, not a guarantee of improved detection.

Both models retain the same confidence thresholds. Each saved analysis records its model and crop; old Lite analyses remain readable. Changing model or area clears the previous measurements and confirmation. Save separate reviews for Lite and Full to compare the same footage. The completion message includes total analysis time (including first-use loading) and counts of usable samples, no-person samples, multiple-person samples, and uncertain-joint samples. Low joint confidence is not labeled as a measured sharpness failure. Loading, seeking and inference failures are distinguished.

This iteration retains independent-image inference at approximately five samples per second; temporal tracking and denser sampling remain future experiments. Test records remain separate from the main coaching workspace and cloud sync is disabled on this page.

Validation: 101 automated tests pass, including seven new geometry, diagnostic and simulated-editor checks. The editor checks stub video/canvas/model responses: they verify selection, cancellation, model switching, restore, failure retry and confirmation gating, not real inference. A Chromium download failed in the development environment. Real MP4 decoding, model loading, touch layout and physical iPhone/Safari behavior still require verification. Compare a 1–3-second original side-on clip with identical markers/crop in Lite and Full; inspect actual joint alignment as well as usable-frame counts and processing time before deciding whether detection improved.

## Biomechanics test page v0.17.3 — inspect actual detector inputs

After **Analyze marked segment**, **Actual detector inputs** shows the first, middle and last sampled input as lossless PNG snapshots of the same canvas passed to `detect()`. There is no intervening seek or asynchronous wait between snapshot and inference. Each card shows the requested time, browser-reported playhead, canvas dimensions, selected model and returned pose count (or detector error). Identical PNGs are flagged as possible repeated capture or a still scene, not proof of a decoding bug. The existing **Show analysis area** remains a current-playhead preview and is distinct from these captured inputs.

Snapshots stay in memory and are cleared on a new analysis/editor reset; they are not included in saved reviews, backups or cloud transfers. At most three snapshots are retained. Preview failures are reported separately and do not prevent inference. Full-model failures no longer recommend selecting Full again.

Validation: 103 automated tests pass. Simulated-editor checks verify snapshot/inference canvas identity and call order, sample selection, zero-pose evidence and reset cleanup. Actual iPhone video pixels and detection quality remain to be checked using this diagnostic panel; these tests do not establish successful real-video inference.

## Biomechanics test page v0.17.4 — enlarged detector input

Selected analysis areas are now rendered to an inference canvas with the shorter side at least 640 pixels, capped at a 1280-pixel long side. This increases the athlete's input resolution when the source runner is small while preserving the crop aspect ratio and mapping landmarks back into original-video coordinates. Captured-input diagnostics show the enlarged canvas dimensions. Upscaling cannot restore detail that was never recorded; a closer source recording remains preferable.

## Biomechanics test page v0.17.5 — auto-find athlete

The isolated biomechanics page adds **Auto-find athlete**. It scans six overlapping areas of the marked segment at the middle, start and end, enlarges each tile for inference, collects body candidates and follows the most consistent candidate across those samples. It creates a padded crop that can be reviewed with **Show analysis area** before normal analysis. Manual drawing and zoom/center controls remain available. Auto-find may select the wrong person when several athletes have similar size or overlap; review the crop before analyzing.

## Biomechanics test page v0.17.6 — tighter auto-find scans

Auto-find now uses shorter, overlapping tiles so small athletes near the track are enlarged more before pose inference. It checks five evenly spaced points across the marked segment instead of only three, so a single blurred start or end frame does not make the whole search fail. The selected crop still requires review before analysis.

## Biomechanics test page v0.17.7 — tuned scan geometry

The auto-find tiles are tuned for the uploaded wide-track footage: six smaller lower-frame windows provide more athlete pixels while retaining horizontal overlap and full track-height coverage. The page cache key is refreshed so phones load the updated detector scan.

## Biomechanics test page v0.17.8 — motion-assisted auto-find

When pose inference returns no consistent candidates, Auto-find now compares the sampled video pixels, follows a smoothly moving subject across the track, and selects that moving area as a reviewable crop. It never silently treats motion as a successful pose measurement; the user still reviews the crop and runs normal pose analysis afterward.

## Biomechanics test page v0.17.9 — guided fallback analysis

If both pose and motion scans are inconclusive, Auto-find now selects a clearly labeled lower-track review area instead of ending with an unusable error. The normal Analyze action still determines whether pose measurements are actually usable; users can replace the suggestion with Draw athlete box.

## Biomechanics test page v0.17.10 — corrected moving analysis crops

Auto-find now retains timestamped paths from both pose and motion scans. Analysis interpolates crop centers using the actual sample times, including gaps, instead of jumping between list positions. Each detector canvas uses its current crop's aspect ratio; the previous motion path could stretch a tight crop into the wider path envelope's dimensions. Retrying analysis retains the path; resetting the editor, changing markers, choosing a manual area or changing the model clears it. Small detected runners can now form a valid crop even when their candidate box is below the manual box's 5% minimum.

After Auto-find, seek through the marked segment and use **Show analysis area** to check the moving crop at that playhead. Each analyzed sample stores its crop and **Show sample overlay** outlines that area in amber. Old analyses without per-sample crops remain readable. Multiple detected people remain ambiguous rather than silently selecting one. Manual boxes and the unconfirmed lower-track fallback remain fixed. This is a moving inference area, not a stabilized or exported pan-and-follow video; the original video is unchanged.

Validation: 109 automated tests pass. Added checks cover timestamp interpolation, gaps and boundaries, small candidates, aspect-ratio preservation, repeat analysis, reset cleanup, ambiguous detections and sample-crop validation. These use simulated media/model responses. Real MP4 decoding, model inference, tracking quality and physical iPhone/Safari behavior remain unverified for this change.

## Biomechanics test page v0.17.11 — phone aspect ratios

Auto-find reads the browser-reported intrinsic video dimensions rather than assuming landscape track footage. Nine overlapping tiles adapt to portrait, landscape or square geometry and cover the full frame, including its top and edges. Common 9:16, 16:9, 3:4, 4:3 and square recordings are supported without reshaping the source. File details show dimensions, reduced aspect ratio and orientation. Each detector input retains its source crop's proportions.

Motion fallback now searches the full frame and bounds its working image by the longer dimension, including portrait footage. Close-up body candidates enlarge the following crop to keep more of the athlete visible. An inconclusive scan leaves the full frame selected and asks for a manual box rather than inventing a lower-track location. Auto-find yields between tiles so cancellation can be processed on a phone. Camera panning and other moving subjects may still confuse motion fallback; inspect the suggested area before accepting measurements.

Validation: 113 automated tests pass, including complete-frame coverage for phone ratios, portrait detector input proportions, portrait failure behavior and larger body crops. Real mobile decoding/orientation handling and athlete detection quality still require device verification. No change to the main app's video storage or uploads.

## Biomechanics test page v0.17.12 — preserve the selected auto-find area

Changing Lite/Full, the measured side, or side-view confirmation now clears old measurements while preserving Auto-find's moving crop. Previously these controls silently discarded the path while leaving a moving-crop label visible; subsequent analysis used the fixed path envelope instead. Marker changes still invalidate the path, but now immediately label the remaining selection as a fixed area. New videos and manual area changes still clear tracking.

A regression check compares the source rectangles passed to the area preview and detector at every sampled timestamp after model/side changes. These are simulated media checks, not proof of successful real-video detection. Physical iPhone verification remains outstanding.

The analysis-area preview also now refreshes on playback and seek events. Previously it was a single frozen canvas even when a moving path was active. Opening a sample overlay or resetting analysis stops that live preview so it cannot overwrite the overlay. The test page displays v0.17.12 to distinguish this update from a cached page. All 115 automated tests pass; these changes do not establish successful athlete detection in the user's footage.

## Biomechanics test page v0.17.13 — correct a wrong athlete path

When Auto-find chooses a different person or background area, use **Correct the athlete path**. **Set athlete at start** seeks to the marked start and accepts a box around the intended athlete. Repeat with **Set athlete at end**. The analysis crop interpolates those exact boxes at each sample time. Use **Add athlete position here** at intermediate playheads to correct nonlinear movement. Review with **Show analysis area** before analyzing.

This is a user-guided crop, not automatic identity tracking or evidence of successful pose detection. A single endpoint cannot be analyzed. Auto-find cannot silently replace a guided path; use **Use full frame** to clear it. Model/side changes retain positions; marker and source changes clear them. Confirmed reviews retain validated guided positions and per-sample crops. Pose confidence and multiple-person rejection are unchanged.

Validation: automated tests check actual detector crop coordinates moving from the selected left-hand box to the selected right-hand box, intermediate positions, reload, invalid endpoints, cancellation, and withholding measurements when the detector still returns no pose. Browser/iPhone inference remains unverified.

## Biomechanics test page v0.17.14 — browser landmark confidence fix

MediaPipe Tasks Vision 0.10.21's JavaScript NormalizedLandmark exposes x/y/z and visibility, not presence. VXT previously stored missing presence as zero and required it to be at least 0.7, so even a successfully detected pose could produce no skeleton and no angles. Missing presence now remains absent; visibility must still meet 0.7, coordinates must remain in frame, and an explicitly supplied low presence score still rejects the joint. No confidence score is invented. The model's pose detection/presence thresholds and multiple-person rejection are unchanged.

The editor's default detector fixture now matches the browser API. All 121 tests pass, including explicit skeleton drawing, visible angles, optional-presence backup validation and low-confidence rejection. A reproduction that previously rejected all 33 high-visibility browser-shaped landmarks now accepts all 33. This establishes the downstream filtering fix, not successful live video detection. Rerun analysis on original footage; older records with stored zero presence remain unchanged. Zero returned poses and wrong auto-find subjects remain separate issues.

## Biomechanics test page v0.17.15 — clearer partial-pose review

Sample labels now distinguish no detection, multiple people, partial detection with no angles, trunk-only measurement, and available joint-angle counts. The summary says how many samples have at least one measurable angle and how many are trunk-only; it does not imply complete skeletons. The initial sample is ranked by available joint angles, total angles and visible joints, with earlier samples winning ties.

The overlay defaults to an enlarged per-sample analysis crop with thinner lines and smaller dots. **Show full-frame context** restores the full image and amber crop outline. Landmark coordinates are transformed into the displayed crop without changing detection or measurements. Diagnostic cards explain that their first/middle/last timestamps are independent of the selected overlay sample. Missing joints remain hidden; no confidence thresholds are lowered.

Validation: 123 tests pass, including trunk-only ranking and exact overlay coordinate mapping between enlarged and full-frame views. These verify presentation and coordinate handling with simulated detector results, not improved real-video inference quality.


## Biomechanics test page v0.17.16 — captured-frame review and manual correction

Analysis freezes each source frame before cropping it for the detector. Overlays reuse its lossless PNG during the current analysis session, including full-frame context, without seeking the video again. A 96 MiB encoded-string budget stops oversized runs with a shorter-segment prompt; images stay out of saved reviews and backups. Restored reviews explicitly show that their reopened video frame is not the retained capture and require reanalysis before editing.

Select Correct joint positions, choose the athlete's left/right shoulder, elbow, wrist, hip, knee or ankle, and tap or press-drag-release on the image. Missing detections can be populated manually. Gold points/edges indicate corrections; untouched predictions remain green. Angles recalculate from the edited coordinates, provenance is saved without inventing detector confidence, and every correction/undo clears review confirmation. Undo restores the original detection for the selected sample during the current session.

Validation: 125 automated tests, including captured-image preview without reseeking, manual recovery of a missed detection, a known 90-degree angle, saving correction provenance, confirmation invalidation and undo isolation. Media/canvas tests are simulated; physical iPhone/Safari image decoding and touch interactions still require verification. This update does not improve the pose model or add temporal tracking/quality rejection.

## Biomechanics test v0.17.17 — select an athlete and follow their crop

Pause where the athlete is fully visible, choose **Select athlete**, and tap the chest. Adjust the athlete-height estimate for the runner's size in the image. Local appearance matching suggests a moving crop for up to three seconds. Low similarity or unexpected movement stops tracking and marks only the accepted portion. Review the crop before **Analyze marked segment**. Advanced crop controls retain Auto-find, fixed boxes and manual path correction. The original video is unchanged.

This integrates the previously local tracking draft with v0.17.16's captured-frame overlays and joint correction. It does not enable sequential pose inference or change joint-confidence thresholds. A moving crop can improve detector input but is not proof of successful pose detection or identity. Blur, occlusion, camera motion, scale changes and similar clothing can stop or confuse tracking. If it stops early, select the chest on a clearer frame or use **Correct the athlete path**.

Validation: 131 Node tests pass. Added editor checks cover the selected path reaching detector crops, model switching, saved-path validation/restore, early stops, failed selection and cancellation. The exact JavaScript tracker was also run on FFmpeg-decoded 910×512 frames from the earlier supplied sprint clip, sampled at 15 fps from 1.0 seconds. Four tested chest selections retained 34 samples through 3.2 seconds; one nearby selection retained 26, and lower selections retained only two. This demonstrates sensitivity to selection, not reliable tracking across arbitrary footage. No athlete footage is committed. Browser decoding, actual pose inference with the new control, and physical iPhone/Safari interaction remain unverified.
