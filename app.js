const SETTINGS_KEY = "album-qr-youtube-settings";
const VIDEOS_KEY = "album-qr-videos";
const clientIdInput = document.querySelector("#clientId");
const settingsStatus = document.querySelector("#settingsStatus");
const uploadStatus = document.querySelector("#uploadStatus");
const videoFileInput = document.querySelector("#videoFile");
const uploadButton = document.querySelector("#uploadButton");
const uploadProgress = document.querySelector("#uploadProgress");
const progressBar = document.querySelector("#progressBar");
const progressValue = document.querySelector("#progressValue");
const progressLabel = document.querySelector("#progressLabel");
const videoLibrary = document.querySelector("#videoLibrary");
const emptyLibrary = document.querySelector("#emptyLibrary");
const videoCount = document.querySelector("#videoCount");
const uploadChunkSize = 8 * 1024 * 1024;
const maxVideoSize = 256 * 1024 ** 3;
let accessToken = "";
let accessTokenExpiresAt = 0;
let pendingUpload = null;

function setMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("is-error", isError);
}

function readSettings() {
  const raw = localStorage.getItem(SETTINGS_KEY);
  if (!raw) return { clientId: "" };

  try {
    const settings = JSON.parse(raw);
    return typeof settings.clientId === "string" ? settings : { clientId: "" };
  } catch (error) {
    localStorage.removeItem(SETTINGS_KEY);
    setMessage(settingsStatus, "Không đọc được cấu hình đã lưu. Vui lòng nhập lại.", true);
    return { clientId: "" };
  }
}

function isYouTubeVideoId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{11}$/.test(value);
}

function readVideos() {
  const raw = localStorage.getItem(VIDEOS_KEY);
  if (!raw) return [];

  try {
    const videos = JSON.parse(raw);
    if (!Array.isArray(videos)) throw new Error("Danh sách video đã lưu không hợp lệ.");
    return videos.filter((video) =>
      video &&
      typeof video.id === "string" &&
      typeof video.name === "string" &&
      typeof video.url === "string" &&
      typeof video.createdAt === "string" &&
      (isCloudinaryVideoUrl(video.url) || isYouTubeVideoId(video.youtubeId))
    );
  } catch (error) {
    localStorage.removeItem(VIDEOS_KEY);
    setMessage(uploadStatus, "Không đọc được danh sách video đã lưu trên thiết bị này.", true);
    return [];
  }
}

function isCloudinaryVideoUrl(value, cloudName) {
  try {
    const url = new URL(value);
    const cloudPath = cloudName ? `/${cloudName}/video/upload/` : /^\/[^/]+\/video\/upload\//;
    return url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      (typeof cloudPath === "string" ? url.pathname.startsWith(cloudPath) : cloudPath.test(url.pathname));
  } catch (error) {
    return false;
  }
}

function getShareUrl(video) {
  const shareUrl = new URL(window.location.href);
  shareUrl.search = "";
  shareUrl.hash = "";
  shareUrl.searchParams.set("video", video.youtubeId || video.url);
  return shareUrl.toString();
}

function saveVideo(video) {
  const videos = readVideos().filter((savedVideo) => savedVideo.id !== video.id);
  videos.unshift(video);
  renderLibrary(videos);
  try {
    localStorage.setItem(VIDEOS_KEY, JSON.stringify(videos));
    return true;
  } catch (error) {
    return false;
  }
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const temporaryInput = document.createElement("textarea");
  temporaryInput.value = text;
  temporaryInput.setAttribute("readonly", "");
  temporaryInput.style.position = "fixed";
  temporaryInput.style.opacity = "0";
  document.body.append(temporaryInput);
  temporaryInput.select();
  const copied = document.execCommand("copy");
  temporaryInput.remove();
  if (!copied) throw new Error("Trình duyệt không hỗ trợ sao chép đường dẫn.");
}

function renderLibrary(videos) {
  videoLibrary.replaceChildren();
  emptyLibrary.hidden = videos.length > 0;
  videoCount.textContent = `${videos.length} video`;

  videos.forEach((video) => {
    const shareUrl = getShareUrl(video);
    const card = document.createElement("article");
    card.className = "video-card";

    const info = document.createElement("div");
    info.className = "video-info";
    const title = document.createElement("h3");
    title.textContent = video.name;
    const date = document.createElement("p");
    date.className = "video-date";
    date.textContent = new Date(video.createdAt).toLocaleString("vi-VN", {
      dateStyle: "medium",
      timeStyle: "short"
    });
    const link = document.createElement("a");
    link.className = "video-link";
    link.href = shareUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = shareUrl;

    const actions = document.createElement("div");
    actions.className = "video-actions";
    const openLink = document.createElement("a");
    openLink.className = "small-button";
    openLink.href = shareUrl;
    openLink.target = "_blank";
    openLink.rel = "noopener noreferrer";
    openLink.textContent = "Mở video";
    const copyButton = document.createElement("button");
    copyButton.className = "small-button";
    copyButton.type = "button";
    copyButton.textContent = "Sao chép link";
    copyButton.addEventListener("click", async () => {
      try {
        await copyText(shareUrl);
        setMessage(uploadStatus, `Đã sao chép đường dẫn: ${video.name}`);
      } catch (error) {
        setMessage(uploadStatus, error.message, true);
      }
    });
    const removeButton = document.createElement("button");
    removeButton.className = "small-button danger";
    removeButton.type = "button";
    removeButton.textContent = "Xóa khỏi danh sách";
    removeButton.addEventListener("click", () => {
      const remainingVideos = readVideos().filter((savedVideo) => savedVideo.id !== video.id);
      try {
        localStorage.setItem(VIDEOS_KEY, JSON.stringify(remainingVideos));
        renderLibrary(remainingVideos);
        setMessage(uploadStatus, "Đã xóa video khỏi danh sách trên thiết bị. Video trên YouTube vẫn được giữ nguyên.");
      } catch (error) {
        setMessage(uploadStatus, "Không thể cập nhật danh sách trên thiết bị. Hãy kiểm tra dung lượng lưu trữ của trình duyệt.", true);
      }
    });
    actions.append(openLink, copyButton, removeButton);
    info.append(title, date, link, actions);

    const qrFrame = document.createElement("div");
    qrFrame.className = "qr-frame";
    const qrContainer = document.createElement("div");
    qrContainer.className = "qr-canvas";
    qrContainer.setAttribute("role", "img");
    qrContainer.setAttribute("aria-label", `Mã QR cho ${video.name}`);
    const qrCaption = document.createElement("span");
    qrCaption.className = "qr-caption";
    qrCaption.textContent = "Quét để xem video";
    const downloadLink = document.createElement("a");
    downloadLink.className = "small-button";
    downloadLink.textContent = "Tải PNG";
    downloadLink.download = `album-qr-${video.id}.png`;
    downloadLink.hidden = true;
    qrFrame.append(qrContainer, qrCaption, downloadLink);
    card.append(info, qrFrame);
    videoLibrary.append(card);

    if (window.QRCode) {
      try {
        new QRCode(qrContainer, {
          text: shareUrl,
          width: 112,
          height: 112,
          correctLevel: QRCode.CorrectLevel.M
        });
        const qrImage = qrContainer.querySelector("canvas, img");
        const imageData = qrImage instanceof HTMLCanvasElement
          ? qrImage.toDataURL("image/png")
          : qrImage?.getAttribute("src");
        if (!imageData) throw new Error("QR image was not generated.");
        downloadLink.href = imageData;
        downloadLink.hidden = false;
      } catch (error) {
        qrCaption.textContent = "Không thể tạo QR";
        setMessage(uploadStatus, `Không thể tạo mã QR cho ${video.name}. Hãy tải lại trang và thử lại.`, true);
      }
    } else {
      qrCaption.textContent = "Không tải được thư viện QR";
      setMessage(uploadStatus, "Không tải được thư viện tạo QR. Hãy kiểm tra kết nối Internet rồi tải lại trang.", true);
    }
  });
}

function sendYouTubeRequest(method, url, token, headers = {}, body = null, onProgress = null) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, url);
    request.setRequestHeader("Authorization", `Bearer ${token}`);
    Object.entries(headers).forEach(([name, value]) => request.setRequestHeader(name, value));
    if (onProgress) {
      request.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable) onProgress(event.loaded);
      });
    }
    request.addEventListener("load", () => resolve({
      status: request.status,
      body: request.responseText,
      location: request.getResponseHeader("Location"),
      range: request.getResponseHeader("Range")
    }));
    request.addEventListener("error", () => reject(new Error("Mất kết nối khi tải lên. Hãy thử tiếp tục tải video; trang sẽ kiểm tra phần YouTube đã nhận.")));
    request.addEventListener("abort", () => reject(new Error("Đã hủy yêu cầu tải video.")));
    request.send(body);
  });
}

function parseYouTubeResponse(response) {
  if (!response.body) return {};
  try {
    return JSON.parse(response.body);
  } catch (error) {
    throw new Error("YouTube trả về dữ liệu không hợp lệ.");
  }
}

function throwYouTubeApiError(response) {
  const result = parseYouTubeResponse(response);
  const message = result.error?.message || `YouTube trả về lỗi ${response.status}.`;
  const error = new Error(message);
  error.status = response.status;
  throw error;
}

function getAcknowledgedBytes(range) {
  const match = /^bytes=0-(\d+)$/.exec(range || "");
  return match ? Number(match[1]) + 1 : 0;
}

function getVideoTitle(file) {
  const title = file.name.replace(/\.[^.]+$/, "").trim() || "Video kỷ niệm";
  return Array.from(title).slice(0, 100).join("");
}

async function startYouTubeUpload(file, token) {
  const url = new URL("https://www.googleapis.com/upload/youtube/v3/videos");
  url.searchParams.set("uploadType", "resumable");
  url.searchParams.set("part", "snippet,status");
  url.searchParams.set("notifySubscribers", "false");
  const response = await sendYouTubeRequest("POST", url, token, {
    "Content-Type": "application/json; charset=UTF-8",
    "X-Upload-Content-Length": String(file.size),
    "X-Upload-Content-Type": file.type || "application/octet-stream"
  }, JSON.stringify({
    snippet: { title: getVideoTitle(file), categoryId: "22" },
    status: { privacyStatus: "unlisted", embeddable: true }
  }));

  if (response.status !== 200) throwYouTubeApiError(response);
  if (!response.location) {
    throw new Error("YouTube không trả về đường dẫn tải tiếp. Hãy kiểm tra cấu hình OAuth và quyền truy cập API.");
  }

  const sessionUrl = new URL(response.location);
  if (
    sessionUrl.protocol !== "https:" ||
    !["www.googleapis.com", "youtube.googleapis.com", "upload.youtube.googleapis.com"].includes(sessionUrl.hostname) ||
    !sessionUrl.pathname.startsWith("/upload/youtube/v3/videos")
  ) {
    throw new Error("YouTube trả về đường dẫn tải lên không hợp lệ.");
  }

  return sessionUrl.toString();
}

async function checkYouTubeUploadProgress(upload, token) {
  const response = await sendYouTubeRequest("PUT", upload.sessionUrl, token, {
    "Content-Range": `bytes */${upload.file.size}`
  });

  if (response.status === 308) {
    upload.offset = getAcknowledgedBytes(response.range);
    return null;
  }
  if (response.status === 200 || response.status === 201) return parseYouTubeResponse(response);
  if (response.status === 404 || response.status === 410) {
    upload.sessionUrl = "";
    upload.offset = 0;
    return null;
  }
  throwYouTubeApiError(response);
}

async function uploadYouTubeChunks(upload, token) {
  while (upload.offset < upload.file.size) {
    const chunkStart = upload.offset;
    const chunkEnd = Math.min(chunkStart + uploadChunkSize, upload.file.size);
    const chunk = upload.file.slice(chunkStart, chunkEnd);
    const response = await sendYouTubeRequest("PUT", upload.sessionUrl, token, {
      "Content-Type": upload.file.type || "application/octet-stream",
      "Content-Range": `bytes ${chunkStart}-${chunkEnd - 1}/${upload.file.size}`
    }, chunk, (loaded) => {
      const percent = Math.min(100, Math.round(((chunkStart + loaded) / upload.file.size) * 100));
      progressBar.value = percent;
      progressValue.textContent = `${percent}%`;
      progressLabel.textContent = "Đang tải video lên YouTube…";
    });

    if (response.status === 200 || response.status === 201) return parseYouTubeResponse(response);
    if (response.status !== 308) throwYouTubeApiError(response);

    upload.offset = getAcknowledgedBytes(response.range);
    if (upload.offset <= chunkStart) {
      throw new Error("YouTube chưa xác nhận phần video vừa tải. Hãy nhấn tiếp tục để thử lại.");
    }
  }

  throw new Error("YouTube chưa xác nhận hoàn tất video. Hãy nhấn tiếp tục để kiểm tra trạng thái tải lên.");
}

async function uploadYouTubeVideo(upload, token) {
  if (upload.sessionUrl && upload.needsStatusCheck) {
    progressLabel.textContent = "Đang kiểm tra phần video đã tải…";
    const completedVideo = await checkYouTubeUploadProgress(upload, token);
    upload.needsStatusCheck = false;
    if (completedVideo) return completedVideo;
  }

  if (!upload.sessionUrl) {
    progressLabel.textContent = "Đang kết nối YouTube…";
    upload.sessionUrl = await startYouTubeUpload(upload.file, token);
  }

  return uploadYouTubeChunks(upload, token);
}

function getYouTubeAccessToken(clientId) {
  if (accessToken && Date.now() < accessTokenExpiresAt - 60_000) {
    return Promise.resolve(accessToken);
  }
  if (!window.google?.accounts?.oauth2) {
    return Promise.reject(new Error("Không thể tải dịch vụ Google đăng nhập. Hãy kiểm tra kết nối Internet rồi tải lại trang."));
  }

  return new Promise((resolve, reject) => {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "https://www.googleapis.com/auth/youtube.upload",
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error_description || "Bạn chưa cấp quyền tải video lên YouTube."));
          return;
        }
        accessToken = response.access_token;
        accessTokenExpiresAt = Date.now() + Number(response.expires_in || 3600) * 1000;
        resolve(accessToken);
      },
      error_callback: (error) => {
        reject(new Error(error.type === "popup_closed"
          ? "Đã đóng cửa sổ đăng nhập Google trước khi cấp quyền."
          : "Không mở được cửa sổ đăng nhập Google. Hãy cho phép cửa sổ bật lên rồi thử lại."));
      }
    });
    tokenClient.requestAccessToken({ prompt: "select_account" });
  });
}

function showVideoViewer() {
  const requestedVideo = new URLSearchParams(window.location.search).get("video");
  if (!requestedVideo) return;

  const viewer = document.querySelector("#viewer");
  const manager = document.querySelector("#manager");
  const hero = document.querySelector(".hero");
  const videoElement = document.querySelector("#memoryVideo");
  const youtubePlayer = document.querySelector("#youtubePlayer");
  const viewerMessage = document.querySelector("#viewerMessage");
  document.body.classList.add("viewer-mode");
  viewer.hidden = false;
  manager.hidden = true;
  hero.hidden = true;
  videoElement.hidden = true;
  youtubePlayer.hidden = true;

  if (isYouTubeVideoId(requestedVideo)) {
    youtubePlayer.src = `https://www.youtube-nocookie.com/embed/${requestedVideo}?rel=0`;
    youtubePlayer.hidden = false;
  } else if (isCloudinaryVideoUrl(requestedVideo)) {
    videoElement.src = requestedVideo;
    videoElement.hidden = false;
    videoElement.addEventListener("error", () => {
      setMessage(viewerMessage, "Không thể phát video. Video có thể đã bị xóa hoặc Cloudinary không cho phép truy cập.", true);
    });
  } else {
    setMessage(viewerMessage, "Đường dẫn video không hợp lệ hoặc không được hỗ trợ.", true);
    return;
  }

  document.title = "Video kỷ niệm — Album QR";
}

document.querySelector("#settingsForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const clientId = clientIdInput.value.trim();

  if (!/^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId)) {
    setMessage(settingsStatus, "Client ID không hợp lệ. Hãy nhập OAuth Client ID kết thúc bằng .apps.googleusercontent.com.", true);
    return;
  }

  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ clientId }));
    accessToken = "";
    accessTokenExpiresAt = 0;
    setMessage(settingsStatus, "Đã lưu Google OAuth Client ID trên thiết bị này.");
  } catch (error) {
    setMessage(settingsStatus, "Không thể lưu Client ID trong trình duyệt này.", true);
  }
});

videoFileInput.addEventListener("change", () => {
  const file = videoFileInput.files?.[0];
  document.querySelector("#selectedFile").textContent = file
    ? `${file.name} · ${(file.size / (1024 * 1024)).toFixed(1)} MB`
    : "Chưa chọn tệp";
  setMessage(uploadStatus, "");
});

document.querySelector("#uploadForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = videoFileInput.files?.[0];
  const settings = readSettings();

  if (!settings.clientId) {
    setMessage(uploadStatus, "Trước tiên hãy nhập và lưu Google OAuth Client ID.", true);
    document.querySelector("#setupTitle").scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (pendingUpload && pendingUpload.file !== file) {
    setMessage(uploadStatus, "Đang có video tải dở. Hãy chọn lại đúng tệp đó để tiếp tục, hoặc tải trang để hủy phiên tải dở.", true);
    return;
  }
  if (!file || !file.type.startsWith("video/")) {
    setMessage(uploadStatus, "Vui lòng chọn một tệp video hợp lệ.", true);
    return;
  }
  if (file.size > maxVideoSize) {
    setMessage(uploadStatus, "Video vượt quá giới hạn 256 GiB mà YouTube Data API cho phép.", true);
    return;
  }
  if (!window.QRCode) {
    setMessage(uploadStatus, "Thư viện tạo QR chưa tải xong. Hãy kiểm tra kết nối Internet rồi thử lại.", true);
    return;
  }

  if (!pendingUpload) {
    pendingUpload = {
      file,
      sessionUrl: "",
      offset: 0,
      needsStatusCheck: false
    };
  }
  uploadButton.disabled = true;
  uploadButton.textContent = "Đang kết nối YouTube…";
  uploadProgress.hidden = false;
  progressBar.value = pendingUpload.file.size
    ? Math.round((pendingUpload.offset / pendingUpload.file.size) * 100)
    : 0;
  progressValue.textContent = `${progressBar.value}%`;
  setMessage(uploadStatus, "");

  try {
    const token = await getYouTubeAccessToken(settings.clientId);
    uploadButton.textContent = pendingUpload.sessionUrl ? "Đang tiếp tục tải lên…" : "Đang tải video…";
    const result = await uploadYouTubeVideo(pendingUpload, token);
    if (!isYouTubeVideoId(result.id)) {
      throw new Error("YouTube chưa trả về mã video hợp lệ. Hãy thử tiếp tục tải video.");
    }
    if (result.status?.privacyStatus !== "unlisted") {
      pendingUpload = null;
      throw new Error(`YouTube đã nhận video ${result.id} nhưng không xác nhận chế độ Unlisted. Hãy kiểm tra quyền API và quyền riêng tư của video trong YouTube Studio.`);
    }

    const video = {
      id: `youtube-${result.id}`,
      name: file.name,
      url: `https://www.youtube.com/watch?v=${result.id}`,
      youtubeId: result.id,
      createdAt: new Date().toISOString()
    };
    const savedLocally = saveVideo(video);
    pendingUpload = null;
    videoFileInput.value = "";
    document.querySelector("#selectedFile").textContent = "Chưa chọn tệp";
    setMessage(
      uploadStatus,
      savedLocally
        ? `Đã tải "${file.name}" lên YouTube ở chế độ không công khai và tạo mã QR.`
        : `Đã tải "${file.name}" lên YouTube và tạo mã QR, nhưng trình duyệt không lưu được danh sách. Hãy tải QR hoặc sao chép link ngay.`
    );
    document.querySelector("#libraryTitle").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    if (error.status === 401) {
      accessToken = "";
      accessTokenExpiresAt = 0;
      if (pendingUpload?.sessionUrl) pendingUpload.needsStatusCheck = true;
      setMessage(uploadStatus, "Phiên Google đã hết hạn hoặc chưa được cấp quyền YouTube. Nhấn tiếp tục để đăng nhập và thử lại.", true);
    } else {
      if (pendingUpload?.sessionUrl) pendingUpload.needsStatusCheck = true;
      setMessage(uploadStatus, error.message || "Không thể tải video lên YouTube. Hãy thử tiếp tục.", true);
    }
  } finally {
    uploadButton.disabled = false;
    uploadButton.innerHTML = pendingUpload?.sessionUrl
      ? 'Tiếp tục tải lên <span aria-hidden="true">↗</span>'
      : 'Tải lên YouTube &amp; tạo QR <span aria-hidden="true">↗</span>';
    uploadProgress.hidden = true;
  }
});

const savedSettings = readSettings();
clientIdInput.value = savedSettings.clientId;
renderLibrary(readVideos());
showVideoViewer();
