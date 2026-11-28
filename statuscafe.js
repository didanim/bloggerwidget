(() => {
  const USERNAME = "itsdidablog";
  const STATIC_DURATION_MS = 1600;

  const staticEl = document.getElementById("crt-static");
  const displayEl = document.getElementById("status-display");
  const usernameEl = document.getElementById("statuscafe-username");
  const contentEl = document.getElementById("statuscafe-content");

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const fetchStatus = fetch("https://status.cafe/users/" + USERNAME + "/status.json")
    .then((r) => {
      if (!r.ok) throw new Error("Network error");
      return r.json();
    });

  Promise.all([fetchStatus, wait(STATIC_DURATION_MS)])
    .then(([r]) => {
      if (!r.content || !r.content.length) {
        contentEl.innerHTML = "No status yet.";
        return;
      }

      usernameEl.innerHTML =
        '<a href="https://status.cafe/users/' + USERNAME + '" target="_blank" rel="noopener noreferrer">' +
        r.author + "</a> " + r.face + " " + r.timeAgo;
      contentEl.innerHTML = r.content;
    })
    .catch(() => {
      usernameEl.textContent = "NO SIGNAL";
      contentEl.textContent = "Could not load status.cafe post.";
    })
    .finally(() => {
      staticEl.classList.add("is-hidden");
      displayEl.classList.add("is-visible");
    });
})();
