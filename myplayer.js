(function () {
  // ===== SETTINGS =====
  var YOUTUBE_PLAYLIST = "https://youtube.com/playlist?list=PLD7_uuICzIuc&si=toMEeIK-MEH16tA-";
  var DEFAULT_VOLUME = 75;      // 0 to 100
  var PUSH_PAGE_DOWN = true;    // Adds top padding so bar doesn't cover header
  var SHUFFLE_PLAYLIST = false; // Set to true to shuffle tracks
  // ====================

  var PLAY_ICON = "url('data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27%3E%3Cpath fill=%27white%27 d=%27M19.266 13.516a1.917 1.917 0 0 0 0-3.032A35.8 35.8 0 0 0 9.35 5.068l-.653-.232c-1.248-.443-2.567.401-2.736 1.69a42.5 42.5 0 0 0 0 10.948c.17 1.289 1.488 2.133 2.736 1.69l.653-.232a35.8 35.8 0 0 0 9.916-5.416%27/%3E%3C/svg%3E')";
  var PAUSE_ICON = "url('data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27%3E%3Cpath fill=%27white%27 d=%27M17.276 5.47c.435.16.724.575.724 1.039V17.49c0 .464-.29.879-.724 1.039a3.7 3.7 0 0 1-2.552 0A1.11 1.11 0 0 1 14 17.491V6.51c0-.464.29-.879.724-1.04a3.7 3.7 0 0 1 2.552 0m-8 0c.435.16.724.575.724 1.039V17.49c0 .464-.29.879-.724 1.039a3.7 3.7 0 0 1-2.552 0A1.11 1.11 0 0 1 6 17.491V6.51c0-.464.29-.879.724-1.04a3.7 3.7 0 0 1 2.552 0%27/%3E%3C/svg%3E')";

  if (PUSH_PAGE_DOWN && document.body) {
    document.body.style.paddingTop = "60px";
  }

  function extractPlaylistId(input) {
    var match = input.match(/[?&]list=([^&#]+)/);
    return match ? match[1] : input.trim();
  }

  var playlistId = extractPlaylistId(YOUTUBE_PLAYLIST);
  var STORAGE_KEY = "ytp_saved_state_" + playlistId;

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

  if (!prevBtn || !playBtn || !nextBtn || !titleEl || !seekRange || !volRange) {
    console.error("YouTube player UI elements not found in DOM.");
    return;
  }

  var player = null;
  var isReady = false;
  var isLoadingApi = false;
  var pendingAutoPlay = false;
  var isSeeking = false;
  var timer = null;
  var errorCount = 0;

  var savedState = loadState();
  var pendingSeekTime = (savedState && savedState.time > 0) ? savedState.time : null;
  var hasInteracted = false;

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function saveState(forceVolumeOnly) {
    try {
      var existing = loadState() || {};
      var vol = parseInt(volRange.value, 10);

      if (forceVolumeOnly || !player || !isReady || (!hasInteracted && pendingSeekTime !== null)) {
        existing.volume = isNaN(vol) ? DEFAULT_VOLUME : vol;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
        return;
      }

      var idx = player.getPlaylistIndex ? player.getPlaylistIndex() : 0;
      var curr = player.getCurrentTime ? player.getCurrentTime() : 0;
      var dur = player.getDuration ? player.getDuration() : 0;

      var state = {
        index: idx >= 0 ? idx : 0,
        time: curr || 0,
        duration: dur || existing.duration || 0,
        volume: isNaN(vol) ? DEFAULT_VOLUME : vol,
        title: titleEl.textContent || existing.title || ""
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {}
  }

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

  function setSeekUI(current, duration) {
    currEl.textContent = formatTime(current);
    durEl.textContent = formatTime(duration);
    var pct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
    seekRange.value = pct;
    seekFill.style.width = pct + "%";
    seekThumb.style.left = pct + "%";
  }

  function stopTimer() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function updateTrackInfo() {
    if (!player || !isReady) return;
    var data = player.getVideoData ? player.getVideoData() : null;
    var playlist = player.getPlaylist ? player.getPlaylist() : null;
    var idx = player.getPlaylistIndex ? player.getPlaylistIndex() : 0;

    var total = playlist && playlist.length ? playlist.length : 0;
    var trackNum = idx >= 0 ? idx + 1 : 1;

    if (data && data.title) {
      var prefix = total ? ("Playing " + trackNum + " of " + total + ": ") : "Playing: ";
      titleEl.textContent = prefix + data.title;
    } else if (!hasInteracted && savedState && savedState.title) {
      titleEl.textContent = savedState.title;
    } else if (total) {
      titleEl.textContent = "Playing " + trackNum + " of " + total;
    }
  }

  function updateProgress() {
    if (!player || !isReady || isSeeking) return;

    if (!hasInteracted && pendingSeekTime !== null && savedState) {
      setSeekUI(pendingSeekTime, savedState.duration || 0);
      return;
    }

    var duration = player.getDuration ? player.getDuration() : 0;
    var current = player.getCurrentTime ? player.getCurrentTime() : 0;

    setSeekUI(current, duration);
    saveState(false);
  }

  function initYouTubePlayer() {
    if (player) return;
    var startVol = (savedState && typeof savedState.volume === "number")
      ? savedState.volume
      : DEFAULT_VOLUME;

    player = new YT.Player("ytp-youtube-player", {
      height: "200",
      width: "200",
      playerVars: {
        listType: "playlist",
        list: playlistId,
        autoplay: pendingAutoPlay ? 1 : 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        modestbranding: 1,
        rel: 0
      },
      events: {
        onReady: function (e) {
          isReady = true;
          e.target.setVolume(startVol);
          setVolumeUI(startVol);
          e.target.setLoop(true);
          if (SHUFFLE_PLAYLIST) {
            e.target.setShuffle(true);
          }

          var hasSavedIndex = savedState && typeof savedState.index === "number";

          if (pendingAutoPlay) {
            pendingAutoPlay = false;
            hasInteracted = true;
            if (hasSavedIndex) {
              e.target.loadPlaylist({
                listType: "playlist",
                list: playlistId,
                index: savedState.index,
                startSeconds: Math.floor(savedState.time || 0)
              });
            } else {
              e.target.playVideo();
            }
          } else if (hasSavedIndex) {
            e.target.cuePlaylist({
              listType: "playlist",
              list: playlistId,
              index: savedState.index,
              startSeconds: Math.floor(savedState.time || 0)
            });
          }

          updateTrackInfo();
          updateProgress();
        },

        onStateChange: function (e) {
          if (e.data === YT.PlayerState.PLAYING) {
            errorCount = 0;
            hasInteracted = true;

            if (pendingSeekTime !== null) {
              var target = pendingSeekTime;
              pendingSeekTime = null;
              var curr = player.getCurrentTime ? player.getCurrentTime() : 0;
              if (Math.abs(curr - target) > 1.5) {
                player.seekTo(target, true);
              }
            }

            playBtn.style.backgroundImage = PAUSE_ICON;
            if (!timer) {
              timer = setInterval(updateProgress, 500);
            }
            updateTrackInfo();
          } else {
            playBtn.style.backgroundImage = PLAY_ICON;
            updateTrackInfo();
            if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.ENDED) {
              stopTimer();
              updateProgress();
              saveState(false);
            }
          }
        },

        onError: function (e) {
          errorCount++;
          pendingSeekTime = null;
          if (errorCount <= 5 && player && player.nextVideo) {
            player.nextVideo();
          } else {
            stopTimer();
            titleEl.textContent = "Unable to play playlist (Error " + e.data + ")";
          }
        }
      }
    });
  }

  function ensurePlayerLoaded(shouldPlay) {
    if (shouldPlay) {
      pendingAutoPlay = true;
    }
    if (player && isReady) {
      if (shouldPlay && player.playVideo) {
        player.playVideo();
      }
      return;
    }
    if (window.YT && window.YT.Player) {
      initYouTubePlayer();
      return;
    }
    if (isLoadingApi) return;
    isLoadingApi = true;

    var prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      if (typeof prevCallback === "function") prevCallback();
      initYouTubePlayer();
    };

    var tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }

  playBtn.addEventListener("click", function () {
    if (!player || !isReady) {
      ensurePlayerLoaded(true);
      return;
    }
    var state = player.getPlayerState();
    if (state === YT.PlayerState.PLAYING) {
      player.pauseVideo();
    } else {
      player.playVideo();
    }
  });

  prevBtn.addEventListener("click", function () {
    hasInteracted = true;
    pendingSeekTime = null;
    if (!player || !isReady) {
      ensurePlayerLoaded(true);
      return;
    }

    var playlist = player.getPlaylist ? player.getPlaylist() : null;
    var idx = player.getPlaylistIndex ? player.getPlaylistIndex() : 0;

    if (playlist && playlist.length > 0 && idx <= 0) {
      player.playVideoAt(playlist.length - 1);
    } else {
      player.previousVideo();
    }
  });

  nextBtn.addEventListener("click", function () {
    hasInteracted = true;
    pendingSeekTime = null;
    if (!player || !isReady) {
      ensurePlayerLoaded(true);
      return;
    }

    var playlist = player.getPlaylist ? player.getPlaylist() : null;
    var idx = player.getPlaylistIndex ? player.getPlaylistIndex() : 0;

    if (playlist && playlist.length > 0 && idx >= playlist.length - 1) {
      player.playVideoAt(0);
    } else {
      player.nextVideo();
    }
  });

  seekRange.addEventListener("input", function () {
    isSeeking = true;
    var pct = parseFloat(seekRange.value);
    seekFill.style.width = pct + "%";
    seekThumb.style.left = pct + "%";
    if (player && isReady) {
      var dur = player.getDuration() || (savedState ? savedState.duration : 0);
      currEl.textContent = formatTime((pct / 100) * dur);
    }
  });

  seekRange.addEventListener("change", function () {
    if (player && isReady) {
      var dur = player.getDuration() || (savedState ? savedState.duration : 0);
      var targetSec = (parseFloat(seekRange.value) / 100) * dur;
      if (!hasInteracted) {
        pendingSeekTime = targetSec;
        if (savedState) savedState.time = targetSec;
      }
      player.seekTo(targetSec, true);
      saveState(false);
    }
    isSeeking = false;
  });

  volRange.addEventListener("input", function () {
    var vol = parseInt(volRange.value, 10);
    setVolumeUI(vol);
    if (player && isReady) {
      player.setVolume(vol);
    }
    saveState(true);
  });

  window.addEventListener("pagehide", function () { saveState(false); });
  window.addEventListener("beforeunload", function () { saveState(false); });

  if (savedState) {
    setVolumeUI(typeof savedState.volume === "number" ? savedState.volume : DEFAULT_VOLUME);
    if (savedState.title) {
      titleEl.textContent = savedState.title;
    }
    setSeekUI(savedState.time || 0, savedState.duration || 0);
  } else {
    setVolumeUI(DEFAULT_VOLUME);
  }
})();
