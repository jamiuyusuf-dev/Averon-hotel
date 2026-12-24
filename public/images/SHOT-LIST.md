# AVERON: photo shot list (25 images + 1 optional video)

Generate these, save each with the **exact filename**, and put it in the folder shown. The site finds them by name. No code changes. Missing files just keep the illustrated placeholder, so you can add them in batches.

Do them in this order. The first 7 change how the site feels the most.

## 0. Rules that make them look like one hotel
1. Paste the **STYLE LINE** (below) at the end of every prompt. It keeps colours and mood consistent.
2. Set the **aspect ratio** in your tool (the ratio column). A wrong ratio gets cropped badly.
3. **No people, no text, no logos.** AI makes faces, hands and signs look wrong, and empty rooms look more luxurious anyway.
4. Generate 4 versions of each and pick the best. Reject any with warped furniture, extra legs on chairs, melted lamps or odd windows. Zoom in before you choose.
5. Save as **.jpg**, about **2000 px on the long side**, and compress to **under 400 KB** (free at squoosh.app). Heavy photos make the site slow on phones.
6. Tools that work well: Midjourney, Google Gemini / Imagen, ChatGPT image generation, Ideogram, Flux. Any of them is fine.

**STYLE LINE** (copy this to the end of every prompt):
> editorial luxury hotel photography, warm natural light, colour palette of deep forest green, champagne gold, ivory linen and natural timber, subtle Nigerian design details such as hand-woven textiles and carved wood, photorealistic, shot on 35mm lens, soft shadows, shallow depth of field, no people, no text, no logos, no watermark

---

## 1. Hero (most important)

| File | Folder | Ratio / size | Where |
|---|---|---|---|
| `hero.jpg` | `public/images/` | 16:9 · 2400×1350 | Home page background |
| `hero.mp4` *(optional)* | `public/images/` | 16:9 · 1920×1080 · 6–10 s loop · under 6 MB | Replaces the photo with moving video |

When `hero.jpg` exists, the 3D tunnel is replaced by your photo with a slow zoom, and soft gold light drifts over it. Add `hero.mp4` as well and the video plays instead (the photo is its poster and the fallback on phones that save data).

**Prompt, hero.jpg:**
> Wide cinematic exterior of a modern boutique luxury hotel in Lagos at golden hour, warm timber and stone facade with tall arched windows glowing amber, a calm lagoon in the foreground reflecting the lights, palm trees, a long dark-green infinity pool leading toward the building, deep teal evening sky. The left third of the frame is calm and uncluttered (empty sky and water) so white text can sit there. Subject in the right two thirds. [STYLE LINE]

**Optional hero.mp4:** upload `hero.jpg` to an image-to-video tool (Runway, Kling, Luma, Google Veo) with:
> Very slow cinematic push-in toward the hotel, gentle ripples on the water, lights flickering warmly, clouds drifting. No camera shake, no people, loops smoothly.

Choose the option that makes the **first and last frame match** if your tool offers it, so the loop doesn't jump.

---

## 2. Rooms (5 images)

All **3:2 landscape, 2000×1333**, shot straight on from the foot of the bed or the room's corner, with some floor and ceiling visible (the site crops them differently for cards and the big banner).

| File → `public/images/rooms/` | Prompt (add STYLE LINE) |
|---|---|
| `classic-room.jpg` | Calm hotel bedroom, 28 sqm, king bed with crisp ivory linen and a champagne-gold throw, warm timber headboard, small writing desk, large window with sheer curtains looking onto a green courtyard garden, soft morning light. |
| `deluxe-city-view.jpg` | Hotel bedroom with floor-to-ceiling windows showing the Lagos Victoria Island skyline at dusk, king bed, reading corner with a velvet armchair, marble-topped side tables, brass lamps glowing. |
| `executive-suite.jpg` | Hotel suite living area with a large sofa in muted brown leather, dining table for four, work desk, open door to the bedroom beyond, big lagoon-view window, warm lamps, layered rugs. |
| `lagoon-terrace-suite.jpg` | Hotel suite seen from inside looking out through open glass doors to a private furnished terrace over a calm lagoon at sunset, cushioned lounge chairs, a small table with fruit, sheer curtains moving, golden light. |
| `presidential-residence.jpg` | Grand penthouse living room on the 18th floor, panoramic windows over a night city skyline, long sofa, statement chandelier, dining table with eight chairs, marble floor, art on the walls, dark green and gold palette. |

---

## 3. Experiences (4 images)

All **4:5 portrait, 1600×2000**. They appear tall and narrow, so keep the subject centred.

| File → `public/images/experiences/` | Prompt (add STYLE LINE) |
|---|---|
| `dining.jpg` | Intimate hotel restaurant at dinner service, open fire grill glowing in the background, a wooden table set with white plates, a candle and a dish of smoked jollof rice with grilled fish, warm pendant lights. |
| `pool.jpg` | Rooftop infinity pool at golden hour, dark green tiles, white cabanas with cushions, lounge chairs, the Lagos skyline in soft haze behind, a bar with warm lights in the distance. |
| `spa.jpg` | Quiet luxury spa room, a heated plunge pool with steam rising, smooth stone and timber walls, folded white towels, a lit candle, a single tall window with soft daylight. |
| `events.jpg` | Elegant empty hotel ballroom set for a wedding reception, round tables with ivory linen and gold-rimmed glassware, tall floral arrangements, a grand arched ceiling, warm chandeliers. |

---

## 4. Big feature images (3)

| File | Folder | Ratio / size | Prompt (add STYLE LINE) |
|---|---|---|---|
| `lobby.jpg` | `public/images/` | **3:4 portrait**, 1500×2000 (shown inside an arch shape) | Grand hotel lobby with a tall arched doorway at the centre, a gold-edged arched ceiling, polished stone floor with reflections, a low sculptural reception desk in carved timber, warm chandelier glow. Symmetrical, centred. |
| `terrace.jpg` | `public/images/` | **4:5 portrait**, 1600×2000 | Hotel terrace at sunset above a calm lagoon, rattan lounge chairs with ivory cushions, a low table with two glasses, glowing sun low over the water, soft haze. |
| `about.jpg` | `public/images/` | **4:5 portrait**, 1600×2000 | Lagos Victoria Island skyline across the water at blue hour, a few lit towers, a long wooden jetty in the foreground, warm gold reflections on the lagoon. |

---

## 5. Gallery (12 images)

Save as `1.jpg` … `12.jpg` in `public/images/gallery/`. The **number** decides the position and shape, so match the ratio.

| File | Ratio | Subject (add STYLE LINE) |
|---|---|---|
| `1.jpg` | 4:3 | Classic hotel room, bed and window, morning light (a different angle from the room image) |
| `2.jpg` | **3:4** | Rooftop pool at golden hour, shot from the water's edge looking up the pool |
| `3.jpg` | 4:3 | Restaurant table overhead: grilled fish, plantain, jollof rice, a candle and a glass |
| `4.jpg` | **3:4** | Hotel lobby, arched ceiling and chandelier seen from below |
| `5.jpg` | 4:3 | Executive suite living room with sofa and work desk |
| `6.jpg` | 4:3 | Spa treatment room with massage table, folded towels, stones and a candle |
| `7.jpg` | **3:4** | Terrace suite balcony, two chairs facing the lagoon at sunset |
| `8.jpg` | 4:3 | Victoria Island skyline at dusk across the lagoon |
| `9.jpg` | 4:3 | Penthouse bedroom with panoramic night view, large bed, dark green and gold |
| `10.jpg` | **3:4** | Private dining room, long table with candles, warm low light |
| `11.jpg` | 4:3 | Rooftop pool in the morning, empty loungers, soft blue light |
| `12.jpg` | 4:3 | Hotel entrance at night, arched glowing doorway, lantern lights, wet stone driveway |

---

## 6. Check before you publish
- **Be honest with real guests.** AI photos of rooms that don't exist can mislead guests, and in many places it breaks advertising rules. They're fine to use now as a design preview and for mood shots (hero, lobby, terrace, skyline). For a **real hotel**, replace the **room images** and the **gallery** with real photographs before the site goes live. Tell the client this clearly.
- Open the site on your phone and check the hero text is easy to read over the photo. If a photo is too bright, make it a little darker in any photo editor.
- Keep total image size small. The site loads faster and ranks better.
