import { INGREDIENTS, OBSTACLES, DEFAULT_PLAYER_IMAGE } from './constants.js';
import { autoCropAvatar } from './utils/avatarAutoCrop.js';

export class IngredientGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.container = document.getElementById('game-container');

        this.startScreen = document.getElementById('start-screen');
        this.gameOverScreen = document.getElementById('gameover-screen');
        this.winScreen = document.getElementById('win-screen');
        this.inventoryDiv = document.getElementById('inventory');
        this.inventoryWrapper = document.getElementById('inventory-wrapper');
        this.timerSpan = document.getElementById('timer');

        this.animationId = null;
        this.lastTime = 0;

        this.gameState = 'start';
        this.gameTime = 0;
        this.spawnTimer = 0;
        this.currentSpawnRate = 1200;
        this.currentFallSpeed = 150;
        this.itemSize = 56;

        this.player = {
            x: 0,
            y: 0,
            width: 92,
            height: 92,
            speed: 400,
            image: null,
            isMovingLeft: false,
            isMovingRight: false
        };

        this.items = [];
        this.collectedIngredients = new Set();
        this.currentBackgroundImage = '';
        this.itemIconCache = new Map();
        this.defaultPlayerSize = { width: 92, height: 92 };
    }

    preloadItemIcons() {
        const allItems = [...INGREDIENTS, ...OBSTACLES];
        allItems.forEach((item) => {
            if (!item.icon || this.itemIconCache.has(item.icon)) return;
            const img = new Image();
            img.src = item.icon;
            this.itemIconCache.set(item.icon, img);
        });
    }

    getItemFallbackLabel(item) {
        const base = item.id || item.name || '?';
        return base.slice(0, 2).toUpperCase();
    }

    fitPlayerSizeToImage(img) {
        const sourceW = img.naturalWidth || img.width || this.defaultPlayerSize.width;
        const sourceH = img.naturalHeight || img.height || this.defaultPlayerSize.height;
        const sizeFactor = 0.16;

        let targetW = sourceW * sizeFactor;
        let targetH = sourceH * sizeFactor;

        const maxW = Math.max(90, this.canvas.width * 0.34);
        const maxH = Math.max(90, this.canvas.height * 0.34);
        const minSide = 68;

        const downRatio = Math.min(1, maxW / targetW, maxH / targetH);
        targetW *= downRatio;
        targetH *= downRatio;

        const currentMaxSide = Math.max(targetW, targetH);
        if (currentMaxSide < minSide) {
            const upRatio = minSide / currentMaxSide;
            targetW *= upRatio;
            targetH *= upRatio;
        }

        this.player.width = Math.round(targetW);
        this.player.height = Math.round(targetH);
    }

    applyPlayerImage(img) {
        this.player.image = img;
        this.fitPlayerSizeToImage(img);
        this.player.y = this.canvas.height - this.player.height - 20;
        this.player.x = Math.min(this.player.x, this.canvas.width - this.player.width);
        if (this.player.x < 0) this.player.x = 0;
        this.drawInitial();
    }

    restoreDefaultPlayer() {
        this.player.image = null;
        this.player.width = this.defaultPlayerSize.width;
        this.player.height = this.defaultPlayerSize.height;
        this.player.y = this.canvas.height - this.player.height - 20;
        this.player.x = Math.min(this.player.x, this.canvas.width - this.player.width);
        if (this.player.x < 0) this.player.x = 0;
        this.loadDefaultPlayerImage();
        this.drawInitial();
    }

    async loadDefaultPlayerImage() {
        let processedSrc = DEFAULT_PLAYER_IMAGE;
        try {
            const processed = await autoCropAvatar(DEFAULT_PLAYER_IMAGE);
            processedSrc = processed.src;
        } catch {
            processedSrc = DEFAULT_PLAYER_IMAGE;
        }

        const img = new Image();
        img.onload = () => {
            if (!this.player.image) {
                this.applyPlayerImage(img);
            }
        };
        img.src = processedSrc;
    }

    setBackground(src) {
        this.currentBackgroundImage = src;
        this.container.style.backgroundImage = `url('${src}')`;

        if (this.startScreen) {
            this.startScreen.style.setProperty('--menu-bg-image', `url('${src}')`);
        }
    }

    init() {
        this.preloadItemIcons();
        this.loadDefaultPlayerImage();
        this.createRiceField();
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        this.setupInputs();
        this.setupStartMenuTabs();
        this.renderEmptyInventory();

        document.getElementById('start-btn').addEventListener('click', () => this.startGame());
        document.getElementById('restart-btn-over').addEventListener('click', () => this.startGame());
        document.getElementById('restart-btn-win').addEventListener('click', () => this.startGame());

        document.getElementById('quit-btn').addEventListener('click', () => this.quitToMenu());
        document.getElementById('menu-btn-over').addEventListener('click', () => this.quitToMenu());
        document.getElementById('menu-btn-win').addEventListener('click', () => this.quitToMenu());
    }

    resizeCanvas() {
        this.canvas.width = this.container.clientWidth;
        this.canvas.height = this.container.clientHeight;
        if (this.gameState === 'start' || this.gameState === 'gameover' || this.gameState === 'win') {
            this.player.x = this.canvas.width / 2 - this.player.width / 2;
            this.player.y = this.canvas.height - this.player.height - 20;
            this.drawInitial();
        }
    }

    renderEmptyInventory() {
        this.inventoryDiv.innerHTML = '';
        for (let i = 0; i < 9; i++) {
            const slot = document.createElement('div');
            slot.className = 'ingredient-slot';
            slot.id = `slot-${i}`;
            this.inventoryDiv.appendChild(slot);
        }
    }

    setupInputs() {
        window.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'a') this.player.isMovingLeft = true;
            if (e.key === 'ArrowRight' || e.key === 'd') this.player.isMovingRight = true;
        });

        window.addEventListener('keyup', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'a') this.player.isMovingLeft = false;
            if (e.key === 'ArrowRight' || e.key === 'd') this.player.isMovingRight = false;
        });

        let isDragging = false;
        this.canvas.addEventListener('touchstart', (e) => {
            if (this.gameState !== 'playing') return;
            isDragging = true;
            this.updatePlayerPositionByTouch(e.touches[0].clientX);
        });

        this.canvas.addEventListener('touchmove', (e) => {
            if (!isDragging || this.gameState !== 'playing') return;
            this.updatePlayerPositionByTouch(e.touches[0].clientX);
        });

        this.canvas.addEventListener('touchend', () => {
            isDragging = false;
        });

        this.canvas.addEventListener('mousedown', (e) => {
            if (this.gameState !== 'playing') return;
            isDragging = true;
            this.updatePlayerPositionByTouch(e.clientX - this.container.getBoundingClientRect().left);
        });

        this.canvas.addEventListener('mousemove', (e) => {
            if (!isDragging || this.gameState !== 'playing') return;
            this.updatePlayerPositionByTouch(e.clientX - this.container.getBoundingClientRect().left);
        });

        this.canvas.addEventListener('mouseup', () => {
            isDragging = false;
        });

        this.canvas.addEventListener('mouseleave', () => {
            isDragging = false;
        });
    }

    createRiceField() {
        const bgLayer = document.getElementById('bg-layer');
        bgLayer.innerHTML = '';

        for (let i = 0; i < 25; i++) {
            const stalk = document.createElement('div');
            stalk.className = 'rice-stalk';
            stalk.innerText = '🌾';
            stalk.style.left = `${Math.random() * 100}%`;

            const depth = Math.random();
            stalk.style.bottom = `${depth * 25 - 5}%`;
            stalk.style.fontSize = `${15 + (1 - depth) * 25}px`;
            stalk.style.filter = `blur(${depth * 1.5}px)`;
            stalk.style.opacity = `${0.5 + (1 - depth) * 0.5}`;
            stalk.style.animationDelay = `${Math.random() * 2}s`;
            stalk.style.animationDuration = `${2 + Math.random() * 2}s`;
            bgLayer.appendChild(stalk);
        }
    }

    updatePlayerPositionByTouch(clientX) {
        this.player.x = clientX - this.player.width / 2;
        if (this.player.x < 0) this.player.x = 0;
        if (this.player.x > this.canvas.width - this.player.width) {
            this.player.x = this.canvas.width - this.player.width;
        }
    }

    setupStartMenuTabs() {
        const tabButtons = this.startScreen.querySelectorAll('.menu-tab-btn');
        const panels = this.startScreen.querySelectorAll('.menu-panel');
        const gotoPlayButtons = this.startScreen.querySelectorAll('.menu-goto-play');

        const activateTab = (targetId) => {
            tabButtons.forEach((btn) => {
                const isActive = btn.dataset.menuTarget === targetId;
                btn.classList.toggle('active', isActive);
            });

            panels.forEach((panel) => {
                panel.classList.toggle('hidden', panel.id !== targetId);
                panel.classList.toggle('active', panel.id === targetId);
            });
        };

        tabButtons.forEach((btn) => {
            btn.addEventListener('click', () => activateTab(btn.dataset.menuTarget));
        });

        gotoPlayButtons.forEach((btn) => {
            btn.addEventListener('click', () => activateTab('play-panel'));
        });

        this.activateStartMenuTab = activateTab;
        activateTab('play-panel');
    }

    quitToMenu() {
        this.gameState = 'start';
        cancelAnimationFrame(this.animationId);
        if (this.currentBackgroundImage) this.setBackground(this.currentBackgroundImage);
        if (this.activateStartMenuTab) this.activateStartMenuTab('play-panel');

        this.startScreen.classList.remove('hidden');
        this.gameOverScreen.classList.add('hidden');
        this.winScreen.classList.add('hidden');
        this.inventoryWrapper.classList.add('hidden');

        this.player.x = this.canvas.width / 2 - this.player.width / 2;
        this.drawInitial();
    }

    startGame() {
        this.startScreen.classList.add('hidden');
        this.gameOverScreen.classList.add('hidden');
        this.winScreen.classList.add('hidden');
        this.inventoryWrapper.classList.remove('hidden');
        if (this.currentBackgroundImage) this.setBackground(this.currentBackgroundImage);

        this.gameState = 'playing';
        this.gameTime = 0;
        this.spawnTimer = 0;
        this.items = [];
        this.collectedIngredients.clear();
        this.currentSpawnRate = 1200;
        this.currentFallSpeed = 150;

        this.player.x = this.canvas.width / 2 - this.player.width / 2;
        this.player.y = this.canvas.height - this.player.height - 20;

        document.querySelectorAll('.ingredient-slot').forEach((el) => {
            el.classList.remove('collected');
            el.innerHTML = '';
        });

        this.inventoryWrapper.classList.remove('shake-fire');
        this.timerSpan.innerText = '0.0';
        document.querySelectorAll('.floating-text').forEach((el) => el.remove());

        this.lastTime = performance.now();
        cancelAnimationFrame(this.animationId);
        this.gameLoop(this.lastTime);
    }

    spawnItem() {
        const isIngredient = Math.random() < 0.7;
        let itemData;

        if (isIngredient) {
            const uncollected = INGREDIENTS.filter((ing) => !this.collectedIngredients.has(ing.id));
            if (uncollected.length > 0 && Math.random() < 0.6) {
                itemData = { ...uncollected[Math.floor(Math.random() * uncollected.length)], isObstacle: false };
            } else {
                itemData = { ...INGREDIENTS[Math.floor(Math.random() * INGREDIENTS.length)], isObstacle: false };
            }
        } else {
            itemData = { ...OBSTACLES[Math.floor(Math.random() * OBSTACLES.length)], isObstacle: true };
        }

        const size = this.itemSize;
        const x = Math.random() * (this.canvas.width - size);

        this.items.push({
            x,
            y: -size,
            width: size,
            height: size,
            data: itemData,
            rotation: 0,
            rotationSpeed: (Math.random() - 0.5) * 5
        });
    }

    showFloatingText(text, x, y, color) {
        const el = document.createElement('div');
        el.className = 'floating-text';
        el.innerText = text;
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        el.style.color = color;
        this.container.appendChild(el);
        setTimeout(() => {
            if (el.parentNode) el.remove();
        }, 1000);
    }

    checkCollision(rect1, rect2) {
        const margin1 = 10;
        const margin2 = 5;
        return (
            rect1.x + margin1 < rect2.x + rect2.width - margin2 &&
            rect1.x + rect1.width - margin1 > rect2.x + margin2 &&
            rect1.y + margin1 < rect2.y + rect2.height - margin2 &&
            rect1.y + rect1.height - margin1 > rect2.y + margin2
        );
    }

    update(deltaTime) {
        const dtSec = deltaTime / 1000;
        this.gameTime += dtSec;
        this.timerSpan.innerText = this.gameTime.toFixed(1);

        const difficultyMultiplier = 1 + this.gameTime / 15;
        this.currentFallSpeed = 150 * difficultyMultiplier;
        this.currentSpawnRate = Math.max(350, 1200 - this.gameTime * 25);

        if (this.player.isMovingLeft) this.player.x -= this.player.speed * dtSec;
        if (this.player.isMovingRight) this.player.x += this.player.speed * dtSec;

        if (this.player.x < 0) this.player.x = 0;
        if (this.player.x > this.canvas.width - this.player.width) {
            this.player.x = this.canvas.width - this.player.width;
        }

        this.spawnTimer += deltaTime;
        if (this.spawnTimer >= this.currentSpawnRate) {
            this.spawnItem();
            this.spawnTimer = 0;
        }

        for (let i = this.items.length - 1; i >= 0; i--) {
            const item = this.items[i];
            item.y += this.currentFallSpeed * dtSec;
            item.rotation += item.rotationSpeed;

            if (item.y > this.canvas.height) {
                this.items.splice(i, 1);
                continue;
            }

            if (this.checkCollision(this.player, item)) {
                if (item.data.isObstacle) {
                    this.triggerGameOver(item.data.name);
                    return;
                }

                const ing = item.data;
                const screenX = item.x;
                const screenY = item.y;

                if (!this.collectedIngredients.has(ing.id)) {
                    const slotToFill = document.getElementById(`slot-${this.collectedIngredients.size}`);
                    if (ing.icon) {
                        slotToFill.innerHTML = '';
                        const slotIcon = document.createElement('img');
                        slotIcon.className = 'slot-item-icon';
                        slotIcon.src = ing.icon;
                        slotIcon.alt = ing.name;
                        slotIcon.onerror = () => {
                            slotToFill.textContent = this.getItemFallbackLabel(ing);
                        };
                        slotToFill.appendChild(slotIcon);
                    } else {
                        slotToFill.innerText = this.getItemFallbackLabel(ing);
                    }
                    slotToFill.classList.add('collected');
                    this.collectedIngredients.add(ing.id);

                    this.showFloatingText(`+1 ${ing.name}`, screenX, screenY, '#10b981');

                    if (this.collectedIngredients.size >= 7) {
                        this.inventoryWrapper.classList.add('shake-fire');
                    }

                    if (this.collectedIngredients.size >= 9) {
                        this.triggerWin();
                        return;
                    }
                } else {
                    this.showFloatingText('Trùng!', screenX, screenY, '#6b7280');
                }

                this.items.splice(i, 1);
            }
        }
    }

    triggerGameOver(reasonName) {
        this.gameState = 'gameover';
        document.getElementById('gameover-reason').innerText = `Chạm trúng ${reasonName}!`;
        document.getElementById('gameover-time').innerText = this.gameTime.toFixed(1);
        document.getElementById('gameover-progress').innerText = `${this.collectedIngredients.size}/9`;
        document.getElementById('gameover-progress').className = `text-2xl font-bold ${this.collectedIngredients.size > 5 ? 'text-green-500' : 'text-red-500'}`;
        this.gameOverScreen.classList.remove('hidden');
        this.inventoryWrapper.classList.remove('shake-fire');
    }

    triggerWin() {
        this.gameState = 'win';
        document.getElementById('win-time').innerText = this.gameTime.toFixed(2);
        this.winScreen.classList.remove('hidden');
        this.inventoryWrapper.classList.remove('shake-fire');
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        if (this.player.image) {
            this.ctx.drawImage(this.player.image, this.player.x, this.player.y, this.player.width, this.player.height);
        } else {
            this.ctx.fillStyle = '#ffffff';
            this.ctx.fillRect(this.player.x, this.player.y, this.player.width, this.player.height);
            this.ctx.strokeStyle = '#f59e0b';
            this.ctx.lineWidth = 3;
            this.ctx.strokeRect(this.player.x, this.player.y, this.player.width, this.player.height);
        }

        this.items.forEach((item) => {
            this.ctx.save();
            this.ctx.translate(item.x + item.width / 2, item.y + item.height / 2);
            this.ctx.rotate((item.rotation * Math.PI) / 180);

            const iconImg = item.data.icon ? this.itemIconCache.get(item.data.icon) : null;
            if (iconImg && iconImg.complete && iconImg.naturalWidth > 0) {
                this.ctx.drawImage(iconImg, -item.width / 2, -item.height / 2, item.width, item.height);
            } else {
                this.ctx.font = `bold ${Math.max(14, Math.floor(item.height * 0.42))}px Arial`;
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillStyle = '#1f2937';
                this.ctx.fillText(this.getItemFallbackLabel(item.data), 0, 0);
            }
            this.ctx.restore();
        });
    }

    drawInitial() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        if (this.player.image) {
            this.ctx.drawImage(this.player.image, this.player.x, this.player.y, this.player.width, this.player.height);
        } else {
            this.ctx.fillStyle = '#ffffff';
            this.ctx.fillRect(this.player.x, this.player.y, this.player.width, this.player.height);
            this.ctx.strokeStyle = '#f59e0b';
            this.ctx.lineWidth = 3;
            this.ctx.strokeRect(this.player.x, this.player.y, this.player.width, this.player.height);
        }
    }

    gameLoop(timestamp) {
        if (this.gameState !== 'playing') return;

        const deltaTime = timestamp - this.lastTime;
        this.lastTime = timestamp;

        if (deltaTime < 100) {
            this.update(deltaTime);
        }

        if (this.gameState === 'playing') {
            this.draw();
            this.animationId = requestAnimationFrame((ts) => this.gameLoop(ts));
        }
    }
}
