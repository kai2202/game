import { autoCropAvatar } from './utils/avatarAutoCrop.js';

export function setupCustomization(options) {
    const {
        applyPlayerImage,
        restoreDefaultPlayer,
        drawInitial,
        applyBackgroundImage,
        avatarUrlInput,
        avatarUploadInput,
        avatarPreview,
        avatarStatus,
        backgroundUrlInput,
        backgroundUploadInput,
        backgroundPreview,
        defaultBackgroundImage
    } = options;

    const syncBackground = (src) => {
        const imageSrc = src || defaultBackgroundImage;
        applyBackgroundImage(imageSrc);
        backgroundPreview.src = imageSrc;
        backgroundPreview.style.display = imageSrc ? 'block' : 'none';
    };

    const resetAvatar = () => {
        restoreDefaultPlayer();
        avatarPreview.src = '';
        avatarPreview.style.display = 'none';
        if (avatarStatus) avatarStatus.textContent = '';
        drawInitial();
    };

    const loadAvatar = async (src) => {
        let processed = { src, removedBackground: false, reason: 'unknown' };
        try {
            processed = await autoCropAvatar(src);
        } catch {
            processed = { src, removedBackground: false, reason: 'error' };
        }

        const processedSrc = processed.src;

        const img = new Image();
        img.onload = () => {
            applyPlayerImage(img);
            avatarPreview.src = processedSrc;
            avatarPreview.style.display = 'block';

            if (avatarStatus) {
                if (processed.removedBackground) {
                    avatarStatus.textContent = 'Da xoa nen anh nhan vat.';
                } else if (/^https?:/i.test(src) && processed.reason === 'cors') {
                    avatarStatus.textContent = 'Link anh dang chan CORS, khong the tach nen. Hay tai file xuong va upload de tach nen.';
                } else {
                    avatarStatus.textContent = 'Khong tach duoc nen tu dong voi anh nay. Thu anh nen don mau hoac upload PNG trong suot.';
                }
            }

            drawInitial();
        };
        img.onerror = resetAvatar;
        img.src = processedSrc;
    };

    avatarUrlInput.addEventListener('input', (e) => {
        const url = e.target.value.trim();
        if (url) {
            loadAvatar(url).catch(resetAvatar);
        } else if (!avatarUploadInput.files.length) {
            resetAvatar();
        }
    });

    avatarUploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) {
            if (!avatarUrlInput.value.trim()) {
                resetAvatar();
            }
            return;
        }

        const reader = new FileReader();
        reader.onload = async (event) => {
            await loadAvatar(event.target.result);
            avatarUrlInput.value = '';
        };
        reader.readAsDataURL(file);
    });

    backgroundUrlInput.addEventListener('input', (e) => {
        const url = e.target.value.trim();
        if (url) {
            syncBackground(url);
        } else if (!backgroundUploadInput.files.length) {
            syncBackground(defaultBackgroundImage);
        }
    });

    backgroundUploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) {
            if (!backgroundUrlInput.value.trim()) {
                syncBackground(defaultBackgroundImage);
            }
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            syncBackground(event.target.result);
            backgroundUrlInput.value = '';
        };
        reader.readAsDataURL(file);
    });

    syncBackground(defaultBackgroundImage);
}
