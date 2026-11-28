# Video style reference

**Covers:** the look, pacing and motion the SnapPick hero film should follow, measured from a video the project owner chose.
**Does not cover:** what our film says and may show; that is in [MARKETING_VIDEO_PLAN.md](./MARKETING_VIDEO_PLAN.md).
**Precedence:** for look, motion and pacing, this file wins over the plan. For wording, privacy and honesty, the plan's content rules win.

## 1. The reference

| | |
|---|---|
| Video | <https://youtu.be/VwxpmC4zhqo>, a product launch film for a banking app, made by the agency Burnwe |
| Length | 44.06 s |
| Picture | 1920 x 1080, 25 fps (about 1100 frames) |
| Sound | continuous voice-over (about 90 words, roughly 2 words per second) over music |

**How it was studied (2026-11-27):** frames every 0.25 s for the whole film, plus every frame (0.04 s) around most scene changes, and YouTube's automatic transcript. **The audio was not listened to:** nothing here describes the music, sound effects or the voice's tone. Easing curves are judged by eye from frames.

**Borrow the style, not the content.** Do not copy its logo, wording, photos, 3D art or claims.

## 2. What makes it look the way it does

1. **One idea per shot, about 2 to 3 seconds each.** No shot sits still: something always drifts, scales, types or is tapped.
2. **Bright, airy canvas.** Off-white with soft out-of-focus colour clouds (periwinkle blue, a little warm pink, deep blue in one corner). The clouds move slowly.
3. **Two dark moments** break the brightness: a wall of phones on navy, and a near-black scene with glossy blue light ribbons.
4. **The interface is the hero.** Real app screens, cut into floating cards, tilted phones in perspective, and close crops. No cartoon illustrations.
5. **Frosted glass.** Cards are translucent white with a thin light border and a wide soft shadow.
6. **A visible finger.** A small round dot (black on light, white on dark) glides to a control and taps it; the control reacts.
7. **Sparse type.** At most one short sentence on screen, centred or beside the phone, in the same words as the voice.
8. **The brand arrives twice:** the app icon builds early (about 5 s), and the logo assembles from rings at the end.

## 3. Shot list (measured)

Times in seconds; "f30" is the start frame at our 30 fps.

| # | Time | f30 | Role | What is on screen and how it moves | Out |
|---|---|---|---|---|---|
| 1 | 0.00-4.65 | 0 | Problem | Fades up from near-white. A grid of faded glass UI cards drifts sideways; colour clouds grow in. One centred sentence types on in the first 0.65 s and holds. From about 3 s the cards wash out to white. | cards dissolve |
| 2 | 4.66-6.27 | 140 | Meet the app | App icon: a plain navy square appears, its mark draws in with a white-to-blue light over about 0.5 s; the name fades in under it; a tall white card rises behind. | card morphs into a phone |
| 3 | 6.28-9.55 | 188 | Positioning | The phone screen fills the card, then slides from centre to the right third in about 0.4 s. A two-weight headline (bold line, lighter lines) types on the left, in time with the voice. | hard cut to dark |
| 4 | 9.56-13.95 | 287 | Variety | Navy wall of many phones, light and dark screens, in tilted columns scrolling slowly. From about 11.8 s one phone comes forward and its user avatar and widgets swap about every 0.75 s. | hard cut to light |
| 5 | 13.96-16.15 | 419 | Control: invite | Close crop of a menu card on colour clouds. Headline types across the top. The finger dot travels to one button; the button turns accent orange. | push into the tap |
| 6 | 16.16-18.59 | 485 | Control: reorder | A settings list as three floating rows. The finger drags one row up; rows lift with bigger shadows and swap places; then the finger taps "Save". | hard cut to black |
| 7 | 18.60-21.15 | 558 | Result (premium) | Near-black. A phone in 3D tilt, slowly rotating, with glossy ribbons moving behind. A card slides out of the screen in depth. | cut closer |
| 8 | 21.16-23.59 | 635 | Detail | Closer, tilted crop of the same dark phone; the finger switches items off and on, then taps "Save". | hard cut to light |
| 9 | 23.60-26.15 | 708 | People | Round avatars and dozens of UI cards fly in from the edges to surround a centred sentence that builds in two parts. The whole group keeps zooming out slowly. | hard cut |
| 10 | 26.16-27.67 | 785 | One switch | Bottom half of a phone, a toggle beside it. The finger flips it and the screen and background turn from light to dark within a few frames. | hard cut to light |
| 11 | 27.68-31.99 | 830 | Praise | A headline at the top; a very large phone seen at an angle with a card design changing on it (to about 30 s). Then the phone stands left of centre and three single words replace each other on the right, about 0.75 s each, while the screen shows a matching action. | button press, cut |
| 12 | 32.00-34.19 | 960 | Claim | Only text on clouds. The brand name appears large, shrinks to sentence size over about 0.75 s, and the rest of the sentence types after it. | hard cut |
| 13 | 34.20-37.45 | 1026 | Montage | A tilted grid of app cards scrolling, with two circular portraits and finger dots moving over it. | cut |
| 14 | 37.46-40.09 | 1124 | Call to action | Store listing: headline, app icon, install button. The finger taps; the button shows a spinner, then "Open". | cut |
| 15 | 40.10-44.06 | 1203 | Sign-off | Logo wordmark first; arc segments spin in and lock into the icon over about 1.8 s; slogan types underneath. Holds still for the last 2 s on flat off-white. | end |

**Rhythm:** problem (0-5 s), product (5-14 s), control (14-24 s), comfort and quality (24-32 s), claim and call to action (32-44 s).

## 4. Motion recipes for Remotion (30 fps)

| Recipe | How |
|---|---|
| **Gradient type-on** | Reveal letter by letter, left to right. The newest 4 to 5 letters are tinted accent then deep primary, settling to ink. A short line takes about 0.6 s (about 2 letters per frame); longer headlines follow the voice. Fade each letter in over 3 to 4 frames; no bounce. |
| **Quick slide** | Phone or text moves to a new position in 10 to 14 frames, fast start, soft landing: `spring({damping: 200})` or `Easing.bezier(0.2, 0.8, 0.2, 1)`. |
| **Constant drift** | Every shot also scales 1.00 to about 1.05, or pans slowly, for its whole length. |
| **Hard cut** | The default between sections. No fade; cut on a voice phrase or beat. Contrast sells it (light to dark and back). |
| **Morph** | Within a section, one element becomes the next (icon card into phone). |
| **Floating card lift** | Dragged card scales to 1.03 to 1.05, shadow grows, neighbours slide into the gap in about 8 frames. |
| **Finger dot** | 18 to 24 px circle. Travels on an eased path in 12 to 18 frames; on tap it shrinks to 0.8 for 3 frames and the target changes colour at the same moment. |
| **Fly-in cloud** | 20 to 40 cards start outside the frame, arrive staggered 1 to 2 frames apart, then keep zooming out slowly. |
| **Word swap** | One word beside the phone, replaced every 22 to 24 frames, with a screen action for each. |
| **Logo assembly** | Arc segments rotate and scale into place over about 50 frames, then a still hold of at least 60 frames. |
| **Colour clouds** | 3 or 4 large circles with 120 to 200 px blur on off-white, moving a few pixels per frame. |
| **Frosted card** | White at 55 to 75 % opacity, `backdrop-filter: blur(20px)`, 1 px white border, radius 24 px, shadow `0 30px 80px rgba(24, 62, 72, 0.18)`. Check that the blur renders the same in a still as in the studio. |
| **3D phone** | CSS `perspective(1800px) rotateX() rotateY() rotateZ()`, rotating a few degrees over the shot. |
| **Light ribbons** | The reference's glass ribbons are 3D renders. Use blurred, glowing SVG curves on near-black instead; do not attempt to copy them. |

## 5. SnapPick's version

Same grammar, our colours (plan section 3): primary `#19806d`, primary dark `#126253`, ink `#183e48`, off-white `#f5f7f2`, amber `#e7b73e` as the type-on tint. Clouds: soft teal, a little amber, ink blue in one corner. Dark scenes: ink to near-black.

| Our voice file | Reference shots to follow | Idea |
|---|---|---|
| `01` | 15 (short form), 12 | Logo leaf assembles quickly, then the website's hero line "You Snap It, Your Neighbors Pick It" types on, "Snap" and "Pick" in primary |
| `02` | 1 | Faded glass cards of bottles, bags and boxes drift; sentence types on; wash to white |
| `03` | 2, 3 | App icon builds, card morphs into a phone, camera takes the photo, detection box draws, headline beside it |
| `04` | 7 | Dark scene: tilted phone, offline result, one honest "General waste" result card slides out |
| `05` | 5, 6 | Guide steps as floating rows; finger taps through them |
| `06` | 8, 10 | Schedule screen close-up; finger picks a day; a lock closes over the address |
| `07` | 4, 13 | Wall of app screens, then forward to the map with area pins |
| `08` | 14 | Proof photo arrives, finger taps five stars and "Confirm" |
| `09` | 9 | Cards and unlabelled bars fly in around the sentence |
| `10` | 15 | Logo assembles, the slogan types underneath, then a still hold |

**Length:** the reference feels quick because shots are short. Time each scene to its voice file with about 0.2 s of air, and split any scene longer than 4 s into two shots. Expect roughly 45 to 55 s rather than exactly 60.

**Change, because SnapPick is different or the plan forbids it:**

| In the reference | In ours |
|---|---|
| Photos of people | Initials or icon avatars only |
| Light and dark mode switch | The app has no dark mode: do not show one |
| "First" style claims | None; say only what the product does |
| A real app store listing and install button | "Download the app, Android, community pilot" on our own button; no store badge until the app is published |
| Real account figures | Seeded or invented values; no email address |

Screens are rebuilt as React components from [app-screens/](./app-screens/), so they stay sharp at close crops. The wall and montage shots need more screens than those eight: build variants of the same components, not made-up features.

## 6. Check each draft against this

- [ ] No shot is motionless, except the final hold.
- [ ] No shot runs longer than about 4.5 s.
- [ ] At most one short sentence on screen, matching the voice.
- [ ] At least two light-to-dark contrasts, on hard cuts.
- [ ] Every tap has a visible finger dot and a reaction.
- [ ] Stills at each shot's middle frame compared side by side with section 3.
