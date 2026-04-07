import { INGREDIENTS } from '../constants.js';

export function mountGameComponents(container) {
    const fallbackLabel = (name) => name.slice(0, 2).toUpperCase();

    const ingredientGuideHtml = INGREDIENTS.map((item) => `
        <div class="menu-ingredient-card" title="${item.name}">
            ${item.icon
                ? `<img src="${item.icon}" alt="${item.name}" class="menu-ingredient-icon" onerror="this.style.display='none'; this.nextElementSibling.style.display='inline';">`
                : ''}
            <span class="menu-ingredient-fallback" style="display:${item.icon ? 'none' : 'inline'};">${fallbackLabel(item.name)}</span>
            <span class="menu-ingredient-name">${item.name}</span>
        </div>
    `).join('');

    container.innerHTML = `
        <div id="bg-layer"></div>
        <canvas id="gameCanvas"></canvas>

        <div id="top-left-hud">
            <button id="quit-btn">Menu</button>
            <div id="timer-box">⏱ <span id="timer">0.0</span>s</div>
        </div>

        <div id="inventory-wrapper" class="hidden">
            <div id="inventory"></div>
        </div>

        <div id="start-screen" class="overlay menu-overlay">
            <div class="bg-white p-6 rounded-2xl text-center max-w-xs mx-4 shadow-2xl">
                <h1 class="text-3xl font-bold text-amber-600 mb-4 leading-tight">Săn Nguyên Liệu<br>Bánh Bò</h1>

                <div class="menu-tab-list mb-4">
                    <button class="menu-tab-btn active" data-menu-target="play-panel">Chơi</button>
                    <button class="menu-tab-btn" data-menu-target="howto-panel">Cách chơi</button>
                    <button class="menu-tab-btn" data-menu-target="custom-panel">Custom</button>
                </div>

                <div id="play-panel" class="menu-panel active">
                    <div class="custom-char-box mb-4">
                        <p class="font-bold text-amber-700 m-0 mb-2">9 nguyên liệu cần lụm:</p>
                        <div class="menu-ingredient-grid">
                            ${ingredientGuideHtml}
                        </div>
                    </div>
                    <button id="start-btn" class="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 px-6 rounded-xl text-lg transition-transform transform hover:scale-105 active:scale-95 shadow-lg">
                        BẮT ĐẦU CHƠI
                    </button>
                </div>

                <div id="howto-panel" class="menu-panel hidden">
                    <div class="custom-char-box mb-4 text-left">
                        <p class="font-bold text-amber-700 m-0 mb-2">Cách chơi nhanh:</p>
                        <p class="text-sm text-gray-700 mb-2">1. Kéo nhân vật để né chướng ngại vật.</p>
                        <p class="text-sm text-gray-700 mb-2">2. Lụm đủ 9 nguyên liệu theo danh sách để thắng.</p>
                        <p class="text-sm text-gray-700 mb-0">3. Chạm đá/chảo/dao/lửa là thua ngay.</p>
                    </div>
                    <button class="menu-goto-play w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 px-6 rounded-xl text-lg transition-transform transform hover:scale-105 active:scale-95 shadow-lg">
                        OK, CHƠI LUÔN
                    </button>
                </div>

                <div id="custom-panel" class="menu-panel hidden">
                    <div class="custom-char-box mb-4">
                        <div class="flex justify-between items-center mb-2">
                            <p class="font-bold text-amber-700 m-0">🛠 Tùy chỉnh nhân vật:</p>
                            <img id="preview-avatar" src="" alt="Preview">
                        </div>

                        <label class="text-xs text-gray-600 font-semibold">1. Dán link ảnh từ mạng:</label>
                        <input type="text" id="avatar-url" class="custom-input mb-2" placeholder="https://example.com/image.png">

                        <label class="text-xs text-gray-600 font-semibold">2. Hoặc tải ảnh từ máy (JPG, PNG):</label>
                        <input type="file" id="avatar-upload" accept="image/png, image/jpeg, image/gif, image/webp" class="custom-input text-xs">

                        <p class="text-xs text-gray-400 mt-2 italic">* Ảnh sẽ được tự quét và cắt khít nhân vật. Nếu để trống, sẽ dùng nhân vật mặc định.</p>
                        <p id="avatar-status" class="text-xs text-amber-700 mt-1"></p>
                    </div>

                    <div class="custom-char-box mb-4">
                        <p class="font-bold text-amber-700 m-0 mb-2">🖼 Ảnh nền game:</p>

                        <label class="text-xs text-gray-600 font-semibold">1. Dán link ảnh từ mạng:</label>
                        <input type="text" id="background-url" class="custom-input mb-2" placeholder="https://example.com/background.jpg">

                        <label class="text-xs text-gray-600 font-semibold">2. Hoặc tải ảnh từ máy (JPG, PNG):</label>
                        <input type="file" id="background-upload" accept="image/png, image/jpeg, image/gif, image/webp" class="custom-input text-xs">

                        <img id="preview-background" src="" alt="Preview background">
                    </div>
                </div>
            </div>
        </div>

        <div id="gameover-screen" class="overlay hidden">
            <div class="bg-white p-6 rounded-2xl text-center max-w-xs mx-4 shadow-2xl border-4 border-red-400">
                <h1 class="text-4xl font-bold text-red-500 mb-2">THUA RỒI!</h1>
                <p id="gameover-reason" class="text-gray-700 mb-2 font-semibold">Bạn đã chạm trúng chảo nóng!</p>
                <p class="text-gray-500 mb-4 text-sm">Thời gian sinh tồn: <span id="gameover-time" class="font-bold text-amber-600"></span> giây</p>
                <div class="mb-4">
                    <p class="text-sm mb-1">Tiến độ thu thập:</p>
                    <p id="gameover-progress" class="text-2xl font-bold text-green-600">5/9</p>
                </div>
                <div class="flex gap-2">
                    <button id="menu-btn-over" class="flex-1 bg-gray-400 hover:bg-gray-500 text-white font-bold py-3 px-2 rounded-xl text-base transition shadow">Menu</button>
                    <button id="restart-btn-over" class="flex-2 bg-red-500 hover:bg-red-600 text-white font-bold py-3 px-4 w-2/3 rounded-xl text-lg transition shadow-lg">CHƠI LẠI</button>
                </div>
            </div>
        </div>

        <div id="win-screen" class="overlay hidden">
            <div class="bg-white p-6 rounded-2xl text-center max-w-xs mx-4 shadow-2xl border-4 border-green-400">
                <div class="text-5xl mb-2">🎉🍮🎉</div>
                <h1 class="text-3xl font-bold text-green-500 mb-2 leading-tight">HOÀN THÀNH<br>BÁNH BÒ!</h1>
                <p class="text-gray-700 mb-4 text-sm">Bạn đã gom đủ 9 nguyên liệu xuất sắc!</p>
                <p class="text-gray-500 mb-6 text-sm bg-green-50 p-2 rounded">Kỷ lục thời gian: <br><span id="win-time" class="font-bold text-2xl text-amber-600"></span> giây</p>
                <div class="flex gap-2">
                    <button id="menu-btn-win" class="flex-1 bg-gray-400 hover:bg-gray-500 text-white font-bold py-3 px-2 rounded-xl text-base transition shadow">Menu</button>
                    <button id="restart-btn-win" class="flex-2 w-2/3 bg-green-500 hover:bg-green-600 text-white font-bold py-3 px-4 rounded-xl text-lg transition shadow-lg">CHƠI MỚI</button>
                </div>
            </div>
        </div>
    `;

    return {
        avatarUrlInput: document.getElementById('avatar-url'),
        avatarUploadInput: document.getElementById('avatar-upload'),
        avatarPreview: document.getElementById('preview-avatar'),
        avatarStatus: document.getElementById('avatar-status'),
        backgroundUrlInput: document.getElementById('background-url'),
        backgroundUploadInput: document.getElementById('background-upload'),
        backgroundPreview: document.getElementById('preview-background')
    };
}
