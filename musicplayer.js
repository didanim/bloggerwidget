(function () {
  // ===== SETTINGS =====
  var YOUTUBE_PLAYLIST = "https://youtube.com/playlist?list=PLD7_uuICzIuc&si=toMEeIK-MEH16tA-";
  var DEFAULT_VOLUME = 80;     // 0 to 100
  var PUSH_PAGE_DOWN = true;   // Adds 28px top padding to body so bar doesn't cover header
  var SHUFFLE_PLAYLIST = false; // Set to true to shuffle tracks
  // ====================

  // Play & Pause button background-images (you can swap these with your own GIF/PNG URLs)
  var PLAY_ICON = "url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2016%2016%22%3E%3Cpath%20fill=%22%23ffffff%22%20stroke=%22%23000000%22%20stroke-width=%221.5%22%20stroke-linejoin=%22round%22%20d=%22M4,2%20L13,8%20L4,14%20Z%22/%3E%3C/svg%3E')";
  var PAUSE_ICON = "url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2016%2016%22%3E%3Crect%20x=%223%22%20y=%222%22%20width=%224%22%20height=%2212%22%20fill=%22%23ffffff%22%20stroke=%22%23000000%22%20stroke-width=%221.5%22/%3E%3Crect%20x=%229%22%20y=%222%22%20width=%224%22%20height=%2212%22%20fill=%22%23ffffff%22%20stroke=%22%23000000%22%20stroke-width=%221.5%22/%3E%3C/svg%3E')";

  if (PUSH_PAGE_DOWN) {
    document.body.style.paddingTop = "28px";
  }

  function extractPlaylistId(input) {
    var match = input.match(/[?&]list=([^&#]+)/);
    return match ? match[1] : input.trim();
  }

  var playlistId = extractPlaylistId(YOUTUBE_PLAYLIST);
  var prevBtn = document.getElementById("ytp-prev");
  var playBtn = document.getElementById("ytp-play");
  var nextBtn = document.getElementById("ytp-next");
  var titleEl = document.getElementById("ytp-title");
  var currEl = document.getElementById("ytp-current");
  var durEl = document.getElementById("ytp-duration");
  var seekRange = document.getElementById("ytp-seek-range");
  var seekFill = document.getElementById("ytp-seek-fill");
  var seekThumb = document.getElementById("ytp-seek-thumb");
  var volRange = document.getElementById("ytp-vol-range");
  var volFill = document.getElementById("ytp-vol-fill");
  var volThumb = document.getElementById("ytp-vol-thumb");

  var player = null;
  var isReady = false;
  var isSeeking = false;
  var timer = null;

  function formatTime(secs) {
    if (!secs || isNaN(secs) || secs < 0) return "0:00";
    var m = Math.floor(secs / 60);
    var s = Math.floor(secs % 60);
    return m + ":" + (s < 10 ? "0" + s : s);
  }

  function setVolumeUI(val) {
    volRange.value = val;
    volFill.style.width = val + "%";
    volThumb.style.left = val + "%";
  }

  function updateTrackInfo() {
    if (!player || !isReady) return;
    var data = player.getVideoData ? player.getVideoData() : null;
    var playlist = player.getPlaylist ? player.getPlaylist() : null;
    var idx = player.getPlaylistIndex ? player.getPlaylistIndex() : 0;

    var total = playlist && playlist.length ? playlist.length : 0;
    var trackNum = idx >= 0 ? idx + 1 : 1;

    if (data && data.title) {
      var prefix = total ? (trackNum + " of " + total + ": ") : "";
      var label = prefix + data.title;
      if (data.author && data.title.toLowerCase().indexOf(data.author.toLowerCase()) === -1) {
        label += " - " + data.author;
      }
      titleEl.textContent = label;
    } else if (total) {
      titleEl.textContent = trackNum + " of " + total + ": Click Play to start";
    }
  }

  function updateProgress() {
    if (!player || !isReady || isSeeking) return;
    var duration = player.getDuration ? player.getDuration() : 0;
    var current = player.getCurrentTime ? player.getCurrentTime() : 0;

    currEl.textContent = formatTime(current);
    durEl.textContent = formatTime(duration);

    var pct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
    seekRange.value = pct;
    seekFill.style.width = pct + "%";
    seekThumb.style.left = pct + "%";
  }

  function initYouTubePlayer() {
    player = new YT.Player("ytp-youtube-player", {
      height: "200",
      width: "200",
      playerVars: {
        listType: "playlist",
        list: playlistId,
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        modestbranding: 1,
        rel: 0
      },
      events: {
        onReady: function (e) {
          isReady = true;
          e.target.setVolume(DEFAULT_VOLUME);
          setVolumeUI(DEFAULT_VOLUME);
          e.target.setLoop(true);
          if (SHUFFLE_PLAYLIST) {
            e.target.setShuffle(true);
          }
          updateTrackInfo();
          updateProgress();
        },
        onStateChange: function (e) {
          updateTrackInfo();
          if (e.data === YT.PlayerState.PLAYING) {
            playBtn.style.backgroundImage = PAUSE_ICON;
            if (!timer) {
              timer = setInterval(updateProgress, 500);
            }
          } else {
            playBtn.style.backgroundImage = PLAY_ICON;
            if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.ENDED) {
              updateProgress();
            }
          }
        },
        onError: function () {
          // Skip unavailable/non-embeddable videos automatically
          if (player && player.nextVideo) {
            player.nextVideo();
          }
        }
      }
    });
  }

  // Button click handlers
  playBtn.addEventListener("click", function () {
    if (!player || !isReady) return;
    var state = player.getPlayerState();
    if (state === YT.PlayerState.PLAYING) {
      player.pauseVideo();
    } else {
      player.playVideo();
    }
  });

  prevBtn.addEventListener("click", function () {
    if (!player || !isReady) return;
    player.previousVideo();
  });

  nextBtn.addEventListener("click", function () {
    if (!player || !isReady) return;
    player.nextVideo();
  });

  // Seek bar handlers
  seekRange.addEventListener("input", function () {
    isSeeking = true;
    var pct = parseFloat(seekRange.value);
    seekFill.style.width = pct + "%";
    seekThumb.style.left = pct + "%";
    if (player && isReady) {
      var dur = player.getDuration();
      currEl.textContent = formatTime((pct / 100) * dur);
    }
  });

  seekRange.addEventListener("change", function () {
    if (player && isReady) {
      var dur = player.getDuration();
      var targetSec = (parseFloat(seekRange.value) / 100) * dur;
      player.seekTo(targetSec, true);
    }
    isSeeking = false;
  });

  // Volume bar handlers
  volRange.addEventListener("input", function () {
    var vol = parseInt(volRange.value, 10);
    setVolumeUI(vol);
    if (player && isReady) {
      player.setVolume(vol);
    }
  });

  // Load YouTube IFrame API safely
  setVolumeUI(DEFAULT_VOLUME);

  if (window.YT && window.YT.Player) {
    initYouTubePlayer();
  } else {
    var prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      if (typeof prevCallback === "function") prevCallback();
      initYouTubePlayer();
    };
    var tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }
})();
