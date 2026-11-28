# Marketing video plan (SaaS style, made with Claude)

**Covers:** the script, the frame-by-frame plan, and the tools Claude needs to make the website videos in code instead of recording the screen by hand.
**Does not cover:** the website itself ([WEBSITE_AND_DASHBOARD.md](./WEBSITE_AND_DASHBOARD.md)).
**Status (2026-11-27):** the hero film is built and on the home page: composition `hero` in `apps/video` (38 s, 1920 x 1080, 30 fps, 10 scenes in `src/scenes/Scenes.tsx`, timed in `src/timing.ts`). Narrative: script v3 (problem, solution, sorting, collection, community). Style: one statement per shot in large type, big counting figures for the problem, a word swap for line 8, flat backgrounds, no tap indicator, no icon-and-caption rows, no small print on the end screen. Music: Flow Music "Fresh Horizon" at low volume under the voice, with the voice-over in `public/voiceover/full.mp3`. Render it with `npx remotion render hero out/snappick-hero.mp4 --codec=h264 --crf=20`. The website uses the film and frames from it instead of the feature loops of section 6, which were not made; the vertical cut is not made either. Where the built film differs from section 5 below, the film and section 5a are current.

## 1. What will be made

| Output | Size | Length | Replaces |
|---|---|---|---|
| `hero`: one product film with voice-over | 1920 x 1080, 30 fps | about 60 s (follows the voice-over) | nothing (new, for the top of the home page and presentations) |
| `hero-vertical` (optional) | 1080 x 1920, 30 fps | 60 s | nothing (social posts) |
| Eight feature loops: `scan`, `guidance`, `request`, `collect`, `activity`, `confirm`, `snapbot`, `privacy` | 540 x 1200, 30 fps | 5 to 9 s each | `apps/web/public/videos/<name>.mp4` |
| Eight posters | 540 x 1200 WebP | one frame | `apps/web/public/posters/<name>.webp` |

Keeping the file names and sizes means `PhoneVideo.tsx` needs no change for the loops.

## 2. Tools

### Library

**Remotion** (videos written as React components, rendered to MP4). It fits because the project is already React and TypeScript, and every frame is reproducible from code.

| Package | Used for |
|---|---|
| `remotion`, `@remotion/cli` | compositions, preview studio, rendering |
| `@remotion/transitions` | scene changes |
| `@remotion/google-fonts` | Roboto, the website's font |
| `@remotion/media-utils` | reading the length of each voice-over file |
| `lucide-react` | the same icons the website uses |
| `sharp` (already in the admin app) or `npx remotion still` | posters |

- **Licence:** Remotion is free for individuals and teams of up to 3 people; larger organisations need a company licence. Read the current terms before publishing: <https://www.remotion.dev/docs/license/faq>.
- **Versions:** take what the project creator installs on the day, then pin them in the lockfile. All `remotion` packages must be the same version.
- **Where it lives:** a new package root `apps/video` with its own `package.json` (add it to the repository layout in `AGENTS.md`). Rendered files are copied into `apps/web/public/`.

### Claude skill

Remotion publishes an official skill (`remotion-best-practices`). Either route installs it; review what it adds before accepting.

```powershell
claude plugin marketplace add remotion-dev/claude-code-plugin
```

```powershell
claude plugin install remotion@remotion
```

or, inside `apps/video`:

```powershell
npx remotion skills add
```

Docs: <https://www.remotion.dev/docs/ai/skills> and <https://remotion.dev/docs/ai/claude-code-plugin>. Restart Claude Code afterwards.

Also useful from the skills already available: `design:design-critique` (review key frames), `design:ux-copy` (shorten on-screen text), `design:accessibility-review` (contrast of captions).

### Commands (run in `apps/video`)

The project was set up by hand, without `create-video`. After cloning, run `npm install`. The Claude skill is not committed: add it again with `npx remotion skills add`.

```powershell
npm install
```

```powershell
npx remotion studio
```

```powershell
npx remotion render hero out/hero.mp4 --codec=h264 --crf=20
```

```powershell
npx remotion still scan out/scan.png --frame=120
```

## 3. Look and motion

**Follow [VIDEO_STYLE_REFERENCE.md](./VIDEO_STYLE_REFERENCE.md)**, measured from the video chosen as the model. Where it differs from this section or from the frame numbers in section 5 (look, motion, pacing, shot length), it wins. The colours below and the content rules in section 4 still apply.

| Token | Value | Use |
|---|---|---|
| Primary | `#19806d` | buttons, highlights, detection boxes |
| Primary dark | `#126253` | pressed states, gradients |
| Ink | `#183e48` | headings, dark scenes |
| Background | `#f5f7f2` | light scenes |
| Secondary | `#e8efe9` | cards, soft circles |
| Amber | `#e7b73e` | one accent per scene at most |
| Not recyclable | `#b42318` | the general-waste result only |
| Font | Roboto 400, 500, 700 | everything |
| Logos | `apps/web/public/brand/` | never redraw them |

- **Motion:** spring with `damping: 200` for entrances (no bounce on text), a gentle bounce only on pins and the check mark. Text enters 8 to 12 px upward while fading in over 12 frames. Scene changes are 12-frame fades or slides.
- **Layout (hero):** headline in the left 45%, phone on the right, 120 px safe margin. One idea per scene, at most 7 words per headline.
- **Phone:** one `<Phone>` component with the website's frame (dark rounded body). Screens are **rebuilt as React components** from the reference screenshots in [app-screens/](./app-screens/) (and `apps/web/public/screens/home.webp`), so they stay sharp and contain no personal data. The references were taken on 2026-11-27 with seeded sample data; their photos come from a public dataset and the profile shows a sample address, so do not put the screenshots themselves in the video.
- **Captions:** every spoken line is also on screen, so the film works muted and for visitors who cannot hear it.

## 4. Rules for content

1. **No real personal data.** Demo name "Aina", demo address "12A, Jalan Contoh", no email, no real phone number, no real map pin on a home.
2. **Say only what the product does.** Six materials; detection on the phone and offline; the user can correct it; the exact address is shown to the collector **only after the pickup starts**; up to 3 active jobs; it completes by itself after 48 hours.
3. **No accuracy claims** ("always right", percentages) and no invented community numbers. The dashboard scene uses unlabelled bars.
4. Show one honest case: a snack wrapper marked **General waste, not recyclable**.
5. SnapPick is a community pilot, not an official council service.
6. Photos shown being scanned must be our own item photos, without people, faces or documents.
7. Music: none, or a track whose licence is saved in `apps/video/LICENSES.md`.

## 5. Hero script and frame-by-frame plan

"VO" is the voice-over and the caption text. The frame numbers are the plan for a 1800-frame (60 s) film; when the recorded audio exists, each scene starts with its audio file and lasts as long as the file plus about half a second, and the actions inside the scene keep the same proportions.

| # | Frames | Time | Headline on screen | VO / caption | What happens, frame by frame |
|---|---|---|---|---|---|
| 1 | 0-89 | 0:00-0:03 | "You Snap It, Your Neighbors Pick It" (the website's hero line) | "SnapPick. You snap it, your neighbors pick it." | f0 background `#f5f7f2`. f6-30 logo mark scales 0.8 to 1. f24-45 wordmark slides in. f45-75 the hero line appears, with "Snap" and "Pick" in primary as on the website. f78-89 fade out. |
| 2 | 90-239 | 0:03-0:08 | "I want to recycle." | "You want to recycle. You just don't have the time." | f90 dark ink scene. f96-140 three flat bag shapes drop in beside a door, 12 frames apart. f130 second line "I just don't have the time." f180-215 clock icon sweeps once. f228-239 wipe to light. |
| 3 | 240-479 | 0:08-0:16 | "Snap it." | "Take one photo. SnapPick finds each item." | f240-262 phone rises from below. f262-300 camera view with a bottle; viewfinder pill "Center item in frame". f312 shutter ring pulses, f316-320 white flash. f330-372 detection box draws clockwise. f372-390 chip "Plastic" pops. f400-430 result card "Plastic, Recyclable" slides up. f440-470 slow 1.04 zoom on the card. |
| 4 | 480-599 | 0:16-0:20 | "Works offline." | "It runs on your phone, and tells you when something can't be recycled." | f480-495 airplane-mode icon drops into the status bar. f500-520 photo swaps to a snack wrapper. f525-560 red box draws. f560-580 chip "General waste, Non-recyclable". |
| 5 | 600-779 | 0:20-0:26 | "Get it ready." | "A short guide shows how to prepare it." | f600-620 guide screen slides in. f625-665 bottle pours out (step 1 highlights). f668-710 bottle squashes (step 2). f713-755 cap lifts off (step 3). f760-779 button "Continue to schedule" presses. |
| 6 | 780-989 | 0:26-0:33 | "Pick a time." | "Choose a day. Your exact address stays private until the pickup starts." | f780-800 schedule screen. f805-830 map pin drops with one bounce. f835-870 unit and street type in. f880 "Tomorrow" selects, f900 "Morning" selects. f915-945 lock icon and caption. f950 "Submit request" presses. f965-989 check mark and "Pickup requested". |
| 7 | 990-1229 | 0:33-0:41 | "A neighbour sees it." | "Collectors see open requests on a live map, as an area only." | f990-1015 camera pulls back to a stylised map. f1015-1060 four area pins appear, 10 frames apart. f1070-1095 one pin selected; card "Kinta, 4 items". f1110 "Claim task" presses. f1125-1150 pill changes to "Claimed". f1160 "Start pickup" presses. f1175-1215 address card unlocks (demo address). f1215-1229 route line draws. |
| 8 | 1230-1439 | 0:41-0:48 | "Proof, then a rating." | "The collector adds a photo. You confirm and rate." | f1230-1260 proof photo card with shutter flash. f1265-1290 pill "Awaiting confirmation". f1300-1360 five stars fill, 10 frames apart. f1370 "Confirm collection" presses. f1385-1420 large check mark; "Completed". f1425-1439 fade. |
| 9 | 1440-1619 | 0:48-0:54 | "Perak, together." | "A public dashboard shows progress, and hides small numbers to protect people." | f1440-1465 dark ink scene, dashboard frame. f1470-1530 unlabelled bars grow, staggered 6 frames. f1530-1560 one area fills on a simple district shape. f1565-1600 note "Fewer than 5 households: hidden". |
| 10 | 1620-1799 | 0:54-1:00 | "Be part of it." | "SnapPick. Keep Perak clean, one snap at a time." | f1620-1645 light scene, logo centres. f1650-1680 headline. f1690-1715 button "Download the app". f1720-1750 small line "Android. A community pilot." f1750-1799 hold still. |

## 5a. Voice-over (recorded first)

### Script v3 (recorded and in the film)

Built on the FYP problem statement (sorting confusion and weak collection in Perak), written to sell: short, spoken, about 85 words (the film is 36 s). British English. Figures appear on screen without citations; the sources are in the report (Yu et al., 2022; Ng et al., 2023).

| # | Part | Voice line | On screen |
|---|---|---|---|
| 1 | Problem | Not sure which bin? In Perak, more than half of us just throw it in the general waste. | **54%** just bin it |
| 2 | Problem | And most of it ends up in landfill. | **82.5%** to landfill |
| 3 | Solution | Meet SnapPick. You snap it, your neighbours pick it. | Logo, then the hero line |
| 4 | Sort | One photo tells you what it is, and whether it can be recycled. Even offline. | Camera, detection, result; "Even offline." |
| 5 | Sort | Quick tips get it ready. | Guide steps ticked off |
| 6 | Collect | Then book a pickup from collectors nearby. | Schedule screen |
| 7 | Collect | Your address stays private until they're on their way. | Lock, then the map with area pins |
| 8 | Collect | Collected. Confirmed. Rated. Done. | Proof photo, stars, "Completed" |
| 9 | Community | And everyone can watch Perak's progress on a public dashboard. | Dashboard cards and districts |
| 10 | Sign-off | SnapPick. Keep Perak clean, one snap at a time. | Logo and slogan only |

**Made:** one take of script v3 in ElevenLabs (Text to Speech, model Eleven v4, voice "Alice - British Female", default stability and similarity), saved as `apps/video/public/voiceover/full.mp3` (37 s). The table after this paragraph is the earlier v2 script, kept for reference. Each line is cut out of the take and placed with a 0.4 s gap, so the long pauses in the take do not slow the film. Start and end times were measured with ffmpeg `silencedetect` and are in `src/timing.ts`; regenerate and remeasure to change a line.

| # | Part | Line |
|---|---|---|
| 1 | Problem | Recycling should be easy. But which bin is right, and who has the time to take it away? |
| 2 | Solution | Meet SnapPick. You snap it, your neighbours pick it. |
| 3 | Feature | Take one photo, and SnapPick recognises each item. |
| 4 | Feature | It works right on your phone, even offline, and tells you when something can't be recycled. |
| 5 | Feature | A short guide shows you exactly how to prepare it. |
| 6 | Feature | Then choose a collection day that suits you. |
| 7 | Feature | Your privacy comes first. Neighbours see only the area on a live map, never your address, until the pickup starts. |
| 8 | Feature | Once it's collected, they add a photo. You confirm, and rate. |
| 9 | Feature | And a public dashboard lets everyone see how Perak residents are choosing to recycle. |
| 10 | Sign-off | SnapPick. Keep Perak clean, one snap at a time. |

The original instructions, kept for a re-record:

1. Create one file per scene from the VO column: `01.mp3` to `10.mp3`. Same voice, speed and settings for all ten. Language: English.
2. Read each line aloud and time it. A scene's line should fit the planned length with a little room; shorten the line rather than speeding up the voice. Scene 1 carries the website's hero line, so it runs about 4 s.
3. Put the files in `apps/video/public/voiceover/`.
4. Write the tool, voice and licence terms into `apps/video/LICENSES.md`.

| Tool | Cost and use | Good for |
|---|---|---|
| **ElevenLabs** | Free plan: no commercial use and credit required; paid plans include a commercial licence ([help centre](https://help.elevenlabs.io/hc/en-us/articles/13313564601361-Can-I-publish-the-content-I-generate-on-the-platform), read the current terms) | the most natural voices, nothing to install |
| **Kokoro-82M** | Free, open weights under Apache-2.0, runs on this computer with Python and espeak-ng ([model card](https://huggingface.co/hexgrad/Kokoro-82M)) | free use without account limits; Claude can generate the files |
| **Your own voice** in Audacity | Free | a student project presented in person |

Terms and prices were checked by web search on 2026-11-27 and can change.

## 6. Feature loops (540 x 1200)

The feature loops are silent: the website plays them muted.

Each loop shows only the phone screen content (the website draws the frame). The first and last 10 frames match, so the loop has no jump.

| Name | Frames | Frame plan | Poster frame |
|---|---|---|---|
| `scan` | 240 | 0-40 camera with bottle; 50 shutter; 60-100 box draws; 100-130 chip; 130-190 result card and safety tick; 200-240 return | 160 |
| `guidance` | 210 | 0-20 guide; 25-65 pour; 70-110 squash; 115-155 cap off; 160-190 button press; 190-210 return | 90 |
| `request` | 210 | 0-30 pin drop; 35-75 address types; 80-110 day and time; 120 submit; 135-185 confirmation; 190-210 return | 100 |
| `collect` | 210 | 0-40 map, pins appear; 55-80 select pin; 90-120 card; 125 claim; 140-190 "Claimed"; 190-210 return | 100 |
| `activity` | 150 | 0-50 "My Requests" list; 55-65 switch to "Claimed Pickups"; 80-120 filter Active, Completed; 125-150 return | 30 |
| `confirm` | 210 | 0-40 proof photo; 50-100 stars fill; 110 confirm; 125-185 completed; 190-210 return | 80 |
| `snapbot` | 270 | 0-40 chat opens; 45-95 question types "Do plastic bottles need caps removed?"; 100-130 typing dots; 135-220 answer appears line by line; 240-270 return | 200 |
| `privacy` | 150 | 0-30 two switches, Photo Backup on, Training off; 45 Training on, notice; 90 Training off, notice; 120-150 return. Name "Aina", **no email shown** | 20 |

For `snapbot`, copy the answer from the app's built-in advice, not from a model call, so it is stable and checkable.

## 7. Project layout

```text
apps/video/
  src/
    Root.tsx            registers hero, hero-vertical and the eight loops
    theme.ts            colours, font, spring settings (section 3)
    timing.ts           the frame ranges of sections 5 and 6, in one place
    components/         Phone, Caption, DetectionBox, Pin, Stars, Chip, Button
    screens/            app screens rebuilt in React
    scenes/hero/        one file per scene 1 to 10
    loops/              one file per feature loop
  public/               logos, demo item photos
  public/voiceover/     01.mp3 to 10.mp3 (made first)
  LICENSES.md           Remotion terms, fonts, voice-over tool, any music
```

## 8. How to ask Claude to build it

One step at a time, checking stills before moving on:

1. "Install the Remotion skill, create `apps/video`, add `theme.ts` and the `Phone` component. Show me one still."
2. "Build the `scan` loop exactly as section 6. Render stills at frames 0, 60, 130 and 239."
3. "Build the other seven loops." Review the posters side by side.
4. "The voice-over files are in `apps/video/public/voiceover/`. Build hero scenes 1 to 5 from section 5, timed to them", then scenes 6 to 10.
5. "Render everything, copy loops and posters into `apps/web/public/`, and check the home page."

## 9. Done means

- [ ] Each hero scene follows its voice-over file, loop frame ranges match section 6, and loops restart without a jump.
- [ ] Every frame passes the content rules of section 4 (check the stills for names, emails, addresses).
- [ ] Captions readable on a phone-sized screen; text contrast at least 4.5:1.
- [ ] Loop files: H.264, 540 x 1200, each under 1 MB. Hero under 12 MB.
- [ ] Videos play in the website preview; reduced-motion visitors still see the poster.
- [ ] `docs/web/WEBSITE_AND_DASHBOARD.md` and the privacy note about demo videos updated.

## Decided (2026-11-27)

- Voice-over, made first, with the same words as on-screen captions.
- English only (the app's text is English).
- The hero film goes at the top of the home page. It starts muted with captions and has a sound button, because browsers block autoplay with sound.
