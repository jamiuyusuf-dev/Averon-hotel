/* Photos from Unsplash (free under the Unsplash License). Each key is the local file the site looks for.
   Priority for every slot:  1) your own file in /public/images (if it exists)  2) the Unsplash link below  3) the illustrated placeholder.
   To use your own photo for a slot, just add the file with that name. To swap an Unsplash photo, change its "id" (the photo-… part of an images.unsplash.com link). */
(function () {
  const U = (id, by, page) => ({ id, by, page: "https://unsplash.com/photos/" + page });
  window.AVERON_REMOTE = {
    "/images/hero.jpg":                       U("photo-1758448756167-88dc934c58e4", "Aalo Lens", "luxury-infinity-pool-at-sunset-with-lounge-chairs-KgybDitNR18"),
    "/images/rooms/classic-room.jpg":         U("photo-1619810230359-b2c2f61c49cd", "Albert Vincent Wu", "white-bed-linen-on-bed-5LNoiVdL9SI"),
    "/images/rooms/deluxe-city-view.jpg":     U("photo-1683219390820-02c6fc5243ec", "Kevin Snow", "a-view-of-a-city-from-a-bedroom-window-Pvyue6LixGY"),
    "/images/rooms/executive-suite.jpg":      U("photo-1623350782882-dc5d6674b76e", "Benjamin R.", "a-living-room-with-a-couch-and-a-table-b6KYKsKpa6w"),
    "/images/rooms/lagoon-terrace-suite.jpg": U("photo-1677177947418-cbc3df281457", "Igor Sporynin", "the-sun-is-setting-over-the-ocean-from-a-balcony-UmVxHMcAb6Y"),
    "/images/rooms/presidential-residence.jpg": U("photo-1688933758128-83d40ab10b4e", "Javier Vinals", "a-living-room-with-a-large-window-overlooking-a-city--PlfpOk6VKs"),
    "/images/experiences/dining.jpg":         U("photo-1718578061045-b17fe1dbbd77", "Jahanzeb Ahsan", "a-dimly-lit-restaurant-with-empty-tables-and-chairs-VQsV9yDspnw"),
    "/images/experiences/pool.jpg":           U("photo-1762254794468-1fb6fa893f73", "Tommaso Ubezio", "infinity-pool-at-dusk-with-palm-trees-and-ocean-UA0p9yPn-QQ"),
    "/images/experiences/spa.jpg":            U("photo-1759216852954-88e547b8e01f", "HUUM", "steam-rising-from-hot-stones-in-a-sauna-r40lp9uoGnA"),
    "/images/experiences/events.jpg":         U("photo-1768851142332-75f3d1b47452", "Matt Benson", "elegant-banquet-hall-set-for-an-event-with-round-tables-cQxEJoQZ_-E"),
    "/images/lobby.jpg":                      U("photo-1742844552264-71e01c8dd7c0", "Zoshua Colah", "elegant-hotel-lobby-with-a-beautiful-view-FKRxSxVUtM8"),
    "/images/terrace.jpg":                    U("photo-1683965818812-09d02c071845", "Kendrick Fernandez", "a-table-and-chairs-on-a-balcony-overlooking-the-ocean-Egq0K-z862U"),
    "/images/about.jpg":                      U("photo-1618828665347-d870c38c95c7", "Nupo Deyon Daniel", "city-skyline-under-blue-sky-during-daytime-9ySEZ-ugtJA"),
    "/images/gallery/1.jpg":                  U("photo-1770232274485-b35ee5092cbe", "Andrea Davis", "a-cozy-bedroom-with-a-king-size-bed-and-blue-accents-A0-Gkbema_w"),
    "/images/gallery/2.jpg":                  U("photo-1758448756167-88dc934c58e4", "Aalo Lens", "luxury-infinity-pool-at-sunset-with-lounge-chairs-KgybDitNR18"),
    "/images/gallery/3.jpg":                  U("photo-1750943082452-c714763f73b2", "Tommaso Ubezio", "a-chef-presents-a-beautifully-plated-dish-6jVutqtcgQs"),
    "/images/gallery/4.jpg":                  U("photo-1759177715489-74112089de1a", "Nejc Soklič", "grand-hotel-lobby-with-ornate-columns-and-colorful-sculpture-YzWmXSlTjWg"),
    "/images/gallery/5.jpg":                  U("photo-1758298030677-93e545d69a64", "JIEUN KWON", "elegant-living-room-with-fireplace-and-ornate-chandelier-h3azXXxbGgo"),
    "/images/gallery/6.jpg":                  U("photo-1620733723572-11c53f73a416", "Mediamodifier", "reed-diffuser-with-candles-and-towel-W7AyAs7azHc"),
    "/images/gallery/7.jpg":                  U("photo-1677177947418-cbc3df281457", "Igor Sporynin", "the-sun-is-setting-over-the-ocean-from-a-balcony-UmVxHMcAb6Y"),
    "/images/gallery/8.jpg":                  U("photo-1687941875503-a1f8826796fb", "Bro Takes Photos", "a-view-of-a-city-skyline-at-night-zrZeLY7H6kM"),
    "/images/gallery/9.jpg":                  U("photo-1688933758128-83d40ab10b4e", "Javier Vinals", "a-living-room-with-a-large-window-overlooking-a-city--PlfpOk6VKs"),
    "/images/gallery/10.jpg":                 U("photo-1718578061045-b17fe1dbbd77", "Jahanzeb Ahsan", "a-dimly-lit-restaurant-with-empty-tables-and-chairs-VQsV9yDspnw"),
    "/images/gallery/11.jpg":                 U("photo-1762254794468-1fb6fa893f73", "Tommaso Ubezio", "infinity-pool-at-dusk-with-palm-trees-and-ocean-UA0p9yPn-QQ"),
    "/images/gallery/12.jpg":                 U("photo-1761778364718-a19ee94c1209", "Albert Stoynov", "elegant-hotel-entrance-at-night-with-blurred-traffic-d_qcnd3CB20"),
  };
  /* extra photos for each room's gallery: /images/rooms/<slug>-2.jpg ... -6.jpg. Add your own files with those names and they are used first.
     (These reuse the photos above until you add more. Swap any id for another Unsplash photo.) */
  const R = window.AVERON_REMOTE, g = n => R["/images/gallery/" + n + ".jpg"], r = n => R["/images/rooms/" + n + ".jpg"];
  const extra = {
    "classic-room": [g(1), g(6), r("deluxe-city-view"), R["/images/lobby.jpg"]],
    "deluxe-city-view": [g(1), g(6), r("classic-room"), R["/images/terrace.jpg"]],
    "executive-suite": [g(5), g(1), g(6), r("deluxe-city-view")],
    "lagoon-terrace-suite": [R["/images/terrace.jpg"], g(1), g(6), g(11)],
    "presidential-residence": [g(5), g(1), g(6), g(8)]
  };
  Object.entries(extra).forEach(([slug, list]) => list.forEach((v, i) => { R["/images/rooms/" + slug + "-" + (i + 2) + ".jpg"] = v; }));
})();
