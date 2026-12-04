const SETTINGS_KEY = "album-qr-cloudinary-settings";
const VIDEOS_KEY = "album-qr-videos";
const cloudNameInput = document.querySelector("#cloudName");
const uploadPresetInput = document.querySelector("#uploadPreset");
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

function setMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("is-error", isError);
}

function readSettings() {
  const raw = localStorage.getItem(SETTINGS_KEY);
  if (!raw) return { cloudName: "", uploadPreset: "" };

  try {
    const settings = JSON.parse(raw);
    if (typeof settings.cloudName !== "string" || typeof settings.uploadPreset !== "string") {
      throw new Error("Cấu hình Cloudinary đã lưu không hợp lệ.");
    }
    return settings;
  } catch (error) {
    localStorage.removeItem(SETTINGS_KEY);
    setMessage(settingsStatus, "Không đọc được cấu hình đã lưu. Vui lòng nhập lại.", true);
    return { cloudName: "", uploadPreset: "" };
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
      isCloudinaryVideoUrl(video.url)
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

function getShareUrl(videoUrl) {
  const shareUrl = new URL(window.location.href);
  shareUrl.search = "";
  shareUrl.hash = "";
  shareUrl.searchParams.set("video", videoUrl);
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
    const shareUrl = getShareUrl(video.url);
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
        setMessage(uploadStatus, "Đã xóa video khỏi danh sách trên thiết bị. Video trên Cloudinary vẫn được giữ nguyên.");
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

function uploadVideo(file, cloudName, uploadPreset) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/video/upload`);
    request.responseType = "json";

    request.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable) return;
      const percent = Math.round((event.loaded / event.total) * 100);
      progressBar.value = percent;
      progressValue.textContent = `${percent}%`;
      progressLabel.textContent = percent === 100 ? "Đang xử lý video…" : "Đang tải video lên…";
    });

    request.addEventListener("load", () => {
      const result = request.response;
      if (request.status < 200 || request.status >= 300) {
        reject(new Error(result?.error?.message || `Cloudinary trả về lỗi ${request.status}.`));
        return;
      }
      if (!result || typeof result.secure_url !== "string" || !isCloudinaryVideoUrl(result.secure_url, cloudName)) {
        reject(new Error("Cloudinary không trả về đường dẫn video hợp lệ."));
        return;
      }
      resolve(result);
    });

    request.addEventListener("error", () => reject(new Error("Không kết nối được Cloudinary. Hãy kiểm tra mạng và cấu hình preset.")));
    request.addEventListener("abort", () => reject(new Error("Đã hủy tải video.")));

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", uploadPreset);
    request.send(formData);
  });
}

function showVideoViewer() {
  const requestedVideo = new URLSearchParams(window.location.search).get("video");
  if (!requestedVideo) return;

  const viewer = document.querySelector("#viewer");
  const manager = document.querySelector("#manager");
  const hero = document.querySelector(".hero");
  const videoElement = document.querySelector("#memoryVideo");
  const viewerMessage = document.querySelector("#viewerMessage");
  document.body.classList.add("viewer-mode");
  viewer.hidden = false;
  manager.hidden = true;
  hero.hidden = true;

  if (!isCloudinaryVideoUrl(requestedVideo)) {
    setMessage(viewerMessage, "Đường dẫn video không hợp lệ hoặc không được hỗ trợ.", true);
    return;
  }

  videoElement.src = requestedVideo;
  videoElement.addEventListener("error", () => {
    setMessage(viewerMessage, "Không thể phát video. Video có thể đã bị xóa hoặc Cloudinary không cho phép truy cập.", true);
  });
  document.title = "Video kỷ niệm — Album QR";
}

document.querySelector("#settingsForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const cloudName = cloudNameInput.value.trim();
  const uploadPreset = uploadPresetInput.value.trim();

  if (!/^[a-zA-Z0-9_-]+$/.test(cloudName) || !/^[a-zA-Z0-9_-]+$/.test(uploadPreset)) {
    setMessage(settingsStatus, "Cloud name và upload preset chỉ được gồm chữ, số, dấu gạch ngang hoặc gạch dưới.", true);
    return;
  }

  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ cloudName, uploadPreset }));
  setMessage(settingsStatus, "Đã lưu cấu hình Cloudinary trên thiết bị này.");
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

  if (!settings.cloudName || !settings.uploadPreset) {
    setMessage(uploadStatus, "Trước tiên hãy nhập và lưu Cloud name cùng unsigned upload preset.", true);
    document.querySelector("#setupTitle").scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (!file || !file.type.startsWith("video/")) {
    setMessage(uploadStatus, "Vui lòng chọn một tệp video hợp lệ.", true);
    return;
  }
  if (!window.QRCode) {
    setMessage(uploadStatus, "Thư viện tạo QR chưa tải xong. Hãy kiểm tra kết nối Internet rồi thử lại.", true);
    return;
  }

  uploadButton.disabled = true;
  uploadButton.textContent = "Đang tải video…";
  uploadProgress.hidden = false;
  progressBar.value = 0;
  progressValue.textContent = "0%";
  setMessage(uploadStatus, "");

  try {
    const result = await uploadVideo(file, settings.cloudName, settings.uploadPreset);
    const video = {
      id: result.public_id || crypto.randomUUID(),
      name: file.name,
      url: result.secure_url,
      createdAt: new Date().toISOString()
    };
    const savedLocally = saveVideo(video);
    videoFileInput.value = "";
    document.querySelector("#selectedFile").textContent = "Chưa chọn tệp";
    setMessage(
      uploadStatus,
      savedLocally
        ? `Đã tải "${file.name}" lên Cloudinary và tạo mã QR.`
        : `Đã tải "${file.name}" lên Cloudinary và tạo mã QR, nhưng trình duyệt không lưu được danh sách. Hãy tải QR hoặc sao chép link ngay.`
    );
    document.querySelector("#libraryTitle").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    setMessage(uploadStatus, error.message || "Không thể tải video lên. Hãy thử lại.", true);
  } finally {
    uploadButton.disabled = false;
    uploadButton.innerHTML = 'Tải video &amp; tạo QR <span aria-hidden="true">↗</span>';
    uploadProgress.hidden = true;
  }
});

const savedSettings = readSettings();
cloudNameInput.value = savedSettings.cloudName;
uploadPresetInput.value = savedSettings.uploadPreset;
renderLibrary(readVideos());
showVideoViewer();
