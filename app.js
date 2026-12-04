const VIDEOS_KEY = "album-qr-videos";
const uploadStatus = document.querySelector("#uploadStatus");
const videoLibrary = document.querySelector("#videoLibrary");
const emptyLibrary = document.querySelector("#emptyLibrary");
const videoCount = document.querySelector("#videoCount");

function setMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("is-error", isError);
}

function isYouTubeVideoId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{11}$/.test(value);
}

function getYouTubeVideoId(value) {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    const hostname = url.hostname.toLowerCase();
    let videoId = "";

    if (hostname === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] || "";
    } else if (["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"].includes(hostname)) {
      if (url.pathname === "/watch") {
        videoId = url.searchParams.get("v") || "";
      } else {
        const pathMatch = /^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})(?:\/|$)/.exec(url.pathname);
        videoId = pathMatch?.[1] || "";
      }
    } else if (hostname === "youtube-nocookie.com" || hostname === "www.youtube-nocookie.com") {
      const pathMatch = /^\/embed\/([a-zA-Z0-9_-]{11})(?:\/|$)/.exec(url.pathname);
      videoId = pathMatch?.[1] || "";
    }

    return isYouTubeVideoId(videoId) ? videoId : "";
  } catch (error) {
    return "";
  }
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

function loadYouTubeThumbnail(videoId) {
  return new Promise((resolve, reject) => {
    const thumbnail = new Image();
    thumbnail.crossOrigin = "anonymous";
    thumbnail.onload = () => resolve(thumbnail);
    thumbnail.onerror = () => reject(new Error("Không tải được ảnh thu nhỏ của video."));
    thumbnail.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
  });
}

async function createFramedQrImage(thumbnail, qrImage) {
  if (qrImage instanceof HTMLImageElement) await qrImage.decode();

  const width = 720;
  const border = 24;
  const thumbnailWidth = width - border * 2;
  const thumbnailHeight = thumbnailWidth * 9 / 16;
  const qrSize = 260;
  const qrTop = border + thumbnailHeight + 24;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = qrTop + qrSize + border;

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Không thể tạo ảnh PNG.");

  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  const sourceAspect = thumbnail.width / thumbnail.height;
  const targetAspect = thumbnailWidth / thumbnailHeight;
  let sourceX = 0;
  let sourceY = 0;
  let sourceWidth = thumbnail.width;
  let sourceHeight = thumbnail.height;
  if (sourceAspect > targetAspect) {
    sourceWidth = thumbnail.height * targetAspect;
    sourceX = (thumbnail.width - sourceWidth) / 2;
  } else {
    sourceHeight = thumbnail.width / targetAspect;
    sourceY = (thumbnail.height - sourceHeight) / 2;
  }
  context.drawImage(
    thumbnail,
    sourceX, sourceY, sourceWidth, sourceHeight,
    border, border, thumbnailWidth, thumbnailHeight
  );

  const playRadius = 48;
  const centerX = width / 2;
  const centerY = border + thumbnailHeight / 2;
  context.beginPath();
  context.arc(centerX, centerY, playRadius, 0, Math.PI * 2);
  context.fillStyle = "rgba(255, 255, 255, 0.9)";
  context.fill();
  context.beginPath();
  context.moveTo(centerX - 13, centerY - 21);
  context.lineTo(centerX + 21, centerY);
  context.lineTo(centerX - 13, centerY + 21);
  context.closePath();
  context.fillStyle = "#355c4b";
  context.fill();

  context.imageSmoothingEnabled = false;
  context.drawImage(qrImage, (width - qrSize) / 2, qrTop, qrSize, qrSize);
  return canvas.toDataURL("image/png");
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
    downloadLink.textContent = "Tải QR PNG";
    downloadLink.download = `album-qr-${video.id}.png`;
    downloadLink.hidden = true;
    const framedDownloadLink = document.createElement("a");
    framedDownloadLink.className = "small-button";
    framedDownloadLink.textContent = "Tải ảnh khung";
    framedDownloadLink.download = `album-qr-khung-${video.id}.png`;
    framedDownloadLink.hidden = true;
    qrFrame.append(qrContainer, qrCaption, downloadLink, framedDownloadLink);
    card.append(info, qrFrame);
    videoLibrary.append(card);

    if (window.QRCode) {
      try {
        new QRCode(qrContainer, {
          text: shareUrl,
          width: 180,
          height: 180,
          correctLevel: QRCode.CorrectLevel.M
        });
        const qrImage = qrContainer.querySelector("canvas, img");
        const imageData = qrImage instanceof HTMLCanvasElement
          ? qrImage.toDataURL("image/png")
          : qrImage?.getAttribute("src");
        if (!imageData) throw new Error("QR image was not generated.");
        downloadLink.href = imageData;
        downloadLink.hidden = false;
        if (video.youtubeId) {
          loadYouTubeThumbnail(video.youtubeId)
            .then(async (thumbnail) => {
              if (!framedDownloadLink.isConnected) return;
              framedDownloadLink.href = await createFramedQrImage(thumbnail, qrImage);
              framedDownloadLink.hidden = false;
            })
            .catch(() => {
              if (framedDownloadLink.isConnected) {
                setMessage(uploadStatus, `Không tải được ảnh thu nhỏ cho "${video.name}". Bạn vẫn có thể tải riêng mã QR.`, true);
              }
            });
        }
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

function showVideoViewer() {
  const requestedVideo = new URLSearchParams(window.location.search).get("video");
  if (!requestedVideo) return;

  const viewer = document.querySelector("#viewer");
  const manager = document.querySelector("#manager");
  const hero = document.querySelector(".hero");
  const videoElement = document.querySelector("#memoryVideo");
  const youtubePlayer = document.querySelector("#youtubePlayer");
  const soundToggle = document.querySelector("#soundToggle");
  const viewerMessage = document.querySelector("#viewerMessage");
  document.body.classList.add("viewer-mode");
  viewer.hidden = false;
  manager.hidden = true;
  hero.hidden = true;
  videoElement.hidden = true;
  youtubePlayer.hidden = true;

  if (isYouTubeVideoId(requestedVideo)) {
    const playerUrl = new URL(`https://www.youtube-nocookie.com/embed/${requestedVideo}`);
    playerUrl.search = new URLSearchParams({
      autoplay: "1",
      controls: "0",
      enablejsapi: "1",
      modestbranding: "1",
      mute: "1",
      playsinline: "1",
      rel: "0",
      origin: window.location.origin
    });
    youtubePlayer.addEventListener("load", () => {
      soundToggle.hidden = false;
    }, { once: true });
    youtubePlayer.src = playerUrl.toString();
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

document.querySelector("#soundToggle").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const youtubePlayer = document.querySelector("#youtubePlayer");
  youtubePlayer.contentWindow.postMessage(
    JSON.stringify({ event: "command", func: "unMute", args: [] }),
    "https://www.youtube-nocookie.com"
  );
  button.hidden = true;
});

document.querySelector("#videoLinkForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const videoId = getYouTubeVideoId(document.querySelector("#youtubeUrl").value);
  if (!videoId) {
    setMessage(uploadStatus, "Link không hợp lệ. Hãy dán link YouTube dạng youtube.com/watch?v=… hoặc youtu.be/…", true);
    return;
  }
  if (!window.QRCode) {
    setMessage(uploadStatus, "Thư viện tạo QR chưa tải xong. Hãy kiểm tra kết nối Internet rồi thử lại.", true);
    return;
  }

  const videoName = document.querySelector("#videoName").value.trim() || `Video ${videoId}`;
  const video = {
    id: `youtube-${videoId}`,
    name: videoName,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    youtubeId: videoId,
    createdAt: new Date().toISOString()
  };
  const savedLocally = saveVideo(video);
  document.querySelector("#youtubeUrl").value = "";
  document.querySelector("#videoName").value = "";
  setMessage(
    uploadStatus,
    savedLocally
      ? `Đã thêm "${videoName}" vào album và tạo mã QR.`
      : `Đã tạo mã QR cho "${videoName}", nhưng trình duyệt không lưu được danh sách. Hãy tải QR hoặc sao chép link ngay.`
  );
  document.querySelector("#libraryTitle").scrollIntoView({ behavior: "smooth", block: "start" });
});

renderLibrary(readVideos());
showVideoViewer();
