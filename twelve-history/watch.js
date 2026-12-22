// Plays the YouTube quotes on this page in a dialog, starting at the quote. A quote needs only a link to the video:
//
//   <blockquote>
//     <p>“The quote.”</p>
//     <footer>Ramsey, <cite>The Ramsey Show</cite>, May 1, 2024.
//       <a class="video-link" href="https://youtu.be/VIDEO_ID?t=754" data-title="The video’s title">Watch at 12:34</a></footer>
//   </blockquote>
//
// The link can be any address YouTube gives out: from the address bar, the Share button, a Short or a live show.
// Nothing loads from YouTube until a reader clicks. Without this script, or on a Command-, Ctrl- or Shift-click, the
// link goes to YouTube.

const dialog = document.querySelector("#watch");
const title = dialog.querySelector(".bb-dialog__title");
const player = dialog.querySelector(".watch-player");
const quote = dialog.querySelector(".watch-quote");
const onYouTube = dialog.querySelector(".watch-source a");

/** The video in a YouTube link and the second it starts at, or null for any other link. */
function videoIn(href) {
  const url = new URL(href);
  const host = url.hostname.replace(/^(www|m)\./, "");
  let id;
  if (host === "youtu.be") id = url.pathname.slice(1);
  else if (host === "youtube.com")
    id = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:live|shorts|embed)\/([^/]+)/)?.[1];
  if (!/^[\w-]{11}$/.test(id ?? "")) return null;
  return { id, start: seconds(url.searchParams.get("t") ?? url.searchParams.get("start") ?? "") };
}

/** YouTube writes a start time as 754, 754s or 12m34s. */
function seconds(time) {
  const [, h = 0, m = 0, s = 0] = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(time) ?? [];
  return 3600 * h + 60 * m + Number(s);
}

function open(link, { id, start }) {
  title.textContent = link.dataset.title || "Video";
  onYouTube.href = link.href;

  const words = link.closest("blockquote")?.querySelectorAll(":scope > p") ?? [];
  quote.replaceChildren(...Array.from(words, (p) => p.cloneNode(true)));
  quote.hidden = !words.length;

  const frame = document.createElement("iframe");
  frame.title = title.textContent;
  frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  frame.referrerPolicy = "strict-origin-when-cross-origin"; // YouTube won’t play for a page that hides its address
  frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&start=${start}`;
  player.replaceChildren(frame);
  dialog.showModal();
}

document.addEventListener("click", (e) => {
  const link = e.target.closest?.("a.video-link");
  if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const video = videoIn(link.href);
  if (!video) return;
  e.preventDefault();
  open(link, video);
});

dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close(); // a click on the backdrop closes it
});
dialog.addEventListener("close", () => {
  // stops the sound; the event can come late, after another video has been opened
  if (!dialog.open) player.replaceChildren();
});
