# Preparation guides, animations and SnapBot

**Covers:** the preparation guide shown after a scan (one page per material), how the guide animations are built and played, and SnapBot, the recycling chat assistant, including what the server does with each question.
**Does not cover:** how items are detected ([SCANNER_AND_DETECTOR.md](./SCANNER_AND_DETECTOR.md)), pickups ([PICKUP_MARKETPLACE.md](./PICKUP_MARKETPLACE.md)) or the edge function platform and secrets ([../architecture/BACKEND_AND_SECURITY.md](../architecture/BACKEND_AND_SECURITY.md)).

Source: `apps/mobile/src/lib/guidance/`, `apps/mobile/src/components/guidance/`, `apps/mobile/assets/animations/`, the guidance step of `app/(tabs)/scan.tsx`, and `supabase/functions/snapbot-chat/index.ts`.

## The preparation guide

After the person presses Continue on the review screen, the Scan tab moves to its **guidance** step: one swipeable page for each **distinct material** among the items that were not removed (if none, a plastic page is shown). A page shows:

- a badge (**Recyclable** or **Not for pickup**) and the title "How to prepare *X*" (or "How to dispose *X*" for food waste and general waste);
- a one-line description of what the class includes;
- the **animation** (16:9, full card width);
- **three numbered preparation steps** with a short detail each;
- an **Important note** (for example, bottles that held pesticide or motor oil are not accepted; batteries, e-waste and chemicals are hazardous).

The guide text lives in `lib/guidance/recyclingGuides.ts` (`RECYCLING_GUIDES`, one entry per detector label; `getRecyclingGuide` falls back to general waste for an unknown name). A comment in that file states the rule: **guide notes must agree with the pickup rules** in `lib/detector/rules.ts`, which decide eligibility. Each entry also holds `afterPickup` (what happens to the material after collection) and `snapBotSuggestions` (three sample questions); the guide screen **does not show either today** (the unit test only checks that three suggestions exist), so treat them as spare data.

The bottom button depends on the page: **Next Guide** until the last page, then **Choose a Pickup Time** (when at least one item is eligible) or **Done** (when none is). The last step is disabled until the person has swiped through every page (`maxViewedGuideIndex`), so every guide is seen. Choosing a pickup time opens the Schedule step ([PICKUP_MARKETPLACE.md](./PICKUP_MARKETPLACE.md)).

## How the animations work

All six materials are acted out inside the app; nothing is a video file.

| Piece | File | Job |
|---|---|---|
| Sprites | `assets/animations/<class>/*.png` (plastic, glass, metal, paper, food_waste, general_waste) and `components/guidance/guideSprites.ts` | Cut-out illustrations with transparent backgrounds: containers, items, caps, bags, a front-wall layer per container (`<container>_front.png`) and a liquid layer per container made from its own interior so it lines up exactly. |
| Scene model | `lib/guidance/pourScene.ts` | A scene is a list of layers drawn back to front: sprites that can fade, items, caps and lids, pours, plain bars. Helpers `pourItem` (open it, pour it out) and `dropItem` (drop it in, optionally folded flat) build the repeated actions. |
| Timelines | `lib/guidance/<class>Timeline.ts` | One per material: the keyframes (position, rotation, scale, opacity over time) for each item. |
| Keyframe maths | `lib/guidance/sceneTimeline.ts` | `track`, `constant`, `sample` with `linear`, `in`, `out` and `inOut` easing. |
| Pour shapes | `lib/guidance/pourShapes.ts` | The falling jet and the puddle as `react-native-svg` paths: the stream leaves the mouth, curves down, narrows and ripples, and lands in a smooth, irregular puddle. |
| Player | `components/guidance/GuideScene.tsx`, `RecyclingAnimation.tsx` | One looping Reanimated clock moves every layer by sampling its tracks. |

What each material shows: **plastic** (bottle, tub and cup are opened, poured out, squashed and dropped into a bag, then a carrier bag floats in), **glass** (three containers have their caps or lids set aside, are poured out and lowered whole into an open basin), **metal** (a can, a tin and a foil tray are poured out, crushed and dropped into one recycling bag), **paper** (newspaper, office paper and a magazine stack up on the left; cardboard boxes are folded flat and stacked on the right), **food waste** (scraps drop into a compost bag) and **general waste** (rubbish goes into a black bag, which is tied, lifted and dropped into a wheelie bin).

Behaviour notes:

- Because every frame comes from the same images and keyframes, **items never change shape or refill** between loops.
- Only the **visible page** plays, and it restarts from step 1 when it comes into view (`playing={isVisiblePage && step === 'guidance'}`).
- With the phone's **reduce-motion** setting on, the animation shows a still frame (`useReducedMotion`).
- The front-wall layer is drawn over the items, so items go into the opening and sink behind the front rim instead of passing behind the whole container.
- Unit tests in `lib/guidance/guideScenes.test.ts` and `pourShapes.test.ts` check the geometry: where the pour lands, the gap above the container, that liquid only goes down, that glass is never squashed, that paper stacks rest on each other and where every item ends up. They test positions in the data, not how the animation looks on screen.

## SnapBot

SnapBot is a short-answer recycling assistant (English or Bahasa Melayu). It answers questions about sorting, preparing and composting; it is told never to advise putting batteries, e-waste, chemicals, paint, motor oil, fluorescent bulbs or medical sharps into recycling or community pickup.

**Where it appears:** a card on the **Home** tab opens `SnapBotModal`. In the current code the modal is opened only from Home, without an item class, so it greets generically and shows four fixed starter questions (`DEFAULT_SUGGESTIONS` in `SnapBotModal.tsx`). The component can take an `itemClass`, but no screen passes one yet. Input is limited to 400 characters. The conversation exists only while the modal is open; nothing is saved.

```mermaid
flowchart TD
  ask["Person sends a question"] --> client["askSnapBot in lib/guidance/snapbot.ts"]
  client --> fn["Edge function snapbot-chat (signed-in users only)"]
  fn --> ok{"Valid, and last message from the user?"}
  ok -- "No" --> err["Error reply"]
  ok -- "Yes" --> one{"Only one user message?"}
  one -- "Yes" --> cache{"Answer in instruction_cache?"}
  cache -- "Yes" --> reply["Reply (source: cache)"]
  cache -- "No" --> limit
  one -- "No, follow-up" --> limit{"Under 30 model calls this hour for this user?"}
  limit -- "No" --> tooMany["429: asking too often"]
  limit -- "Yes" --> model["Call the language model (low temperature, short answer)"]
  model --> save["Store a single-turn answer in the cache for 14 days"]
  save --> reply2["Reply (source: openai)"]
  fn -. "any failure" .-> fb["Built-in safe answer (source: fallback)"]
  client -. "network or function error" .-> local["Local fallback text in snapbotCore.ts"]
```

**On the phone** (`lib/guidance/snapbot.ts`): `askSnapBot` calls the `snapbot-chat` edge function with the conversation and the optional item class. If the call fails, or the reply has no text, it returns a **local keyword-based answer** (`getLocalRecyclingFallback` in `snapbotCore.ts`: pizza boxes and grease, caps and lids, rinsing, receipts, batteries and bulbs, otherwise a general tip). So SnapBot always answers something, even offline; the offline answers are canned, not generated.

**On the server** (`supabase/functions/snapbot-chat/index.ts`), per request:

1. **Signed-in users only**: the bearer token is checked with `auth.getUser`; otherwise 401.
2. **Only the person's own messages are used.** Of the last 6 turns, any turn the client labels `assistant` is **ignored**, because a client could forge assistant turns to steer the model or poison the shared cache. Each user message is cut to 1,000 characters. The last message must come from the user.
3. **Item context** (the optional item class) is cleaned: control characters and quotes are replaced by spaces and it is cut to 100 characters, because it goes into the system prompt and the cache key.
4. **Cache:** only a **single-turn** request (exactly one user message) can read or write the shared `instruction_cache`. The key is a hash of the normalised question and the item context only: **no user id, no photo, no location** is part of it. Cached answers expire after 14 days. A request with earlier turns never touches the cache, because the key would not cover them.
5. **Rate limit:** at most **30 language-model calls per user per hour**, counted in the `llm_usage` table (cache hits are free). Over the limit the function returns HTTP 429 ("You are asking SnapBot too often"). A slot is reserved before the model call and completed with token counts afterwards.
6. **Model call:** a fixed system prompt, low temperature (0.2) and at most 250 tokens, so answers stay short and cacheable. The reply says which `source` produced it (`cache`, `openai` or `fallback`).
7. **Failures** (no service key, usage count error, model error, empty reply) return a built-in safe fallback answer instead of an error.

The OpenAI key stays in Supabase secrets; it is never in the app. Privacy rules for prompts: the system prompt tells the model never to request personal coordinates, addresses, phone numbers or identities, and the app sends only the typed question and the item class: no user id, photo, note or location ([../architecture/PRIVACY.md](../architecture/PRIVACY.md)).

## Not verified here

Written from the code. The animations were not played on a phone for this write-up, the unit tests were not run, and the edge function was not called. The model name and the exact fallback wording are in the function source and may change.
