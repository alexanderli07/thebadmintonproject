/* ---------- Journal posts ----------
   The newest post goes first. Each post shows in full on journal.html and the
   newest three show on the home page. To add one, copy a block and fill it in.
   tag: "Tournament" (how we competed), "Our events" (events we run), "Academy".
   facts (optional): short label and value pairs shown as a small list. */
window.TBP_POSTS = [
  {
    id: "canada-la-2026",
    date: "2026-12-19",
    tag: "Tournament",
    title: "Round of 16, twice in two weeks",
    summary: "Eesan and Sankeerth reached the Round of 16 in men's doubles at back-to-back international tournaments in Markham and Los Angeles.",
    body: ["Eesan and Sankeerth played two international tournaments back to back in men's doubles and made the Round of 16 at both."],
    facts: [
      ["Canadian International Challenge", "Markham, Dec 1 to 6"],
      ["LA International Series", "Los Angeles, Dec 8 to 13"],
      ["Result", "Round of 16 at both"]
    ]
  },
  {
    id: "winter-clash-2027",
    date: "2026-12-19",
    tag: "Our events",
    title: "Winter Clash 2027",
    summary: "Our junior tournament is back at BNM in Etobicoke on January 30 and 31.",
    body: ["Our junior tournament is back, with a group stage, playoffs, medals and cash prizes."],
    facts: [
      ["When", "Jan 30 and 31, 2027"],
      ["Where", "BNM, Etobicoke"],
      ["Sign up by", "Jan 24"]
    ],
    link: { href: "winterclash/", label: "See Winter Clash" }
  }
];
